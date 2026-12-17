import type { DatabaseSync } from 'node:sqlite';
import { pathToFileURL } from 'node:url';
import { initDatabase, withTransaction } from './connection.js';
import { recalculateFifo } from '../services/fifo.js';

export function seedDatabase(db: DatabaseSync): void {
  const insertProduct = db.prepare(
    'INSERT INTO products (sku, name) VALUES (?, ?)'
  );
  const insertMapping = db.prepare(
    'INSERT INTO marketplace_mappings (product_id, marketplace, external_id, external_sku) VALUES (?, ?, ?, ?)'
  );
  const insertReceipt = db.prepare(
    'INSERT INTO stock_receipts (product_id, receipt_date, quantity, unit_cost_kopeks, supplier, note) VALUES (?, ?, ?, ?, ?, ?)'
  );
  const insertSale = db.prepare(
    'INSERT INTO sales (marketplace, product_id, sale_date, quantity, unit_price_kopeks, external_order_id) VALUES (?, ?, ?, ?, ?, ?)'
  );
  const insertExpense = db.prepare(
    'INSERT INTO expenses (sale_id, marketplace, product_id, expense_date, category, amount_kopeks) VALUES (?, ?, ?, ?, ?, ?)'
  );

  const prodA = Number(insertProduct.run('SKU-A', 'Товар А').lastInsertRowid);
  const prodB = Number(insertProduct.run('SKU-B', 'Товар Б').lastInsertRowid);

  insertMapping.run(prodA, 'Ozon', 'OZ-100451', 'A-OZON-01');
  insertMapping.run(prodA, 'WB', 'WB-88412019', 'A-WB-01');
  insertMapping.run(prodB, 'Ozon', 'OZ-100892', 'B-OZON-01');
  insertMapping.run(prodB, 'WB', 'WB-88419305', 'B-WB-01');

  // Поступления из ТЗ (цены в копейках)
  insertReceipt.run(prodA, '2026-12-01', 1, 80_000, 'Альфа Опт', 'Первая партия Товара А');
  insertReceipt.run(prodA, '2026-12-03', 3, 100_000, 'Альфа Опт', 'Вторая партия Товара А');
  insertReceipt.run(prodB, '2026-12-04', 5, 60_000, 'Бета Трейд', 'Партия Товара Б');

  // Продажи из ТЗ + привязанные расходы
  const sale1 = Number(
    insertSale.run('Ozon', prodA, '2026-12-05', 2, 150_000, 'OZ-2026-0001').lastInsertRowid
  );
  insertExpense.run(sale1, 'Ozon', prodA, '2026-12-05', 'commission', 30_000);
  insertExpense.run(sale1, 'Ozon', prodA, '2026-12-05', 'logistics', 10_000);
  insertExpense.run(sale1, 'Ozon', prodA, '2026-12-05', 'advertising', 15_000);

  const sale2 = Number(
    insertSale.run('WB', prodA, '2026-12-06', 1, 150_000, 'WB-2026-0002').lastInsertRowid
  );
  insertExpense.run(sale2, 'WB', prodA, '2026-12-06', 'commission', 15_000);
  insertExpense.run(sale2, 'WB', prodA, '2026-12-06', 'logistics', 5_000);
  insertExpense.run(sale2, 'WB', prodA, '2026-12-06', 'advertising', 10_000);

  const sale3 = Number(
    insertSale.run('Ozon', prodB, '2026-12-07', 2, 120_000, 'OZ-2026-0003').lastInsertRowid
  );
  insertExpense.run(sale3, 'Ozon', prodB, '2026-12-07', 'commission', 24_000);
  insertExpense.run(sale3, 'Ozon', prodB, '2026-12-07', 'logistics', 12_000);
  insertExpense.run(sale3, 'Ozon', prodB, '2026-12-07', 'advertising', 8_000);

  recalculateFifo(db);
}

export function ensureSeeded(db: DatabaseSync): void {
  const row = db
    .prepare('SELECT COUNT(*) AS cnt FROM products')
    .get() as { cnt: number };
  if (row.cnt === 0) {
    withTransaction(db, () => {
      seedDatabase(db);
    });
  }
}

export function resetToSeedData(db: DatabaseSync): void {
  withTransaction(db, () => {
    db.exec(`
      DELETE FROM fifo_allocations;
      DELETE FROM expenses;
      DELETE FROM sales;
      DELETE FROM stock_receipts;
      DELETE FROM marketplace_mappings;
      DELETE FROM products;
      DELETE FROM sqlite_sequence;
    `);
    seedDatabase(db);
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const dbPath = process.env.DB_PATH ?? './data/expim.db';
  const db = initDatabase(dbPath);
  resetToSeedData(db);
  db.close();
  console.log(`База данных инициализирована и заполнена тестовыми данными (${dbPath})`);
}
