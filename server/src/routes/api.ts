import { Router } from 'express';
import type { DatabaseSync } from 'node:sqlite';
import { z } from 'zod';
import { withTransaction } from '../db/connection.js';
import { resetToSeedData } from '../db/seed.js';
import { getDashboardData } from '../services/analytics.js';
import { InsufficientStockError, recalculateFifo } from '../services/fifo.js';

const dateRegex = /^\d{4}-\d{2}-\d{2}$/;

const createReceiptSchema = z
  .object({
    productId: z.number().int().positive().optional(),
    newProduct: z
      .object({
        name: z.string().trim().min(1, 'Укажите название товара').max(120),
        sku: z.string().trim().min(1, 'Укажите SKU товара').max(40),
        ozonId: z.string().trim().max(40).optional(),
        wbId: z.string().trim().max(40).optional(),
      })
      .optional(),
    receiptDate: z.string().regex(dateRegex, 'Формат даты: YYYY-MM-DD'),
    quantity: z.number().int().positive('Количество должно быть больше 0'),
    unitCost: z.number().min(0, 'Цена закупки не может быть отрицательной'),
    supplier: z.string().trim().min(1).max(120).optional(),
    note: z.string().trim().max(300).optional(),
  })
  .refine((v) => v.productId !== undefined || v.newProduct !== undefined, {
    message: 'Выберите существующий товар или создайте новый',
  });

const createSaleSchema = z.object({
  marketplace: z.enum(['Ozon', 'WB']),
  productId: z.number().int().positive(),
  saleDate: z.string().regex(dateRegex, 'Формат даты: YYYY-MM-DD'),
  quantity: z.number().int().positive('Количество должно быть больше 0'),
  unitPrice: z.number().min(0, 'Цена продажи не может быть отрицательной'),
  commission: z.number().min(0).default(0),
  logistics: z.number().min(0).default(0),
  advertising: z.number().min(0).default(0),
  externalOrderId: z.string().trim().max(64).optional(),
});

function toKopeks(rub: number): number {
  return Math.round(rub * 100);
}

export function createApiRouter(db: DatabaseSync): Router {
  const router = Router();

  router.get('/health', (_req, res) => {
    const row = db.prepare('SELECT COUNT(*) AS products FROM products').get() as {
      products: number;
    };
    res.json({ ok: true, products: row.products });
  });

  router.get('/dashboard', (req, res) => {
    const from = typeof req.query.from === 'string' ? req.query.from : undefined;
    const to = typeof req.query.to === 'string' ? req.query.to : undefined;
    const mpRaw =
      typeof req.query.marketplace === 'string' ? req.query.marketplace : undefined;
    const marketplace =
      mpRaw === 'Ozon' || mpRaw === 'WB' ? mpRaw : 'all';

    const data = getDashboardData(db, { from, to, marketplace });
    res.json(data);
  });

  router.post('/receipts', (req, res) => {
    const parsed = createReceiptSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: parsed.error.issues[0]?.message ?? 'Некорректные данные поступления',
      });
      return;
    }

    const input = parsed.data;

    try {
      const createdId = withTransaction(db, () => {
        let targetProductId = input.productId;

        if (!targetProductId && input.newProduct) {
          const existingSku = db
            .prepare('SELECT id FROM products WHERE sku = ?')
            .get(input.newProduct.sku) as { id: number } | undefined;

          if (existingSku) {
            throw new Error(`Товар с артикулом «${input.newProduct.sku}» уже существует`);
          }

          targetProductId = Number(
            db
              .prepare('INSERT INTO products (sku, name) VALUES (?, ?)')
              .run(input.newProduct.sku, input.newProduct.name).lastInsertRowid
          );

          if (input.newProduct.ozonId) {
            db.prepare(
              'INSERT INTO marketplace_mappings (product_id, marketplace, external_id, external_sku) VALUES (?, ?, ?, ?)'
            ).run(targetProductId, 'Ozon', input.newProduct.ozonId, input.newProduct.sku);
          }

          if (input.newProduct.wbId) {
            db.prepare(
              'INSERT INTO marketplace_mappings (product_id, marketplace, external_id, external_sku) VALUES (?, ?, ?, ?)'
            ).run(targetProductId, 'WB', input.newProduct.wbId, input.newProduct.sku);
          }
        } else if (targetProductId) {
          const productExists = db
            .prepare('SELECT id FROM products WHERE id = ?')
            .get(targetProductId);
          if (!productExists) {
            throw new Error('Выбранный товар не найден');
          }
        }

        const receiptResult = db
          .prepare(
            'INSERT INTO stock_receipts (product_id, receipt_date, quantity, unit_cost_kopeks, supplier, note) VALUES (?, ?, ?, ?, ?, ?)'
          )
          .run(
            targetProductId!,
            input.receiptDate,
            input.quantity,
            toKopeks(input.unitCost),
            input.supplier ?? 'Поставщик',
            input.note ?? null
          );

        recalculateFifo(db);
        return Number(receiptResult.lastInsertRowid);
      });

      res.status(201).json({ id: createdId });
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Ошибка добавления поступления';
      res.status(400).json({ error: message });
    }
  });

  router.delete('/receipts/:id', (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Некорректный ID поступления' });
      return;
    }

    try {
      withTransaction(db, () => {
        const exists = db
          .prepare('SELECT id FROM stock_receipts WHERE id = ?')
          .get(id);
        if (!exists) {
          throw new Error('Поступление не найдено');
        }

        db.exec('DELETE FROM fifo_allocations');
        db.prepare('DELETE FROM stock_receipts WHERE id = ?').run(id);
        recalculateFifo(db);
      });

      res.json({ ok: true });
    } catch (error) {
      if (error instanceof InsufficientStockError) {
        res.status(400).json({
          error: `Нельзя удалить партию: она уже списана на продажи (${error.message})`,
        });
        return;
      }
      res.status(400).json({
        error: error instanceof Error ? error.message : 'Ошибка удаления партии',
      });
    }
  });

  router.post('/sales', (req, res) => {
    const parsed = createSaleSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: parsed.error.issues[0]?.message ?? 'Некорректные данные продажи',
      });
      return;
    }

    const input = parsed.data;

    try {
      const createdId = withTransaction(db, () => {
        const productExists = db
          .prepare('SELECT id FROM products WHERE id = ?')
          .get(input.productId);
        if (!productExists) {
          throw new Error('Выбранный товар не найден');
        }

        const orderCode =
          input.externalOrderId ||
          `${input.marketplace === 'Ozon' ? 'OZ' : 'WB'}-${input.saleDate.replaceAll('-', '')}-${Math.floor(100 + Math.random() * 900)}`;

        const saleRes = db
          .prepare(
            'INSERT INTO sales (marketplace, product_id, sale_date, quantity, unit_price_kopeks, external_order_id) VALUES (?, ?, ?, ?, ?, ?)'
          )
          .run(
            input.marketplace,
            input.productId,
            input.saleDate,
            input.quantity,
            toKopeks(input.unitPrice),
            orderCode
          );

        const saleId = Number(saleRes.lastInsertRowid);
        const insertExpense = db.prepare(
          'INSERT INTO expenses (sale_id, marketplace, product_id, expense_date, category, amount_kopeks) VALUES (?, ?, ?, ?, ?, ?)'
        );

        if (input.commission > 0) {
          insertExpense.run(
            saleId,
            input.marketplace,
            input.productId,
            input.saleDate,
            'commission',
            toKopeks(input.commission)
          );
        }
        if (input.logistics > 0) {
          insertExpense.run(
            saleId,
            input.marketplace,
            input.productId,
            input.saleDate,
            'logistics',
            toKopeks(input.logistics)
          );
        }
        if (input.advertising > 0) {
          insertExpense.run(
            saleId,
            input.marketplace,
            input.productId,
            input.saleDate,
            'advertising',
            toKopeks(input.advertising)
          );
        }

        recalculateFifo(db);
        return saleId;
      });

      res.status(201).json({ id: createdId });
    } catch (error) {
      if (error instanceof InsufficientStockError) {
        res.status(400).json({ error: error.message });
        return;
      }
      res.status(400).json({
        error: error instanceof Error ? error.message : 'Ошибка добавления продажи',
      });
    }
  });

  router.delete('/sales/:id', (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Некорректный ID продажи' });
      return;
    }

    try {
      withTransaction(db, () => {
        const resDel = db.prepare('DELETE FROM sales WHERE id = ?').run(id);
        if (resDel.changes === 0) {
          throw new Error('Продажа не найдена');
        }
        recalculateFifo(db);
      });
      res.json({ ok: true });
    } catch (error) {
      res.status(400).json({
        error: error instanceof Error ? error.message : 'Ошибка удаления продажи',
      });
    }
  });

  router.post('/reset', (_req, res) => {
    resetToSeedData(db);
    res.json({ ok: true });
  });

  return router;
}
