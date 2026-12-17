import type { ProductAnalytics, ReceiptRecord } from '../types';
import { formatRub, formatShortDate } from '../utils/format';

interface InventorySectionProps {
  products: ProductAnalytics[];
  receipts: ReceiptRecord[];
  periodTo: string;
}

export function InventorySection({
  products,
  receipts,
  periodTo,
}: InventorySectionProps) {
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
      <div className="mb-4 flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            Складские остатки и партии FIFO (на {formatShortDate(periodTo)})
          </h2>
          <p className="text-xs text-slate-500">
            Какие закупочные партии уже списаны в себестоимость, а какие формируют текущую оценку склада
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {products.map((product) => {
          const batches = receipts.filter((r) => r.productId === product.productId);
          return (
            <div
              key={product.productId}
              className="rounded-xl border border-slate-200 bg-slate-50/60 p-4"
            >
              <div className="flex items-center justify-between border-b border-slate-200/80 pb-3">
                <div>
                  <div className="font-semibold text-slate-900">{product.name}</div>
                  <div className="text-xs text-slate-500">
                    Артикул {product.sku}
                  </div>
                </div>
                <div className="text-right">
                  <div className="tabular-nums text-base font-bold text-sky-700">
                    {formatRub(product.inventoryValue)}
                  </div>
                  <div className="text-xs text-slate-500">
                    Остаток: {product.inventoryUnits} шт.
                  </div>
                </div>
              </div>

              <div className="mt-3 space-y-2.5">
                {batches.length === 0 ? (
                  <div className="text-xs text-slate-400">
                    Нет поступлений до {formatShortDate(periodTo)}
                  </div>
                ) : (
                  batches.map((b) => {
                    const usedPct =
                      b.quantity > 0 ? (b.consumedQty / b.quantity) * 100 : 0;
                    return (
                      <div
                        key={b.id}
                        className="rounded-lg border border-slate-200/80 bg-white p-3"
                      >
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-semibold text-slate-800">
                            Партия от {formatShortDate(b.receiptDate)} ·{' '}
                            {formatRub(b.unitCost)}/шт.
                          </span>
                          <span
                            className={`rounded-full px-2 py-0.5 font-medium ${
                              b.remainingQty === 0
                                ? 'bg-slate-100 text-slate-500'
                                : 'bg-sky-50 text-sky-700'
                            }`}
                          >
                            {b.remainingQty === 0
                              ? 'Списана полностью'
                              : `Осталось ${b.remainingQty} шт. (${formatRub(b.remainingValue)})`}
                          </span>
                        </div>
                        <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                          <div
                            className={`h-full rounded-full ${
                              b.remainingQty === 0 ? 'bg-slate-400' : 'bg-indigo-500'
                            }`}
                            style={{ width: `${Math.min(100, usedPct)}%` }}
                          />
                        </div>
                        <div className="mt-1.5 flex items-center justify-between text-[11px] text-slate-500">
                          <span>
                            Поступило {b.quantity} шт. · Списано {b.consumedQty} шт.
                          </span>
                          <span>{b.supplier}</span>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
