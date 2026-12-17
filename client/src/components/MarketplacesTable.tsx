import type { MarketplaceAnalytics } from '../types';
import { formatPct, formatRub } from '../utils/format';

interface MarketplacesTableProps {
  marketplaces: MarketplaceAnalytics[];
}

export function MarketplacesTable({ marketplaces }: MarketplacesTableProps) {
  return (
    <section className="rounded-2xl border border-slate-200 bg-white shadow-xs">
      <div className="border-b border-slate-100 px-5 py-4">
        <h2 className="text-base font-semibold text-slate-900">
          Детализация по маркетплейсам
        </h2>
        <p className="text-xs text-slate-500">
          Выручка, себестоимость и структура расходов в разрезе площадок
        </p>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b border-slate-100 bg-slate-50/70 text-xs font-semibold text-slate-500">
              <th className="px-5 py-3">Площадка</th>
              <th className="px-4 py-3 text-right">Продаж</th>
              <th className="px-4 py-3 text-right">Шт.</th>
              <th className="px-4 py-3 text-right">Выручка</th>
              <th className="px-4 py-3 text-right">COGS (FIFO)</th>
              <th className="px-4 py-3 text-right">Комиссия</th>
              <th className="px-4 py-3 text-right">Логистика</th>
              <th className="px-4 py-3 text-right">Реклама</th>
              <th className="px-4 py-3 text-right">Прибыль</th>
              <th className="px-5 py-3 text-right">Маржа</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {marketplaces.map((m) => (
              <tr key={m.marketplace} className="hover:bg-slate-50/60">
                <td className="px-5 py-3.5">
                  <span
                    className={`inline-flex items-center rounded-md px-2.5 py-1 text-xs font-bold ${
                      m.marketplace === 'Ozon'
                        ? 'bg-blue-100 text-blue-700'
                        : 'bg-fuchsia-100 text-fuchsia-700'
                    }`}
                  >
                    {m.marketplace === 'WB' ? 'Wildberries' : 'Ozon'}
                  </span>
                </td>
                <td className="tabular-nums px-4 py-3.5 text-right text-slate-600">
                  {m.ordersCount}
                </td>
                <td className="tabular-nums px-4 py-3.5 text-right text-slate-700">
                  {m.unitsSold}
                </td>
                <td className="tabular-nums px-4 py-3.5 text-right font-medium text-slate-900">
                  {formatRub(m.revenue)}
                </td>
                <td className="tabular-nums px-4 py-3.5 text-right text-slate-600">
                  {formatRub(m.cogs)}
                </td>
                <td className="tabular-nums px-4 py-3.5 text-right text-slate-600">
                  {formatRub(m.commission)}
                </td>
                <td className="tabular-nums px-4 py-3.5 text-right text-slate-600">
                  {formatRub(m.logistics)}
                </td>
                <td className="tabular-nums px-4 py-3.5 text-right text-slate-600">
                  {formatRub(m.advertising)}
                </td>
                <td
                  className={`tabular-nums px-4 py-3.5 text-right font-bold ${
                    m.profit >= 0 ? 'text-emerald-700' : 'text-rose-600'
                  }`}
                >
                  {formatRub(m.profit)}
                </td>
                <td className="tabular-nums px-5 py-3.5 text-right font-semibold text-slate-800">
                  {formatPct(m.marginPct)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
