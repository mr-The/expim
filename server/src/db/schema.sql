PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS products (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  sku TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS marketplace_mappings (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  marketplace TEXT NOT NULL CHECK (marketplace IN ('Ozon', 'WB')),
  external_id TEXT NOT NULL,
  external_sku TEXT,
  UNIQUE (marketplace, external_id)
);

CREATE TABLE IF NOT EXISTS stock_receipts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE RESTRICT,
  receipt_date TEXT NOT NULL,
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  unit_cost_kopeks INTEGER NOT NULL CHECK (unit_cost_kopeks >= 0),
  supplier TEXT NOT NULL DEFAULT 'Поставщик',
  note TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS sales (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  marketplace TEXT NOT NULL CHECK (marketplace IN ('Ozon', 'WB')),
  product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE RESTRICT,
  sale_date TEXT NOT NULL,
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  unit_price_kopeks INTEGER NOT NULL CHECK (unit_price_kopeks >= 0),
  external_order_id TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS expenses (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  sale_id INTEGER NOT NULL REFERENCES sales(id) ON DELETE CASCADE,
  marketplace TEXT NOT NULL CHECK (marketplace IN ('Ozon', 'WB')),
  product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE RESTRICT,
  expense_date TEXT NOT NULL,
  category TEXT NOT NULL CHECK (category IN ('commission', 'logistics', 'advertising', 'other')),
  amount_kopeks INTEGER NOT NULL CHECK (amount_kopeks >= 0),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS fifo_allocations (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  sale_id INTEGER NOT NULL REFERENCES sales(id) ON DELETE CASCADE,
  receipt_id INTEGER NOT NULL REFERENCES stock_receipts(id) ON DELETE RESTRICT,
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  unit_cost_kopeks INTEGER NOT NULL CHECK (unit_cost_kopeks >= 0),
  total_cost_kopeks INTEGER NOT NULL CHECK (total_cost_kopeks >= 0)
);

CREATE INDEX IF NOT EXISTS idx_receipts_fifo ON stock_receipts(product_id, receipt_date, id);
CREATE INDEX IF NOT EXISTS idx_sales_period ON sales(sale_date, marketplace, product_id);
CREATE INDEX IF NOT EXISTS idx_expenses_sale ON expenses(sale_id);
CREATE INDEX IF NOT EXISTS idx_allocations_sale ON fifo_allocations(sale_id);
CREATE INDEX IF NOT EXISTS idx_allocations_receipt ON fifo_allocations(receipt_id);
