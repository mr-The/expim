import { ArrowUpRight, Banknote, Boxes, Layers, Receipt, Wallet } from 'lucide-react';
import type { DashboardData, DrawerSelection } from '../types';
import { formatPct, formatRub, formatShortDate } from '../utils/format';

interface KpiCardsProps {
  summary: DashboardData['summary'];
  periodTo: string;
  onSelect: (selection: DrawerSelection) => void;
}

export function KpiCards({ summary, periodTo, onSelect }: KpiCardsProps) {
  const cogsShare =
    summary.revenue > 0 ? (summary.cogs / summary.revenue) * 100 : 0;
  const expShare =
    summary.revenue > 0 ? (summary.expenses.total / summary.revenue) * 100 : 0;

  return (
    <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
      {/* 1. Чистая прибыль */}
      <button
        type="button"
        onClick={() => onSelect({ kind: 'profit' })}
        className="group flex flex-col justify-between rounded-2xl border border-emerald-200 bg-gradient-to-br from-emerald-50/90 to-white p-5 text-left shadow-xs transition hover:border-emerald-300 hover:shadow-md"
      >
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold uppercase tracking-wider text-emerald-800">
            Чистая прибыль
          </span>
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-100 text-emerald-700">
            <Wallet className="h-4 w-4" />
          </div>
        </div>
        <div className="mt-3">
          <div
            className={`tabular-nums text-2xl font-bold tracking-tight ${
              summary.profit >= 0 ? 'text-slate-900' : 'text-rose-600'
            }`}
          >
            {formatRub(summary.profit)}
          </div>
          <div className="mt-2 flex items-center justify-between gap-2">
            <span className="inline-flex items-center rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-semibold text-emerald-800">
              Маржа {formatPct(summary.marginPct)}
            </span>
            <span className="inline-flex items-center gap-0.5 text-xs font-medium text-emerald-700 opacity-80 group-hover:opacity-100">
              Детали
              <ArrowUpRight className="h-3.5 w-3.5" />
            </span>
          </div>
        </div>
      </button>

      {/* 2. Выручка */}
      <button
        type="button"
        onClick={() => onSelect({ kind: 'profit' })}
        className="group flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 text-left shadow-xs transition hover:border-slate-300 hover:shadow-md"
      >
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Выручка
          </span>
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100 text-slate-600">
            <Banknote className="h-4 w-4" />
          </div>
        </div>
        <div className="mt-3">
          <div className="tabular-nums text-2xl font-bold tracking-tight text-slate-900">
            {formatRub(summary.revenue)}
          </div>
          <div className="mt-2 flex items-center justify-between text-xs text-slate-500">
            <span>
              {summary.unitsSold} шт. · {summary.ordersCount} продаж
            </span>
            <span>Валовая {formatPct(summary.grossMarginPct)}</span>
          </div>
        </div>
      </button>

      {/* 3. Себестоимость FIFO */}
      <button
        type="button"
        onClick={() => onSelect({ kind: 'profit' })}
        className="group flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 text-left shadow-xs transition hover:border-slate-300 hover:shadow-md"
      >
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Себестоимость (FIFO)
          </span>
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
            <Layers className="h-4 w-4" />
          </div>
        </div>
        <div className="mt-3">
          <div className="tabular-nums text-2xl font-bold tracking-tight text-slate-900">
            {formatRub(summary.cogs)}
          </div>
          <div className="mt-2 flex items-center justify-between text-xs text-slate-500">
            <span>Доля в выручке {formatPct(cogsShare)}</span>
            <span className="text-indigo-600">По партиям</span>
          </div>
        </div>
      </button>

      {/* 4. Расходы маркетплейсов */}
      <button
        type="button"
        onClick={() => onSelect({ kind: 'profit' })}
        className="group flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 text-left shadow-xs transition hover:border-slate-300 hover:shadow-md"
      >
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Расходы площадок
          </span>
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-50 text-amber-600">
            <Receipt className="h-4 w-4" />
          </div>
        </div>
        <div className="mt-3">
          <div className="tabular-nums text-2xl font-bold tracking-tight text-slate-900">
            {formatRub(summary.expenses.total)}
          </div>
          <div className="mt-2 text-xs text-slate-500">
            <span className="tabular-nums">
              Ком {formatRub(summary.expenses.commission)} · Лог{' '}
              {formatRub(summary.expenses.logistics)} · Рекл{' '}
              {formatRub(summary.expenses.advertising)}
            </span>
            <span className="ml-1 text-amber-700">({formatPct(expShare)})</span>
          </div>
        </div>
      </button>

      {/* 5. Деньги в остатках */}
      <button
        type="button"
        onClick={() => onSelect({ kind: 'inventory' })}
        className="group flex flex-col justify-between rounded-2xl border border-sky-200 bg-gradient-to-br from-sky-50/80 to-white p-5 text-left shadow-xs transition hover:border-sky-300 hover:shadow-md"
      >
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold uppercase tracking-wider text-sky-900">
            Деньги в остатках
          </span>
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-sky-100 text-sky-700">
            <Boxes className="h-4 w-4" />
          </div>
        </div>
        <div className="mt-3">
          <div className="tabular-nums text-2xl font-bold tracking-tight text-slate-900">
            {formatRub(summary.inventoryValue)}
          </div>
          <div className="mt-2 flex items-center justify-between text-xs text-slate-600">
            <span>
              {summary.inventoryUnits} шт. на {formatShortDate(periodTo)}
            </span>
            <span className="inline-flex items-center gap-0.5 font-medium text-sky-700">
              Партии
              <ArrowUpRight className="h-3.5 w-3.5" />
            </span>
          </div>
        </div>
      </button>
    </section>
  );
}
