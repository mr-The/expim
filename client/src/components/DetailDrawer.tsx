import { X } from 'lucide-react';
import type { DashboardData, DrawerSelection } from '../types';
import { formatFullDate, formatPct, formatRub, formatShortDate } from '../utils/format';

interface DetailDrawerProps {
  selection: DrawerSelection;
  data: DashboardData;
  onClose: () => void;
  onSelect: (selection: DrawerSelection) => void;
}

export function DetailDrawer({
  selection,
  data,
  onClose,
  onSelect,
}: DetailDrawerProps) {
  if (!selection) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/35 backdrop-blur-[1px]">
      <div className="flex h-full w-full max-w-lg flex-col bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <h3 className="text-base font-bold text-slate-900">
            {selection.kind === 'sale' && 'Детализация продажи и FIFO'}
            {selection.kind === 'product' && 'Экономика и партии товара'}
            {selection.kind === 'profit' && 'Расшифровка прибыли (P&L)'}
            {selection.kind === 'inventory' && 'Расшифровка товарных остатков'}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6">
          {selection.kind === 'sale' && (() => {
            const sale = data.sales.find((s) => s.id === selection.saleId);
            if (!sale) {
              return <p className="text-sm text-slate-500">Продажа не найдена</p>;
            }
            return (
              <div className="space-y-5">
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                  <div className="flex items-center justify-between">
                    <span
                      className={`rounded-md px-2 py-0.5 text-xs font-bold ${
                        sale.marketplace === 'Ozon'
                          ? 'bg-blue-100 text-blue-700'
                          : 'bg-fuchsia-100 text-fuchsia-700'
                      }`}
                    >
                      {sale.marketplace}
                    </span>
                    <span className="text-xs text-slate-500">
                      {formatFullDate(sale.saleDate)}
                    </span>
                  </div>
                  <div className="mt-2 text-lg font-bold text-slate-900">
                    {sale.productName}
                  </div>
                  <div className="text-xs text-slate-500">
                    {sale.quantity} шт. × {formatRub(sale.unitPrice)} · Заказ{' '}
                    {sale.externalOrderId ?? `#${sale.id}`}
                  </div>
                </div>

                <div>
                  <h4 className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Списание себестоимости по FIFO
                  </h4>
                  <div className="space-y-2">
                    {sale.allocations.map((a, idx) => (
                      <div
                        key={`${a.receiptId}-${idx}`}
                        className="flex items-center justify-between rounded-xl border border-indigo-100 bg-indigo-50/50 px-4 py-3 text-sm"
                      >
                        <div>
                          <div className="font-semibold text-slate-900">
                            Партия от {formatFullDate(a.receiptDate)}
                          </div>
                          <div className="text-xs text-slate-500">
                            {a.supplier} · {a.quantity} шт. × {formatRub(a.unitCost)}
                          </div>
                        </div>
                        <div className="tabular-nums font-bold text-indigo-700">
                          {formatRub(a.totalCost)}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div>
                  <h4 className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Формула финансового результата
                  </h4>
                  <div className="space-y-2 rounded-xl border border-slate-200 p-4 text-sm">
                    <div className="flex justify-between">
                      <span className="text-slate-600">Выручка</span>
                      <span className="tabular-nums font-semibold text-slate-900">
                        {formatRub(sale.revenue)}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-600">− Себестоимость FIFO</span>
                      <span className="tabular-nums text-indigo-700">
                        − {formatRub(sale.cogs)}
                      </span>
                    </div>
                    <div className="flex justify-between border-t border-slate-100 pt-2">
                      <span className="text-slate-600">− Комиссия площадки</span>
                      <span className="tabular-nums text-amber-700">
                        − {formatRub(sale.expenses.commission)}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-600">− Логистика</span>
                      <span className="tabular-nums text-amber-700">
                        − {formatRub(sale.expenses.logistics)}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-600">− Реклама</span>
                      <span className="tabular-nums text-amber-700">
                        − {formatRub(sale.expenses.advertising)}
                      </span>
                    </div>
                    <div className="flex justify-between border-t border-slate-200 pt-2.5 text-base font-bold">
                      <span className="text-slate-900">Чистая прибыль</span>
                      <span
                        className={`tabular-nums ${
                          sale.profit >= 0 ? 'text-emerald-700' : 'text-rose-600'
                        }`}
                      >
                        {formatRub(sale.profit)} ({formatPct(sale.marginPct)})
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            );
          })()}

          {selection.kind === 'product' && (() => {
            const product = data.byProduct.find(
              (p) => p.productId === selection.productId
            );
            if (!product) {
              return <p className="text-sm text-slate-500">Товар не найден</p>;
            }
            const productSales = data.sales.filter(
              (s) => s.productId === product.productId
            );
            const productReceipts = data.receipts.filter(
              (r) => r.productId === product.productId
            );

            return (
              <div className="space-y-5">
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                  <div className="text-lg font-bold text-slate-900">
                    {product.name}
                  </div>
                  <div className="mt-1 flex flex-wrap gap-1.5 text-xs">
                    <span className="rounded bg-white px-2 py-0.5 font-mono text-slate-600 ring-1 ring-slate-200">
                      {product.sku}
                    </span>
                    {product.mappings.map((m) => (
                      <span
                        key={`${m.marketplace}-${m.externalId}`}
                        className={`rounded px-2 py-0.5 font-mono ${
                          m.marketplace === 'Ozon'
                            ? 'bg-blue-100 text-blue-700'
                            : 'bg-fuchsia-100 text-fuchsia-700'
                        }`}
                      >
                        {m.marketplace}: {m.externalId}
                      </span>
                    ))}
                  </div>

                  <div className="mt-4 grid grid-cols-2 gap-3 text-xs">
                    <div className="rounded-lg bg-white p-3 ring-1 ring-slate-200/80">
                      <div className="text-slate-500">Чистая прибыль</div>
                      <div className="mt-1 tabular-nums text-base font-bold text-emerald-700">
                        {formatRub(product.profit)}
                      </div>
                      <div className="text-slate-400">
                        Маржа {formatPct(product.marginPct)}
                      </div>
                    </div>
                    <div className="rounded-lg bg-white p-3 ring-1 ring-slate-200/80">
                      <div className="text-slate-500">В остатках</div>
                      <div className="mt-1 tabular-nums text-base font-bold text-sky-700">
                        {formatRub(product.inventoryValue)}
                      </div>
                      <div className="text-slate-400">
                        {product.inventoryUnits} шт. на складе
                      </div>
                    </div>
                  </div>
                </div>

                <div>
                  <h4 className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Продажи в периоде ({productSales.length})
                  </h4>
                  <div className="space-y-2">
                    {productSales.length === 0 ? (
                      <p className="text-xs text-slate-400">
                        Продаж за выбранный период нет
                      </p>
                    ) : (
                      productSales.map((s) => (
                        <button
                          key={s.id}
                          type="button"
                          onClick={() => onSelect({ kind: 'sale', saleId: s.id })}
                          className="flex w-full items-center justify-between rounded-xl border border-slate-200 px-3.5 py-2.5 text-left text-xs transition hover:bg-slate-50"
                        >
                          <div>
                            <div className="font-semibold text-slate-800">
                              {formatShortDate(s.saleDate)} · {s.marketplace} ·{' '}
                              {s.quantity} шт.
                            </div>
                            <div className="text-slate-500">
                              Выручка {formatRub(s.revenue)} · COGS{' '}
                              {formatRub(s.cogs)}
                            </div>
                          </div>
                          <div className="tabular-nums font-bold text-emerald-700">
                            {formatRub(s.profit)}
                          </div>
                        </button>
                      ))
                    )}
                  </div>
                </div>

                <div>
                  <h4 className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Партии поступлений ({productReceipts.length})
                  </h4>
                  <div className="space-y-2">
                    {productReceipts.map((r) => (
                      <div
                        key={r.id}
                        className="flex items-center justify-between rounded-xl border border-slate-200 px-3.5 py-2.5 text-xs"
                      >
                        <div>
                          <div className="font-semibold text-slate-800">
                            {formatFullDate(r.receiptDate)} · {r.quantity} шт. ×{' '}
                            {formatRub(r.unitCost)}
                          </div>
                          <div className="text-slate-500">
                            Списано {r.consumedQty} · Осталось {r.remainingQty} шт.
                          </div>
                        </div>
                        <div className="tabular-nums font-semibold text-sky-700">
                          {formatRub(r.remainingValue)}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            );
          })()}

          {selection.kind === 'profit' && (
            <div className="space-y-5">
              <div className="space-y-2 rounded-xl border border-slate-200 p-4 text-sm">
                <div className="flex justify-between">
                  <span className="text-slate-600">Выручка за период</span>
                  <span className="tabular-nums font-semibold text-slate-900">
                    {formatRub(data.summary.revenue)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600">− Себестоимость FIFO</span>
                  <span className="tabular-nums text-indigo-700">
                    − {formatRub(data.summary.cogs)}
                  </span>
                </div>
                <div className="flex justify-between border-t border-slate-100 pt-2">
                  <span className="font-medium text-slate-700">Валовая прибыль</span>
                  <span className="tabular-nums font-semibold text-slate-900">
                    {formatRub(data.summary.grossProfit)} (
                    {formatPct(data.summary.grossMarginPct)})
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600">− Комиссия МП</span>
                  <span className="tabular-nums text-amber-700">
                    − {formatRub(data.summary.expenses.commission)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600">− Логистика</span>
                  <span className="tabular-nums text-amber-700">
                    − {formatRub(data.summary.expenses.logistics)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600">− Реклама</span>
                  <span className="tabular-nums text-amber-700">
                    − {formatRub(data.summary.expenses.advertising)}
                  </span>
                </div>
                <div className="flex justify-between border-t border-slate-200 pt-2.5 text-base font-bold">
                  <span className="text-slate-900">Чистая прибыль</span>
                  <span className="tabular-nums text-emerald-700">
                    {formatRub(data.summary.profit)} (
                    {formatPct(data.summary.marginPct)})
                  </span>
                </div>
              </div>

              <div>
                <h4 className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Операции, сформировавшие прибыль ({data.sales.length})
                </h4>
                <div className="space-y-2">
                  {data.sales.map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => onSelect({ kind: 'sale', saleId: s.id })}
                      className="flex w-full items-center justify-between rounded-xl border border-slate-200 px-3.5 py-2.5 text-left text-xs transition hover:bg-slate-50"
                    >
                      <div>
                        <div className="font-semibold text-slate-900">
                          {formatShortDate(s.saleDate)} · {s.marketplace} ·{' '}
                          {s.productName}
                        </div>
                        <div className="text-slate-500">
                          Выручка {formatRub(s.revenue)} − COGS {formatRub(s.cogs)} −
                          Расходы {formatRub(s.expenses.total)}
                        </div>
                      </div>
                      <span className="tabular-nums font-bold text-emerald-700">
                        {formatRub(s.profit)}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {selection.kind === 'inventory' && (
            <div className="space-y-5">
              <div className="rounded-xl border border-sky-200 bg-sky-50/70 p-4 text-sm">
                <div className="text-xs font-semibold uppercase tracking-wider text-sky-900">
                  Балансовый контроль (на {formatFullDate(data.period.to)})
                </div>
                <div className="mt-3 space-y-1.5">
                  <div className="flex justify-between">
                    <span className="text-slate-600">Всего закуплено</span>
                    <span className="tabular-nums font-semibold">
                      {formatRub(data.summary.purchasedTotal)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-600">− Списано в COGS</span>
                    <span className="tabular-nums text-indigo-700">
                      − {formatRub(data.summary.cumulativeCogs)}
                    </span>
                  </div>
                  <div className="flex justify-between border-t border-sky-200 pt-2 font-bold text-sky-900">
                    <span>= Стоимость текущих остатков</span>
                    <span className="tabular-nums">
                      {formatRub(data.summary.inventoryValue)} (
                      {data.summary.inventoryUnits} шт.)
                    </span>
                  </div>
                </div>
              </div>

              <div>
                <h4 className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Остатки в разрезе партий
                </h4>
                <div className="space-y-2">
                  {data.receipts
                    .filter((r) => r.remainingQty > 0)
                    .map((r) => (
                      <div
                        key={r.id}
                        className="flex items-center justify-between rounded-xl border border-slate-200 px-3.5 py-3 text-xs"
                      >
                        <div>
                          <div className="font-semibold text-slate-900">
                            {r.productName} · партия от{' '}
                            {formatFullDate(r.receiptDate)}
                          </div>
                          <div className="text-slate-500">
                            Осталось {r.remainingQty} из {r.quantity} шт. ×{' '}
                            {formatRub(r.unitCost)}
                          </div>
                        </div>
                        <div className="tabular-nums font-bold text-sky-700">
                          {formatRub(r.remainingValue)}
                        </div>
                      </div>
                    ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
