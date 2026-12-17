import type { DatabaseSync } from 'node:sqlite';

export class InsufficientStockError extends Error {
  public readonly productId: number;
  public readonly productName: string;
  public readonly saleDate: string;
  public readonly required: number;
  public readonly available: number;

  constructor(params: {
    productId: number;
    productName: string;
    saleDate: string;
    required: number;
    available: number;
  }) {
    super(
      `Недостаточно остатка товара «${params.productName}» на дату ${params.saleDate}: требуется ${params.required} шт., доступно ${params.available} шт.`
    );
    this.name = 'InsufficientStockError';
    this.productId = params.productId;
    this.productName = params.productName;
    this.saleDate = params.saleDate;
    this.required = params.required;
    this.available = params.available;
  }
}

interface ReceiptRow {
  id: number;
  product_id: number;
  receipt_date: string;
  quantity: number;
  unit_cost_kopeks: number;
}

interface SaleRow {
  id: number;
  product_id: number;
  sale_date: string;
  quantity: number;
}

interface ProductRow {
  id: number;
  name: string;
}

interface BatchState {
  id: number;
  receiptDate: string;
  remainingQty: number;
  unitCostKopeks: number;
}

/**
 * Полный детерминированный пересчёт FIFO-аллокаций по всем партиям и продажам.
 * Вызывается внутри открытой транзакции при каждом изменении поступлений или продаж
 * (включая операции, добавленные задним числом).
 */
export function recalculateFifo(db: DatabaseSync): void {
  db.exec('DELETE FROM fifo_allocations');

  const products = db
    .prepare('SELECT id, name FROM products')
    .all() as unknown as ProductRow[];
  const productNames = new Map<number, string>(
    products.map((p) => [p.id, p.name])
  );

  const receipts = db
    .prepare(
      'SELECT id, product_id, receipt_date, quantity, unit_cost_kopeks FROM stock_receipts ORDER BY product_id ASC, receipt_date ASC, id ASC'
    )
    .all() as unknown as ReceiptRow[];

  const batchesByProduct = new Map<number, BatchState[]>();
  for (const r of receipts) {
    const list = batchesByProduct.get(r.product_id) ?? [];
    list.push({
      id: r.id,
      receiptDate: r.receipt_date,
      remainingQty: r.quantity,
      unitCostKopeks: r.unit_cost_kopeks,
    });
    batchesByProduct.set(r.product_id, list);
  }

  const sales = db
    .prepare(
      'SELECT id, product_id, sale_date, quantity FROM sales ORDER BY sale_date ASC, id ASC'
    )
    .all() as unknown as SaleRow[];

  const insertAllocation = db.prepare(
    'INSERT INTO fifo_allocations (sale_id, receipt_id, quantity, unit_cost_kopeks, total_cost_kopeks) VALUES (?, ?, ?, ?, ?)'
  );

  for (const sale of sales) {
    const batches = batchesByProduct.get(sale.product_id) ?? [];
    const eligibleBatches = batches.filter(
      (b) => b.remainingQty > 0 && b.receiptDate <= sale.sale_date
    );

    const totalAvailable = eligibleBatches.reduce(
      (sum, b) => sum + b.remainingQty,
      0
    );

    if (totalAvailable < sale.quantity) {
      throw new InsufficientStockError({
        productId: sale.product_id,
        productName: productNames.get(sale.product_id) ?? `#${sale.product_id}`,
        saleDate: sale.sale_date,
        required: sale.quantity,
        available: totalAvailable,
      });
    }

    let remainingToAllocate = sale.quantity;
    for (const batch of eligibleBatches) {
      if (remainingToAllocate === 0) break;
      const takeQty = Math.min(remainingToAllocate, batch.remainingQty);
      const totalCostKopeks = takeQty * batch.unitCostKopeks;

      insertAllocation.run(
        sale.id,
        batch.id,
        takeQty,
        batch.unitCostKopeks,
        totalCostKopeks
      );

      batch.remainingQty -= takeQty;
      remainingToAllocate -= takeQty;
    }
  }
}
