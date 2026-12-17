import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { DatabaseSync } from 'node:sqlite';
import { initDatabase, withTransaction } from '../src/db/connection.js';
import { ensureSeeded } from '../src/db/seed.js';
import { executeReportQuery, getDashboardData } from '../src/services/analytics.js';
import { InsufficientStockError, recalculateFifo } from '../src/services/fifo.js';

describe('Управленческая аналитика и FIFO-учёт', () => {
  let db: DatabaseSync;

  beforeEach(() => {
    db = initDatabase(':memory:');
    ensureSeeded(db);
  });

  afterEach(() => {
    db.close();
  });

  it('рассчитывает эталонные показатели по тестовым данным ТЗ', () => {
    const data = getDashboardData(db);

    expect(data.summary.revenue).toBe(6900);
    expect(data.summary.cogs).toBe(4000);
    expect(data.summary.grossProfit).toBe(2900);
    expect(data.summary.expenses.total).toBe(1290);
    expect(data.summary.profit).toBe(1610);
    expect(data.summary.marginPct).toBe(23.33);
    expect(data.summary.unitsSold).toBe(5);
    expect(data.summary.ordersCount).toBe(3);
    expect(data.summary.inventoryUnits).toBe(4);
    expect(data.summary.inventoryValue).toBe(2800);

    const productA = data.byProduct.find((p) => p.sku === 'SKU-A');
    const productB = data.byProduct.find((p) => p.sku === 'SKU-B');
    expect(productA?.profit).toBe(850);
    expect(productA?.inventoryUnits).toBe(1);
    expect(productA?.inventoryValue).toBe(1000);
    expect(productB?.profit).toBe(760);
    expect(productB?.inventoryUnits).toBe(3);
    expect(productB?.inventoryValue).toBe(1800);

    const ozon = data.byMarketplace.find((m) => m.marketplace === 'Ozon');
    const wb = data.byMarketplace.find((m) => m.marketplace === 'WB');
    expect(ozon?.profit).toBe(1410);
    expect(wb?.profit).toBe(200);
  });

  it('формирует точную партионную детализацию FIFO для каждой продажи', () => {
    const data = getDashboardData(db);

    const sale05 = data.sales.find((s) => s.saleDate === '2026-12-05');
    expect(sale05?.cogs).toBe(1800);
    expect(sale05?.allocations).toHaveLength(2);
    expect(sale05?.allocations[0]).toMatchObject({
      receiptDate: '2026-12-01',
      quantity: 1,
      unitCost: 800,
      totalCost: 800,
    });
    expect(sale05?.allocations[1]).toMatchObject({
      receiptDate: '2026-12-03',
      quantity: 1,
      unitCost: 1000,
      totalCost: 1000,
    });

    const sale06 = data.sales.find((s) => s.saleDate === '2026-12-06');
    expect(sale06?.cogs).toBe(1000);
    expect(sale06?.allocations).toHaveLength(1);
    expect(sale06?.allocations[0]).toMatchObject({
      receiptDate: '2026-12-03',
      quantity: 1,
      unitCost: 1000,
      totalCost: 1000,
    });
  });

  it('соблюдает балансовый инвариант (закупки = списанный COGS + остатки)', () => {
    const before = getDashboardData(db);
    expect(before.summary.purchasedTotal).toBe(6800);
    expect(before.summary.cumulativeCogs + before.summary.inventoryValue).toBe(
      before.summary.purchasedTotal
    );

    // Добавляем новую закупку и продажу
    withTransaction(db, () => {
      const prodB = db
        .prepare("SELECT id FROM products WHERE sku = 'SKU-B'")
        .get() as { id: number };
      db.prepare(
        'INSERT INTO stock_receipts (product_id, receipt_date, quantity, unit_cost_kopeks) VALUES (?, ?, ?, ?)'
      ).run(prodB.id, '2026-12-08', 2, 70_000);

      const saleId = Number(
        db
          .prepare(
            'INSERT INTO sales (marketplace, product_id, sale_date, quantity, unit_price_kopeks) VALUES (?, ?, ?, ?, ?)'
          )
          .run('WB', prodB.id, '2026-12-09', 4, 125_000).lastInsertRowid
      );
      db.prepare(
        'INSERT INTO expenses (sale_id, marketplace, product_id, expense_date, category, amount_kopeks) VALUES (?, ?, ?, ?, ?, ?)'
      ).run(saleId, 'WB', prodB.id, '2026-12-09', 'commission', 40_000);

      recalculateFifo(db);
    });

    const after = getDashboardData(db);
    expect(after.summary.purchasedTotal).toBe(8200);
    expect(after.summary.cumulativeCogs + after.summary.inventoryValue).toBe(
      after.summary.purchasedTotal
    );
  });

  it('сохраняет корректность FIFO при фильтрации по произвольному периоду', () => {
    // Фильтруем период 06.12–07.12: продажа 06.12 должна списать партию 03.12 (1000 ₽), а не 01.12 (800 ₽)
    const slice = getDashboardData(db, {
      from: '2026-12-06',
      to: '2026-12-07',
    });

    expect(slice.summary.revenue).toBe(3900);
    expect(slice.summary.cogs).toBe(2200);
    expect(slice.summary.expenses.total).toBe(740);
    expect(slice.summary.profit).toBe(960);
    expect(slice.summary.inventoryUnits).toBe(4);
    expect(slice.summary.inventoryValue).toBe(2800);

    // Срез по состоянию на 05.12: продажа 06.12 ещё не совершена, поэтому остаток Товара А = 2 шт × 1000 ₽
    const mid = getDashboardData(db, {
      from: '2026-12-01',
      to: '2026-12-05',
    });
    const prodA = mid.byProduct.find((p) => p.sku === 'SKU-A');
    expect(prodA?.inventoryUnits).toBe(2);
    expect(prodA?.inventoryValue).toBe(2000);
  });

  it('пересчитывает FIFO при добавлении поступления задним числом', () => {
    withTransaction(db, () => {
      const prodA = db
        .prepare("SELECT id FROM products WHERE sku = 'SKU-A'")
        .get() as { id: number };
      db.prepare(
        'INSERT INTO stock_receipts (product_id, receipt_date, quantity, unit_cost_kopeks, supplier) VALUES (?, ?, ?, ?, ?)'
      ).run(prodA.id, '2026-12-02', 2, 70_000, 'Ретро-поставка');
      recalculateFifo(db);
    });

    const data = getDashboardData(db);
    // Продажа 05.12 (2 шт): берёт 1×800 (01.12) + 1×700 (02.12) = 1500 ₽
    const sale05 = data.sales.find((s) => s.saleDate === '2026-12-05');
    expect(sale05?.cogs).toBe(1500);

    // Продажа 06.12 (1 шт): берёт оставшуюся 1×700 (02.12) = 700 ₽
    const sale06 = data.sales.find((s) => s.saleDate === '2026-12-06');
    expect(sale06?.cogs).toBe(700);

    expect(data.summary.cumulativeCogs + data.summary.inventoryValue).toBe(
      data.summary.purchasedTotal
    );
  });

  it('блокирует продажу сверх доступного остатка на дату и откатывает транзакцию', () => {
    const prodA = db
      .prepare("SELECT id FROM products WHERE sku = 'SKU-A'")
      .get() as { id: number };

    expect(() => {
      withTransaction(db, () => {
        db.prepare(
          'INSERT INTO sales (marketplace, product_id, sale_date, quantity, unit_price_kopeks) VALUES (?, ?, ?, ?, ?)'
        ).run('Ozon', prodA.id, '2026-12-08', 5, 150_000);
        recalculateFifo(db);
      });
    }).toThrow(InsufficientStockError);

    // База осталась в исходном состоянии
    const afterFailed = getDashboardData(db);
    expect(afterFailed.summary.ordersCount).toBe(3);
    expect(afterFailed.summary.inventoryUnits).toBe(4);
  });

  it('выполняет SQL-запрос report.sql с фильтром по площадке', () => {
    const ozonRows = executeReportQuery(db, '2026-12-01', '2026-12-07', 'Ozon');
    expect(ozonRows).toHaveLength(2);
    const totalOzonProfitKopeks = ozonRows.reduce(
      (sum, r) => sum + r.profit_kopeks,
      0
    );
    expect(totalOzonProfitKopeks).toBe(141_000);

    const wbRows = executeReportQuery(db, '2026-12-01', '2026-12-07', 'WB');
    expect(wbRows).toHaveLength(1);
    expect(wbRows[0].profit_kopeks).toBe(20_000);
  });
});
