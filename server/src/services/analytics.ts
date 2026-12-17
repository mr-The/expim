import fs from 'node:fs';
import type { DatabaseSync } from 'node:sqlite';
import { resolveDbAsset } from '../db/connection.js';

export type Marketplace = 'Ozon' | 'WB';

export interface ReportSqlRow {
  product_id: number;
  sku: string;
  product_name: string;
  marketplace: Marketplace;
  orders_count: number;
  units_sold: number;
  revenue_kopeks: number;
  cogs_kopeks: number;
  commission_kopeks: number;
  logistics_kopeks: number;
  advertising_kopeks: number;
  other_expense_kopeks: number;
  expenses_kopeks: number;
  profit_kopeks: number;
  margin_pct: number;
}

export interface DashboardQuery {
  from?: string;
  to?: string;
  marketplace?: Marketplace | 'all';
}

function toRub(kopeks: number): number {
  return Math.round(kopeks) / 100;
}

function roundPct(numeratorKopeks: number, denominatorKopeks: number): number {
  if (denominatorKopeks <= 0) return 0;
  return Math.round((numeratorKopeks / denominatorKopeks) * 10000) / 100;
}

let cachedReportSql: string | null = null;
export function getReportSql(): string {
  if (!cachedReportSql) {
    cachedReportSql = fs.readFileSync(resolveDbAsset('report.sql'), 'utf-8');
  }
  return cachedReportSql;
}

export function executeReportQuery(
  db: DatabaseSync,
  fromDate: string,
  toDate: string,
  marketplace: Marketplace | null
): ReportSqlRow[] {
  const sql = getReportSql();
  return db
    .prepare(sql)
    .all(fromDate, toDate, marketplace, marketplace) as unknown as ReportSqlRow[];
}

export function getDashboardData(db: DatabaseSync, query: DashboardQuery = {}) {
  const bounds = db
    .prepare(
      `
      SELECT
        MIN(d) AS min_date,
        MAX(d) AS max_date
      FROM (
        SELECT receipt_date AS d FROM stock_receipts
        UNION ALL
        SELECT sale_date AS d FROM sales
      )
      `
    )
    .get() as { min_date: string | null; max_date: string | null };

  const today = new Date().toISOString().slice(0, 10);
  const minDate = bounds.min_date ?? today;
  const maxDate = bounds.max_date ?? today;

  const fromDate = query.from && /^\d{4}-\d{2}-\d{2}$/.test(query.from) ? query.from : minDate;
  const toDate = query.to && /^\d{4}-\d{2}-\d{2}$/.test(query.to) ? query.to : maxDate;
  const marketplaceFilter: Marketplace | null =
    query.marketplace === 'Ozon' || query.marketplace === 'WB'
      ? query.marketplace
      : null;

  const reportRows = executeReportQuery(db, fromDate, toDate, marketplaceFilter);

  // Агрегация сводных показателей за период
  let revenueKopeks = 0;
  let cogsKopeks = 0;
  let commissionKopeks = 0;
  let logisticsKopeks = 0;
  let advertisingKopeks = 0;
  let otherExpenseKopeks = 0;
  let expensesKopeks = 0;
  let profitKopeks = 0;
  let unitsSold = 0;
  let ordersCount = 0;

  for (const row of reportRows) {
    revenueKopeks += row.revenue_kopeks;
    cogsKopeks += row.cogs_kopeks;
    commissionKopeks += row.commission_kopeks;
    logisticsKopeks += row.logistics_kopeks;
    advertisingKopeks += row.advertising_kopeks;
    otherExpenseKopeks += row.other_expense_kopeks;
    expensesKopeks += row.expenses_kopeks;
    profitKopeks += row.profit_kopeks;
    unitsSold += row.units_sold;
    ordersCount += row.orders_count;
  }

  const grossProfitKopeks = revenueKopeks - cogsKopeks;

  // Остатки товаров и партий на конец периода (toDate)
  const batchStockRows = db
    .prepare(
      `
      SELECT
        sr.id AS receipt_id,
        sr.product_id,
        p.sku,
        p.name AS product_name,
        sr.receipt_date,
        sr.quantity AS initial_qty,
        sr.unit_cost_kopeks,
        sr.supplier,
        sr.note,
        COALESCE(SUM(CASE WHEN s.sale_date <= ? THEN fa.quantity ELSE 0 END), 0) AS consumed_qty
      FROM stock_receipts sr
      JOIN products p ON p.id = sr.product_id
      LEFT JOIN fifo_allocations fa ON fa.receipt_id = sr.id
      LEFT JOIN sales s ON s.id = fa.sale_id
      WHERE sr.receipt_date <= ?
      GROUP BY sr.id
      ORDER BY sr.receipt_date ASC, sr.id ASC
      `
    )
    .all(toDate, toDate) as unknown as Array<{
    receipt_id: number;
    product_id: number;
    sku: string;
    product_name: string;
    receipt_date: string;
    initial_qty: number;
    unit_cost_kopeks: number;
    supplier: string;
    note: string | null;
    consumed_qty: number;
  }>;

  // Контроль общего закупочного объёма и списанной себестоимости до toDate
  const cumulativePurchasesKopeks = batchStockRows.reduce(
    (sum, b) => sum + b.initial_qty * b.unit_cost_kopeks,
    0
  );
  const cumulativeCogsRow = db
    .prepare(
      `
      SELECT COALESCE(SUM(fa.total_cost_kopeks), 0) AS total_cogs
      FROM fifo_allocations fa
      JOIN sales s ON s.id = fa.sale_id
      WHERE s.sale_date <= ?
      `
    )
    .get(toDate) as { total_cogs: number };

  let inventoryUnits = 0;
  let inventoryValueKopeks = 0;
  const inventoryByProduct = new Map<number, { units: number; valueKopeks: number }>();

  for (const b of batchStockRows) {
    const remainingQty = Math.max(0, b.initial_qty - b.consumed_qty);
    const remainingValueKopeks = remainingQty * b.unit_cost_kopeks;
    inventoryUnits += remainingQty;
    inventoryValueKopeks += remainingValueKopeks;

    const current = inventoryByProduct.get(b.product_id) ?? {
      units: 0,
      valueKopeks: 0,
    };
    current.units += remainingQty;
    current.valueKopeks += remainingValueKopeks;
    inventoryByProduct.set(b.product_id, current);
  }

  // Справочник товаров и маппингов Ozon/WB
  const allProducts = db
    .prepare('SELECT id, sku, name FROM products ORDER BY id ASC')
    .all() as unknown as Array<{ id: number; sku: string; name: string }>;

  const allMappings = db
    .prepare(
      'SELECT product_id, marketplace, external_id, external_sku FROM marketplace_mappings ORDER BY id ASC'
    )
    .all() as unknown as Array<{
    product_id: number;
    marketplace: Marketplace;
    external_id: string;
    external_sku: string | null;
  }>;

  const mappingsByProduct = new Map<
    number,
    Array<{ marketplace: Marketplace; externalId: string; externalSku: string | null }>
  >();
  for (const m of allMappings) {
    const list = mappingsByProduct.get(m.product_id) ?? [];
    list.push({
      marketplace: m.marketplace,
      externalId: m.external_id,
      externalSku: m.external_sku,
    });
    mappingsByProduct.set(m.product_id, list);
  }

  // Агрегация по товарам (включая товары без продаж в периоде, если есть остатки)
  const productAggMap = new Map<
    number,
    {
      productId: number;
      sku: string;
      name: string;
      unitsSold: number;
      ordersCount: number;
      revenueKopeks: number;
      cogsKopeks: number;
      commissionKopeks: number;
      logisticsKopeks: number;
      advertisingKopeks: number;
      otherExpenseKopeks: number;
      expensesKopeks: number;
      profitKopeks: number;
    }
  >();

  for (const p of allProducts) {
    productAggMap.set(p.id, {
      productId: p.id,
      sku: p.sku,
      name: p.name,
      unitsSold: 0,
      ordersCount: 0,
      revenueKopeks: 0,
      cogsKopeks: 0,
      commissionKopeks: 0,
      logisticsKopeks: 0,
      advertisingKopeks: 0,
      otherExpenseKopeks: 0,
      expensesKopeks: 0,
      profitKopeks: 0,
    });
  }

  for (const row of reportRows) {
    const agg = productAggMap.get(row.product_id);
    if (!agg) continue;
    agg.unitsSold += row.units_sold;
    agg.ordersCount += row.orders_count;
    agg.revenueKopeks += row.revenue_kopeks;
    agg.cogsKopeks += row.cogs_kopeks;
    agg.commissionKopeks += row.commission_kopeks;
    agg.logisticsKopeks += row.logistics_kopeks;
    agg.advertisingKopeks += row.advertising_kopeks;
    agg.otherExpenseKopeks += row.other_expense_kopeks;
    agg.expensesKopeks += row.expenses_kopeks;
    agg.profitKopeks += row.profit_kopeks;
  }

  const byProduct = Array.from(productAggMap.values())
    .map((p) => {
      const inv = inventoryByProduct.get(p.productId) ?? {
        units: 0,
        valueKopeks: 0,
      };
      return {
        productId: p.productId,
        sku: p.sku,
        name: p.name,
        mappings: mappingsByProduct.get(p.productId) ?? [],
        ordersCount: p.ordersCount,
        unitsSold: p.unitsSold,
        revenue: toRub(p.revenueKopeks),
        cogs: toRub(p.cogsKopeks),
        grossProfit: toRub(p.revenueKopeks - p.cogsKopeks),
        commission: toRub(p.commissionKopeks),
        logistics: toRub(p.logisticsKopeks),
        advertising: toRub(p.advertisingKopeks),
        expenses: toRub(p.expensesKopeks),
        profit: toRub(p.profitKopeks),
        marginPct: roundPct(p.profitKopeks, p.revenueKopeks),
        inventoryUnits: inv.units,
        inventoryValue: toRub(inv.valueKopeks),
      };
    })
    .sort((a, b) => b.profit - a.profit || a.productId - b.productId);

  // Агрегация по маркетплейсам
  const marketplaces: Marketplace[] = ['Ozon', 'WB'];
  const byMarketplace = marketplaces.map((mp) => {
    const rows = reportRows.filter((r) => r.marketplace === mp);
    const rev = rows.reduce((s, r) => s + r.revenue_kopeks, 0);
    const cogs = rows.reduce((s, r) => s + r.cogs_kopeks, 0);
    const comm = rows.reduce((s, r) => s + r.commission_kopeks, 0);
    const log = rows.reduce((s, r) => s + r.logistics_kopeks, 0);
    const adv = rows.reduce((s, r) => s + r.advertising_kopeks, 0);
    const other = rows.reduce((s, r) => s + r.other_expense_kopeks, 0);
    const exp = rows.reduce((s, r) => s + r.expenses_kopeks, 0);
    const prof = rows.reduce((s, r) => s + r.profit_kopeks, 0);
    const units = rows.reduce((s, r) => s + r.units_sold, 0);
    const orders = rows.reduce((s, r) => s + r.orders_count, 0);

    return {
      marketplace: mp,
      ordersCount: orders,
      unitsSold: units,
      revenue: toRub(rev),
      cogs: toRub(cogs),
      commission: toRub(comm),
      logistics: toRub(log),
      advertising: toRub(adv),
      otherExpense: toRub(other),
      expenses: toRub(exp),
      profit: toRub(prof),
      marginPct: roundPct(prof, rev),
      shareOfRevenuePct: roundPct(rev, revenueKopeks),
    };
  });

  // Детализация продаж за период с FIFO-аллокациями и расходами
  const salesRows = db
    .prepare(
      `
      SELECT
        s.id,
        s.marketplace,
        s.product_id,
        p.sku,
        p.name AS product_name,
        s.sale_date,
        s.quantity,
        s.unit_price_kopeks,
        s.external_order_id
      FROM sales s
      JOIN products p ON p.id = s.product_id
      WHERE s.sale_date BETWEEN ? AND ?
        AND (? IS NULL OR s.marketplace = ?)
      ORDER BY s.sale_date DESC, s.id DESC
      `
    )
    .all(fromDate, toDate, marketplaceFilter, marketplaceFilter) as unknown as Array<{
    id: number;
    marketplace: Marketplace;
    product_id: number;
    sku: string;
    product_name: string;
    sale_date: string;
    quantity: number;
    unit_price_kopeks: number;
    external_order_id: string | null;
  }>;

  const allocationRows = db
    .prepare(
      `
      SELECT
        fa.sale_id,
        fa.receipt_id,
        sr.receipt_date,
        sr.supplier,
        fa.quantity,
        fa.unit_cost_kopeks,
        fa.total_cost_kopeks
      FROM fifo_allocations fa
      JOIN stock_receipts sr ON sr.id = fa.receipt_id
      JOIN sales s ON s.id = fa.sale_id
      WHERE s.sale_date BETWEEN ? AND ?
        AND (? IS NULL OR s.marketplace = ?)
      ORDER BY sr.receipt_date ASC, fa.id ASC
      `
    )
    .all(fromDate, toDate, marketplaceFilter, marketplaceFilter) as unknown as Array<{
    sale_id: number;
    receipt_id: number;
    receipt_date: string;
    supplier: string;
    quantity: number;
    unit_cost_kopeks: number;
    total_cost_kopeks: number;
  }>;

  const expenseRows = db
    .prepare(
      `
      SELECT
        e.sale_id,
        e.category,
        SUM(e.amount_kopeks) AS amount_kopeks
      FROM expenses e
      JOIN sales s ON s.id = e.sale_id
      WHERE s.sale_date BETWEEN ? AND ?
        AND (? IS NULL OR s.marketplace = ?)
      GROUP BY e.sale_id, e.category
      `
    )
    .all(fromDate, toDate, marketplaceFilter, marketplaceFilter) as unknown as Array<{
    sale_id: number;
    category: 'commission' | 'logistics' | 'advertising' | 'other';
    amount_kopeks: number;
  }>;

  const allocationsBySale = new Map<number, typeof allocationRows>();
  for (const a of allocationRows) {
    const list = allocationsBySale.get(a.sale_id) ?? [];
    list.push(a);
    allocationsBySale.set(a.sale_id, list);
  }

  const expensesBySale = new Map<
    number,
    { commission: number; logistics: number; advertising: number; other: number }
  >();
  for (const e of expenseRows) {
    const current = expensesBySale.get(e.sale_id) ?? {
      commission: 0,
      logistics: 0,
      advertising: 0,
      other: 0,
    };
    current[e.category] += e.amount_kopeks;
    expensesBySale.set(e.sale_id, current);
  }

  const sales = salesRows.map((s) => {
    const revKopeks = s.quantity * s.unit_price_kopeks;
    const allocs = allocationsBySale.get(s.id) ?? [];
    const saleCogsKopeks = allocs.reduce((sum, a) => sum + a.total_cost_kopeks, 0);
    const exp = expensesBySale.get(s.id) ?? {
      commission: 0,
      logistics: 0,
      advertising: 0,
      other: 0,
    };
    const totalExpKopeks =
      exp.commission + exp.logistics + exp.advertising + exp.other;
    const saleProfitKopeks = revKopeks - saleCogsKopeks - totalExpKopeks;

    return {
      id: s.id,
      marketplace: s.marketplace,
      productId: s.product_id,
      sku: s.sku,
      productName: s.product_name,
      saleDate: s.sale_date,
      quantity: s.quantity,
      unitPrice: toRub(s.unit_price_kopeks),
      revenue: toRub(revKopeks),
      cogs: toRub(saleCogsKopeks),
      grossProfit: toRub(revKopeks - saleCogsKopeks),
      expenses: {
        commission: toRub(exp.commission),
        logistics: toRub(exp.logistics),
        advertising: toRub(exp.advertising),
        other: toRub(exp.other),
        total: toRub(totalExpKopeks),
      },
      profit: toRub(saleProfitKopeks),
      marginPct: roundPct(saleProfitKopeks, revKopeks),
      externalOrderId: s.external_order_id,
      allocations: allocs.map((a) => ({
        receiptId: a.receipt_id,
        receiptDate: a.receipt_date,
        supplier: a.supplier,
        quantity: a.quantity,
        unitCost: toRub(a.unit_cost_kopeks),
        totalCost: toRub(a.total_cost_kopeks),
      })),
    };
  });

  // Дневная динамика за период (в хронологическом порядке)
  const dailyMap = new Map<
    string,
    { date: string; revenue: number; cogs: number; expenses: number; profit: number }
  >();
  for (const s of [...sales].reverse()) {
    const cur = dailyMap.get(s.saleDate) ?? {
      date: s.saleDate,
      revenue: 0,
      cogs: 0,
      expenses: 0,
      profit: 0,
    };
    cur.revenue = Math.round((cur.revenue + s.revenue) * 100) / 100;
    cur.cogs = Math.round((cur.cogs + s.cogs) * 100) / 100;
    cur.expenses = Math.round((cur.expenses + s.expenses.total) * 100) / 100;
    cur.profit = Math.round((cur.profit + s.profit) * 100) / 100;
    dailyMap.set(s.saleDate, cur);
  }
  const dailySeries = Array.from(dailyMap.values());

  // Привязки партий к продажам (для аудита партий)
  const usageRows = db
    .prepare(
      `
      SELECT
        fa.receipt_id,
        fa.sale_id,
        s.sale_date,
        s.marketplace,
        fa.quantity,
        fa.total_cost_kopeks
      FROM fifo_allocations fa
      JOIN sales s ON s.id = fa.sale_id
      WHERE s.sale_date <= ?
      ORDER BY s.sale_date ASC, fa.id ASC
      `
    )
    .all(toDate) as unknown as Array<{
    receipt_id: number;
    sale_id: number;
    sale_date: string;
    marketplace: Marketplace;
    quantity: number;
    total_cost_kopeks: number;
  }>;

  const usageByReceipt = new Map<number, typeof usageRows>();
  for (const u of usageRows) {
    const list = usageByReceipt.get(u.receipt_id) ?? [];
    list.push(u);
    usageByReceipt.set(u.receipt_id, list);
  }

  const receipts = batchStockRows.map((b) => {
    const remainingQty = Math.max(0, b.initial_qty - b.consumed_qty);
    const usages = usageByReceipt.get(b.receipt_id) ?? [];
    return {
      id: b.receipt_id,
      productId: b.product_id,
      sku: b.sku,
      productName: b.product_name,
      receiptDate: b.receipt_date,
      inPeriod: b.receipt_date >= fromDate && b.receipt_date <= toDate,
      quantity: b.initial_qty,
      unitCost: toRub(b.unit_cost_kopeks),
      totalCost: toRub(b.initial_qty * b.unit_cost_kopeks),
      consumedQty: b.consumed_qty,
      remainingQty,
      remainingValue: toRub(remainingQty * b.unit_cost_kopeks),
      supplier: b.supplier,
      note: b.note,
      usedInSales: usages.map((u) => ({
        saleId: u.sale_id,
        saleDate: u.sale_date,
        marketplace: u.marketplace,
        quantity: u.quantity,
        totalCost: toRub(u.total_cost_kopeks),
      })),
    };
  });

  // Справочник товаров с текущим полным остатком (на maxDate) для форм ввода
  const latestStockRows = db
    .prepare(
      `
      SELECT
        sr.product_id,
        SUM(sr.quantity) - COALESCE(SUM(consumed.qty), 0) AS available_qty
      FROM stock_receipts sr
      LEFT JOIN (
        SELECT receipt_id, SUM(quantity) AS qty
        FROM fifo_allocations
        GROUP BY receipt_id
      ) consumed ON consumed.receipt_id = sr.id
      GROUP BY sr.product_id
      `
    )
    .all() as unknown as Array<{ product_id: number; available_qty: number }>;

  const latestStockMap = new Map<number, number>(
    latestStockRows.map((r) => [r.product_id, Math.max(0, r.available_qty)])
  );

  const products = allProducts.map((p) => ({
    id: p.id,
    sku: p.sku,
    name: p.name,
    availableQty: latestStockMap.get(p.id) ?? 0,
    mappings: mappingsByProduct.get(p.id) ?? [],
  }));

  return {
    period: {
      from: fromDate,
      to: toDate,
      minDate,
      maxDate,
      marketplace: marketplaceFilter ?? 'all',
    },
    summary: {
      revenue: toRub(revenueKopeks),
      cogs: toRub(cogsKopeks),
      grossProfit: toRub(grossProfitKopeks),
      expenses: {
        total: toRub(expensesKopeks),
        commission: toRub(commissionKopeks),
        logistics: toRub(logisticsKopeks),
        advertising: toRub(advertisingKopeks),
        other: toRub(otherExpenseKopeks),
      },
      profit: toRub(profitKopeks),
      marginPct: roundPct(profitKopeks, revenueKopeks),
      grossMarginPct: roundPct(grossProfitKopeks, revenueKopeks),
      unitsSold,
      ordersCount,
      inventoryUnits,
      inventoryValue: toRub(inventoryValueKopeks),
      purchasedTotal: toRub(cumulativePurchasesKopeks),
      cumulativeCogs: toRub(cumulativeCogsRow.total_cogs),
    },
    byProduct,
    byMarketplace,
    dailySeries,
    sales,
    receipts,
    products,
    sqlQuery: getReportSql(),
  };
}
