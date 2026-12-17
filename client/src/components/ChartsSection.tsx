import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { DashboardData } from '../types';
import { formatPct, formatRub } from '../utils/format';

interface ChartsSectionProps {
  byProduct: DashboardData['byProduct'];
  byMarketplace: DashboardData['byMarketplace'];
  expenses: DashboardData['summary']['expenses'];
}

export function ChartsSection({
  byProduct,
  byMarketplace,
  expenses,
}: ChartsSectionProps) {
  const productChartData = byProduct
    .filter((p) => p.revenue > 0 || p.cogs > 0 || p.expenses > 0)
    .map((p) => ({
      name: p.name,
      Выручка: p.revenue,
      'Себестоимость FIFO': p.cogs,
      Расходы: p.expenses,
      Прибыль: p.profit,
    }));

  const expenseItems = [
    {
      label: 'Комиссия маркетплейсов',
      value: expenses.commission,
      color: 'bg-amber-500',
    },
    {
      label: 'Реклама и продвижение',
      value: expenses.advertising,
      color: 'bg-rose-500',
    },
    {
      label: 'Логистика и доставка',
      value: expenses.logistics,
      color: 'bg-indigo-500',
    },
  ].sort((a, b) => b.value - a.value);

  return (
    <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      {/* Левый блок: экономика по товарам */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-7">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              P&L по товарам
            </h2>
            <p className="text-xs text-slate-500">
              Выручка, списанная себестоимость FIFO, расходы МП и чистая прибыль
            </p>
          </div>
        </div>
        {productChartData.length === 0 ? (
          <div className="flex h-64 items-center justify-center text-sm text-slate-400">
            Нет продаж за выбранный период
          </div>
        ) : (
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={productChartData}
                margin={{ top: 8, right: 12, left: 0, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis
                  dataKey="name"
                  tick={{ fill: '#475569', fontSize: 12 }}
                  axisLine={{ stroke: '#cbd5e1' }}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fill: '#64748b', fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) => `${v} ₽`}
                />
                <Tooltip
                  formatter={(value) => formatRub(Number(value))}
                  contentStyle={{
                    borderRadius: '12px',
                    borderColor: '#e2e8f0',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="Выручка" fill="#0f172a" radius={[6, 6, 0, 0]} />
                <Bar dataKey="Себестоимость FIFO" fill="#6366f1" radius={[6, 6, 0, 0]} />
                <Bar dataKey="Расходы" fill="#f59e0b" radius={[6, 6, 0, 0]} />
                <Bar dataKey="Прибыль" fill="#10b981" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      {/* Правый блок: структура расходов + маржинальность площадок */}
      <div className="flex flex-col gap-6 lg:col-span-5">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Где самые высокие расходы
              </h2>
              <p className="text-xs text-slate-500">
                Структура удержаний площадок за период
              </p>
            </div>
            <span className="tabular-nums text-sm font-bold text-slate-900">
              {formatRub(expenses.total)}
            </span>
          </div>

          <div className="mt-4 space-y-3">
            {expenseItems.map((item) => {
              const share =
                expenses.total > 0 ? (item.value / expenses.total) * 100 : 0;
              return (
                <div key={item.label}>
                  <div className="mb-1 flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-700">{item.label}</span>
                    <span className="tabular-nums font-semibold text-slate-900">
                      {formatRub(item.value)}{' '}
                      <span className="font-normal text-slate-400">
                        ({formatPct(share)})
                      </span>
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className={`h-full rounded-full ${item.color}`}
                      style={{ width: `${Math.min(100, share)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <h2 className="text-base font-semibold text-slate-900">
            Сравнение площадок
          </h2>
          <div className="mt-3 grid grid-cols-2 gap-3">
            {byMarketplace.map((mp) => {
              const isOzon = mp.marketplace === 'Ozon';
              return (
                <div
                  key={mp.marketplace}
                  className="rounded-xl border border-slate-100 bg-slate-50/70 p-3.5"
                >
                  <div className="flex items-center justify-between">
                    <span
                      className={`inline-flex items-center rounded-md px-2 py-0.5 text-xs font-bold ${
                        isOzon
                          ? 'bg-blue-100 text-blue-700'
                          : 'bg-fuchsia-100 text-fuchsia-700'
                      }`}
                    >
                      {mp.marketplace === 'WB' ? 'Wildberries' : 'Ozon'}
                    </span>
                    <span className="tabular-nums text-xs font-semibold text-emerald-700">
                      {formatPct(mp.marginPct)}
                    </span>
                  </div>
                  <div className="mt-2.5 tabular-nums text-lg font-bold text-slate-900">
                    {formatRub(mp.profit)}
                  </div>
                  <div className="mt-0.5 text-[11px] text-slate-500">
                    Выручка {formatRub(mp.revenue)} · {mp.unitsSold} шт.
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
