import { ChevronRight } from 'lucide-react';
import type { DrawerSelection, ProductAnalytics } from '../types';
import { formatPct, formatRub } from '../utils/format';

interface ProductsTableProps {
  products: ProductAnalytics[];
  onSelect: (selection: DrawerSelection) => void;
}

export function ProductsTable({ products, onSelect }: ProductsTableProps) {
  return (
    <section className="rounded-2xl border border-slate-200 bg-white shadow-xs">
      <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            Эффективность по товарам
          </h2>
          <p className="text-xs text-slate-500">
            Нажмите на строку, чтобы увидеть партии FIFO, продажи и маппинг SKU на Ozon/WB
          </p>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b border-slate-100 bg-slate-50/70 text-xs font-semibold text-slate-500">
              <th className="px-5 py-3">Товар и ID площадок</th>
              <th className="px-4 py-3 text-right">Продано</th>
              <th className="px-4 py-3 text-right">Выручка</th>
              <th className="px-4 py-3 text-right">COGS (FIFO)</th>
              <th className="px-4 py-3 text-right">Расходы МП</th>
              <th className="px-4 py-3 text-right">Прибыль</th>
              <th className="px-4 py-3 text-right">Маржа</th>
              <th className="px-5 py-3 text-right">Остаток (₽)</th>
              <th className="w-8 pr-3"></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {products.map((p) => (
              <tr
                key={p.productId}
                onClick={() => onSelect({ kind: 'product', productId: p.productId })}
                className="cursor-pointer transition hover:bg-slate-50"
              >
                <td className="px-5 py-3.5">
                  <div className="font-semibold text-slate-900">{p.name}</div>
                  <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500">
                    <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-slate-600">
                      {p.sku}
                    </span>
                    {p.mappings.map((m) => (
                      <span
                        key={`${m.marketplace}-${m.externalId}`}
                        className={`rounded px-1.5 py-0.5 font-mono ${
                          m.marketplace === 'Ozon'
                            ? 'bg-blue-50 text-blue-700'
                            : 'bg-fuchsia-50 text-fuchsia-700'
                        }`}
                      >
                        {m.marketplace}: {m.externalId}
                      </span>
                    ))}
                  </div>
                </td>
                <td className="tabular-nums px-4 py-3.5 text-right text-slate-700">
                  {p.unitsSold} шт.
                </td>
                <td className="tabular-nums px-4 py-3.5 text-right font-medium text-slate-900">
                  {formatRub(p.revenue)}
                </td>
                <td className="tabular-nums px-4 py-3.5 text-right text-slate-600">
                  {formatRub(p.cogs)}
                </td>
                <td className="tabular-nums px-4 py-3.5 text-right text-amber-700">
                  {formatRub(p.expenses)}
                </td>
                <td
                  className={`tabular-nums px-4 py-3.5 text-right font-bold ${
                    p.profit >= 0 ? 'text-emerald-700' : 'text-rose-600'
                  }`}
                >
                  {formatRub(p.profit)}
                </td>
                <td className="tabular-nums px-4 py-3.5 text-right">
                  <span
                    className={`inline-flex rounded-full px-2 py-0.5 text-xs font-semibold ${
                      p.marginPct >= 20
                        ? 'bg-emerald-50 text-emerald-700'
                        : p.marginPct > 0
                        ? 'bg-amber-50 text-amber-700'
                        : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {formatPct(p.marginPct)}
                  </span>
                </td>
                <td className="tabular-nums px-5 py-3.5 text-right">
                  <div className="font-medium text-slate-900">
                    {formatRub(p.inventoryValue)}
                  </div>
                  <div className="text-[11px] text-slate-500">
                    {p.inventoryUnits} шт.
                  </div>
                </td>
                <td className="pr-3 text-slate-300">
                  <ChevronRight className="h-4 w-4" />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
