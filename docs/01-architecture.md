# Задание №1. Архитектура и структура данных

Документ описывает целевую архитектуру внутренней системы управленческой аналитики EXPIM, структуру базы данных для учёта товаров, партий FIFO, продаж и финансовых операций, интеграцию с маркетплейсами Ozon и Wildberries, а также стратегию поэтапного подключения новых модулей без переработки ядра.

---

## 1. Архитектурная схема системы

Выбран подход **Modular Monolith + Event-Driven Outbox**:
- Единое транзакционное ядро (PostgreSQL) гарантирует целостность товарного и финансового учёта (ACID, отсутствие рассинхронизации между складом, FIFO и P&L).
- Внутренние модули изолированы по доменам и общаются через чёткие сервисные контракты и доменные события (таблица `domain_events` / Outbox).
- Интеграции с внешними API отделены слоем адаптеров и хранилищем сырых ответов (`raw_marketplace_events`), что защищает учётное ядро от изменений форматов Ozon/WB и ретро-обновлений.

```mermaid
flowchart TB
    subgraph External["Внешние источники и пользователи"]
        Owner["Собственник / Менеджер (Web UI)"]
        OzonAPI["Ozon Seller API"]
        WBAPI["Wildberries API"]
        Agents["ИИ-агенты / n8n (MCP / REST)"]
    end

    subgraph Edge["Шлюз и API"]
        Gateway["Nginx + TLS / Auth (RBAC)"]
        API["Backend API (TypeScript / Node.js)"]
    end

    subgraph Ingestion["Слой интеграций (Workers)"]
        Adapters["Адаптеры Ozon / WB (Rate Limiter, Retry)"]
        RawStore[("Raw Event Store (JSONB + idempotency_key)")]
        Normalizer["Нормализатор операций + Reconciliation"]
    end

    subgraph Core["Модульное ядро (PostgreSQL + Доменные сервисы)"]
        Catalog["Каталог и маппинг SKU (MDM)"]
        Inventory["Закупки и складские партии"]
        FIFO["Движок FIFO-аллокаций"]
        Finance["Продажи, возвраты и фин. операции"]
        Reporting["Витрины P&L / Materialized Views"]
        Outbox[("Outbox / Domain Events")]
    end

    Owner --> Gateway --> API
    Agents --> Gateway
    API --> Reporting
    API --> Inventory
    API --> Finance

    OzonAPI --> Adapters
    WBAPI --> Adapters
    Adapters --> RawStore --> Normalizer
    Normalizer --> Catalog
    Normalizer --> Finance
    Inventory --> FIFO
    Finance --> FIFO
    FIFO --> Reporting

    Inventory -. событие .-> Outbox
    Finance -. событие .-> Outbox
    Outbox -. асинхронно .-> Agents
    Outbox -. асинхронно .-> Reporting
```

---

## 2. Основные сущности и схема взаимосвязей (ERD)

Ключевая идея модели — **разделение внутреннего канонического каталога (MDM), физических партий поступления, сделок маркетплейсов и таблицы FIFO-связей**, а также **версионирование/идемпотентность внешних финансовых начислений**.

```mermaid
erDiagram
    products ||--o{ marketplace_mappings : "имеет внешние ID"
    products ||--o{ stock_receipts : "закупается партиями"
    products ||--o{ sales : "продаётся"
    stock_receipts ||--o{ fifo_allocations : "списывается по FIFO"
    sales ||--o{ fifo_allocations : "формирует COGS"
    sales ||--o{ returns : "может быть возвращена"
    stock_receipts ||--o{ returns : "восстанавливает остаток (опц.)"
    sales ||--o{ financial_transactions : "имеет начисления и удержания"
    raw_marketplace_events ||--o{ financial_transactions : "порождает (аудит)"

    products {
        bigint id PK
        text sku UK "Внутренний артикул"
        text name
        boolean is_active
    }

    marketplace_mappings {
        bigint id PK
        bigint product_id FK
        text marketplace "Ozon | WB"
        text external_id "product_id / nmId"
        text external_sku "offer_id / vendorCode"
        text barcode
    }

    stock_receipts {
        bigint id PK
        bigint product_id FK
        date receipt_date
        int quantity
        bigint unit_cost_kopeks
        bigint landed_cost_kopeks "Доп. расходы на доставку партии"
        text supplier
    }

    sales {
        bigint id PK
        text marketplace "Ozon | WB"
        bigint product_id FK
        text external_order_id UK
        date sale_date
        int quantity
        bigint unit_price_kopeks
        text status "delivered | cancelled | returned"
    }

    fifo_allocations {
        bigint id PK
        bigint sale_id FK
        bigint receipt_id FK
        int quantity
        bigint unit_cost_kopeks
        bigint total_cost_kopeks
    }

    returns {
        bigint id PK
        bigint sale_id FK
        date return_date
        int quantity
        text disposition "restock | defect"
        bigint reverse_logistics_kopeks
    }

    financial_transactions {
        bigint id PK
        text marketplace
        text idempotency_key UK
        bigint sale_id FK "NULL для общих расходов МП"
        bigint product_id FK
        date accrual_date
        text category "revenue | commission | logistics | advertising | storage | penalty"
        bigint amount_kopeks "Знак + начисление, - удержание"
        int version "Для ретро-корректировок"
    }

    raw_marketplace_events {
        bigint id PK
        text marketplace
        text event_type
        text external_key UK
        jsonb payload
        timestamptz fetched_at
    }
```

---

## 3. SQL-описание структуры базы данных (PostgreSQL для продакшена)

> В работающем прототипе используется SQLite со схемой в `server/src/db/schema.sql`, полностью совместимой по логике таблиц и денежных сумм в целочисленных копейках (`*_kopeks`). Ниже приведена продакшен-схема PostgreSQL с учётом возвратов, сырых событий и идемпотентности.

```sql
CREATE TABLE products (
  id          BIGSERIAL PRIMARY KEY,
  sku         TEXT NOT NULL UNIQUE,
  name        TEXT NOT NULL,
  category    TEXT,
  is_active   BOOLEAN NOT NULL DEFAULT TRUE,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Маппинг одного внутреннего товара на разные идентификаторы Ozon и Wildberries
CREATE TABLE marketplace_mappings (
  id           BIGSERIAL PRIMARY KEY,
  product_id   BIGINT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  marketplace  TEXT NOT NULL CHECK (marketplace IN ('Ozon', 'WB')),
  external_id  TEXT NOT NULL,   -- Ozon SKU / WB nmID
  external_sku TEXT,            -- offer_id / Артикул продавца
  barcode      TEXT,
  UNIQUE (marketplace, external_id)
);

-- Закупки / поступления товаров (партии для FIFO)
CREATE TABLE stock_receipts (
  id                  BIGSERIAL PRIMARY KEY,
  product_id          BIGINT NOT NULL REFERENCES products(id) ON DELETE RESTRICT,
  receipt_date        DATE NOT NULL,
  quantity            INTEGER NOT NULL CHECK (quantity > 0),
  unit_cost_kopeks    BIGINT NOT NULL CHECK (unit_cost_kopeks >= 0),
  landed_cost_kopeks  BIGINT NOT NULL DEFAULT 0, -- Доставка/таможня на единицу или партию
  supplier            TEXT NOT NULL,
  note                TEXT,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Продажи на маркетплейсах
CREATE TABLE sales (
  id                BIGSERIAL PRIMARY KEY,
  marketplace       TEXT NOT NULL CHECK (marketplace IN ('Ozon', 'WB')),
  product_id        BIGINT NOT NULL REFERENCES products(id) ON DELETE RESTRICT,
  external_order_id TEXT NOT NULL,
  sale_date         DATE NOT NULL,
  quantity          INTEGER NOT NULL CHECK (quantity > 0),
  unit_price_kopeks BIGINT NOT NULL CHECK (unit_price_kopeks >= 0),
  status            TEXT NOT NULL DEFAULT 'completed' CHECK (status IN ('completed', 'returned', 'cancelled')),
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (marketplace, external_order_id)
);

-- Связь «Продажа <-> Партия поступления» по алгоритму FIFO
CREATE TABLE fifo_allocations (
  id                BIGSERIAL PRIMARY KEY,
  sale_id           BIGINT NOT NULL REFERENCES sales(id) ON DELETE CASCADE,
  receipt_id        BIGINT NOT NULL REFERENCES stock_receipts(id) ON DELETE RESTRICT,
  quantity          INTEGER NOT NULL CHECK (quantity > 0),
  unit_cost_kopeks  BIGINT NOT NULL CHECK (unit_cost_kopeks >= 0),
  total_cost_kopeks BIGINT NOT NULL CHECK (total_cost_kopeks >= 0)
);

-- Возвраты товаров (влияют на выручку, обратную логистику и восстановление партии)
CREATE TABLE returns (
  id                       BIGSERIAL PRIMARY KEY,
  sale_id                  BIGINT NOT NULL REFERENCES sales(id) ON DELETE RESTRICT,
  return_date              DATE NOT NULL,
  quantity                 INTEGER NOT NULL CHECK (quantity > 0),
  disposition              TEXT NOT NULL CHECK (disposition IN ('restock', 'defect')),
  reverse_logistics_kopeks BIGINT NOT NULL DEFAULT 0,
  created_at               TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Унифицированная книга финансовых операций (вместо разрозненных колонок расходов)
CREATE TABLE financial_transactions (
  id              BIGSERIAL PRIMARY KEY,
  marketplace     TEXT NOT NULL CHECK (marketplace IN ('Ozon', 'WB', 'Internal')),
  idempotency_key TEXT NOT NULL UNIQUE,
  sale_id         BIGINT REFERENCES sales(id) ON DELETE SET NULL,
  product_id      BIGINT REFERENCES products(id) ON DELETE RESTRICT,
  accrual_date    DATE NOT NULL,
  category        TEXT NOT NULL CHECK (
    category IN ('commission', 'logistics', 'advertising', 'storage', 'penalty', 'acquiring', 'other')
  ),
  amount_kopeks   BIGINT NOT NULL, -- положительное число = расход/удержание (или знак по стандарту ledger)
  is_active       BOOLEAN NOT NULL DEFAULT TRUE,
  superseded_by   BIGINT REFERENCES financial_transactions(id),
  raw_event_id    BIGINT,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Сырое хранилище ответов API маркетплейсов + чекпоинты синхронизации
CREATE TABLE raw_marketplace_events (
  id            BIGSERIAL PRIMARY KEY,
  marketplace   TEXT NOT NULL CHECK (marketplace IN ('Ozon', 'WB')),
  event_type    TEXT NOT NULL, -- finance_transaction | posting | report_detail
  external_key  TEXT NOT NULL,
  payload_hash  TEXT NOT NULL,
  payload       JSONB NOT NULL,
  fetched_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (marketplace, event_type, external_key)
);

CREATE TABLE sync_checkpoints (
  marketplace   TEXT NOT NULL,
  stream_name   TEXT NOT NULL,
  cursor_value  TEXT NOT NULL,
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (marketplace, stream_name)
);

CREATE INDEX idx_receipts_fifo ON stock_receipts(product_id, receipt_date, id);
CREATE INDEX idx_sales_period ON sales(sale_date, marketplace, product_id);
CREATE INDEX idx_fin_period ON financial_transactions(accrual_date, marketplace, product_id) WHERE is_active = TRUE;
```

---

## 4. Как связаны поступления, товары, продажи и финансовые операции

1. **Единый внутренний товар (`products`)**: все отчёты и складские остатки агрегируются только по внутреннему `product_id`. Внешние идентификаторы Ozon (`product_id` / `sku` / `offer_id`) и WB (`nmId` / `barcode` / `supplierArticle`) вынесены в `marketplace_mappings`. Один товар может иметь несколько карточек на одной или разных площадках, не дробя статистику.
2. **Поступления (`stock_receipts`) -> Продажи (`sales`) через `fifo_allocations`**:
   - Одна продажа может списать единицы сразу из **нескольких** партий (в тестовом примере продажа 05.12 списывает 1 шт. из партии 01.12 за 800 ₽ и 1 шт. из партии 03.12 за 1 000 ₽).
   - И наоборот, одна большая партия может закрывать **несколько** продаж на разных площадках.
   - Связь «многие-ко-многим» через `fifo_allocations` фиксирует точный срез себестоимости каждой сделки. При поступлении задним числом движок пересчитывает `fifo_allocations` от самой ранней затронутой даты в рамках ACID-транзакции.
   - **Остатки на любую дату `D`** вычисляются строго как `SUM(receipts <= D) - SUM(fifo_allocations для sales <= D)`, что гарантирует баланс: `Сумма закупок == Списанный COGS + Стоимость остатков`.
3. **Продажи <-> Финансовые операции (`financial_transactions`)**:
   - Расходы, привязанные к заказу (комиссия, логистика доставки, эквайринг), имеют `sale_id`.
   - Накладные расходы на SKU без привязки к конкретной штуке (хранение на складе МП, рекламные кампании, платная приёмка, штрафы) имеют `sale_id = NULL`, но заполнены `product_id`, `marketplace` и `accrual_date`, что позволяет включать их в P&L товара за период.
4. **Денежные суммы в копейках (`BIGINT`)**: устраняют ошибки округления IEEE 754 при суммировании тысяч операций.

---

## 5. Организация интеграции с API Ozon и Wildberries

1. **Двухэтапный конвейер (ELT вместо прямого ETL)**:
   - **Extract (Raw Event Store)**: планировщик запускает коннекторы к Ozon (`/v3/finance/transaction/list`, `/v2/posting/fbo/list`, `/v2/posting/fbs/list`) и WB (`/api/v5/supplier/reportDetailByPeriod`, `/api/v1/supplier/sales`, рекламный API). Сырые JSON-ответы сохраняются в `raw_marketplace_events` с вычислением `payload_hash`.
   - **Transform & Load**: нормализатор приводит разнородные форматы к единым `sales`, `returns` и `financial_transactions`, резолвя `product_id` через `marketplace_mappings`. Неизвестные артикулы не ломают пайплайн, а попадают в очередь `unmapped_sku` с алертом.
2. **Идемпотентность и повторная загрузка**:
   - У каждой внешней операции формируется детерминированный `idempotency_key` (например, `ozon:tx:{operation_id}` или `wb:rd:{rrd_id}`). Повторный прогон не создаёт дублей.
3. **Обновления задним числом**:
   - При изменении `payload_hash` по уже загруженному `external_key` старая финансовая запись помечается `is_active = FALSE` и создаётся новая версия со ссылкой `superseded_by` (либо корректирующая сторно-проводка для закрытых периодов), после чего пересчитывается FIFO и агрегатная витрина за затронутый интервал дат.
4. **Отказоустойчивость к API-лимитам**:
   - Per-marketplace rate limiter (token bucket), экспоненциальный backoff на `429`/`5xx`, хранение курсоров в `sync_checkpoints`, скользящее окно перепроверки последних 14–30 дней для отлова ретро-корректировок.

---

## 6. Подключение новых модулей без переработки основы

Благодаря модульной архитектуре новые направления из стратегии компании подключаются **аддитивно**:

| Будущий модуль | Точка подключения к текущему ядру | Изменения в существующих таблицах |
|---|---|---|
| **Закупки и планирование поставок** | Читает `stock_receipts`, остатки из `fifo_allocations` и скорость продаж из `sales`; добавляет таблицы `purchase_orders`, `suppliers`. После приёмки публикует событие -> создаётся запись в `stock_receipts`. | Не требуются |
| **Складской учёт (WMS / партии / брак)** | Опирается на `products` и `stock_receipts`, добавляет `warehouses` и `inventory_movements` (перемещения между своим складом и FBO Ozon/WB). | Не требуются (опциональный `warehouse_id` в `stock_receipts`) |
| **Автоматизация процессов (n8n / уведомления)** | Подписывается на `domain_events` (Outbox) или вебхуки: «остаток < N дней продаж», «отрицательная маржа по SKU», «незамапленный артикул». | Не требуются |
| **ИИ-ассистенты и агенты (MCP / RAG)** | Подключаются через read-only слой аналитических API / MCP-сервер поверх витрин P&L и остатков: отвечают на вопросы собственника («почему упала маржа по Товару А на WB?»), формируют черновики заказов поставщикам. | Не требуются |

---

## 7. Краткое обоснование ключевых технических решений

- **TypeScript fullstack (Node.js + React)** — единый язык и общие контракты типов между сервером, FIFO-движком и фронтендом снижают количество ошибок и ускоряют разработку с ИИ-агентами.
- **Материализованная таблица `fifo_allocations`** — вместо пересчёта FIFO «на лету» внутри тяжёлых SQL-запросов дашборда, связи партия–продажа сохраняются в БД при записи операции. Это делает чтение отчётов за любой период простым, быстрым и прозрачным для аудита.
- **Целочисленные копейки (`INTEGER` / `BIGINT`)** — исключают расхождения копеек при агрегации и тестах финансовых инвариантов.
- **SQLite в прототипе → PostgreSQL в продакшене** — позволяет запустить прототип одной командой без внешней инфраструктуры, сохраняя чистый стандартный SQL (CTE, `CHECK`, FK-ограничения) для бесшовной миграции на PostgreSQL.
