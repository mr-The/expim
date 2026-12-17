-- Управленческий P&L-отчёт по товарам и маркетплейсам за период
-- с учётом себестоимости, рассчитанной методом FIFO.
-- Этот же запрос исполняется приложением из server/src/db/report.sql.
--
-- Параметры:
--   1) fromDate (TEXT, YYYY-MM-DD)
--   2) toDate (TEXT, YYYY-MM-DD)
--   3) marketplace filter (TEXT 'Ozon' | 'WB' или NULL для всех площадок)
--   4) marketplace filter (повтор для условия ? IS NULL OR s.marketplace = ?)

WITH sales_in_period AS (
  SELECT
    s.id,
    s.product_id,
    s.marketplace,
    s.sale_date,
    s.quantity,
    s.unit_price_kopeks
  FROM sales s
  WHERE s.sale_date BETWEEN ? AND ?
    AND (? IS NULL OR s.marketplace = ?)
),
sale_cogs AS (
  SELECT
    fa.sale_id,
    SUM(fa.total_cost_kopeks) AS cogs_kopeks
  FROM fifo_allocations fa
  GROUP BY fa.sale_id
),
sale_expenses AS (
  SELECT
    e.sale_id,
    SUM(CASE WHEN e.category = 'commission' THEN e.amount_kopeks ELSE 0 END) AS commission_kopeks,
    SUM(CASE WHEN e.category = 'logistics' THEN e.amount_kopeks ELSE 0 END) AS logistics_kopeks,
    SUM(CASE WHEN e.category = 'advertising' THEN e.amount_kopeks ELSE 0 END) AS advertising_kopeks,
    SUM(CASE WHEN e.category = 'other' THEN e.amount_kopeks ELSE 0 END) AS other_expense_kopeks,
    SUM(e.amount_kopeks) AS expenses_kopeks
  FROM expenses e
  GROUP BY e.sale_id
)
SELECT
  p.id AS product_id,
  p.sku AS sku,
  p.name AS product_name,
  s.marketplace AS marketplace,
  COUNT(s.id) AS orders_count,
  SUM(s.quantity) AS units_sold,
  SUM(s.quantity * s.unit_price_kopeks) AS revenue_kopeks,
  COALESCE(SUM(sc.cogs_kopeks), 0) AS cogs_kopeks,
  COALESCE(SUM(se.commission_kopeks), 0) AS commission_kopeks,
  COALESCE(SUM(se.logistics_kopeks), 0) AS logistics_kopeks,
  COALESCE(SUM(se.advertising_kopeks), 0) AS advertising_kopeks,
  COALESCE(SUM(se.other_expense_kopeks), 0) AS other_expense_kopeks,
  COALESCE(SUM(se.expenses_kopeks), 0) AS expenses_kopeks,
  (
    SUM(s.quantity * s.unit_price_kopeks)
    - COALESCE(SUM(sc.cogs_kopeks), 0)
    - COALESCE(SUM(se.expenses_kopeks), 0)
  ) AS profit_kopeks,
  CASE
    WHEN SUM(s.quantity * s.unit_price_kopeks) > 0 THEN
      ROUND(
        100.0 * (
          SUM(s.quantity * s.unit_price_kopeks)
          - COALESCE(SUM(sc.cogs_kopeks), 0)
          - COALESCE(SUM(se.expenses_kopeks), 0)
        ) / SUM(s.quantity * s.unit_price_kopeks),
        2
      )
    ELSE 0.0
  END AS margin_pct
FROM sales_in_period s
JOIN products p ON p.id = s.product_id
LEFT JOIN sale_cogs sc ON sc.sale_id = s.id
LEFT JOIN sale_expenses se ON se.sale_id = s.id
GROUP BY p.id, p.sku, p.name, s.marketplace
ORDER BY profit_kopeks DESC, p.id ASC, s.marketplace ASC;
