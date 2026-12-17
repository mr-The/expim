import { Calendar, Code2, Plus, RotateCcw, TrendingUp } from 'lucide-react';
import type { Marketplace } from '../types';

interface HeaderBarProps {
  from: string;
  to: string;
  minDate: string;
  maxDate: string;
  marketplace: Marketplace | 'all';
  onChangeFrom: (v: string) => void;
  onChangeTo: (v: string) => void;
  onChangeMarketplace: (v: Marketplace | 'all') => void;
  onApplyPreset: (from: string, to: string) => void;
  onOpenReceiptModal: () => void;
  onOpenSaleModal: () => void;
  onOpenSqlModal: () => void;
  onReset: () => void;
  resetting: boolean;
}

export function HeaderBar({
  from,
  to,
  minDate,
  maxDate,
  marketplace,
  onChangeFrom,
  onChangeTo,
  onChangeMarketplace,
  onApplyPreset,
  onOpenReceiptModal,
  onOpenSaleModal,
  onOpenSqlModal,
  onReset,
  resetting,
}: HeaderBarProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="mx-auto max-w-7xl px-4 py-4 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-900 text-white shadow-sm">
              <TrendingUp className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-lg font-bold tracking-tight text-slate-900 sm:text-xl">
                  EXPIM · Управленческая аналитика
                </h1>
                <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-700 ring-1 ring-emerald-200">
                  FIFO · Ozon & WB
                </span>
              </div>
              <p className="text-xs text-slate-500 sm:text-sm">
                Прибыль, себестоимость партий, расходы площадок и капитал в остатках
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onOpenReceiptModal}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 shadow-xs transition hover:bg-slate-50"
            >
              <Plus className="h-4 w-4 text-slate-500" />
              Поступление
            </button>
            <button
              type="button"
              onClick={onOpenSaleModal}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-sm font-medium text-white shadow-xs transition hover:bg-slate-800"
            >
              <Plus className="h-4 w-4" />
              Продажа
            </button>
            <button
              type="button"
              onClick={onOpenSqlModal}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-100"
              title="Посмотреть SQL-запрос отчётности"
            >
              <Code2 className="h-4 w-4" />
              SQL
            </button>
            <button
              type="button"
              onClick={onReset}
              disabled={resetting}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-50 disabled:opacity-50"
              title="Сбросить к исходным тестовым данным"
            >
              <RotateCcw className={`h-4 w-4 ${resetting ? 'animate-spin' : ''}`} />
              Сброс
            </button>
          </div>
        </div>

        <div className="mt-4 flex flex-col gap-3 border-t border-slate-100 pt-3 md:flex-row md:items-center md:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-sm">
              <Calendar className="h-4 w-4 text-slate-400" />
              <span className="text-xs text-slate-500">Период:</span>
              <input
                type="date"
                value={from}
                onChange={(e) => onChangeFrom(e.target.value)}
                className="bg-transparent text-xs font-medium text-slate-800 focus:outline-none"
              />
              <span className="text-slate-400">—</span>
              <input
                type="date"
                value={to}
                onChange={(e) => onChangeTo(e.target.value)}
                className="bg-transparent text-xs font-medium text-slate-800 focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center gap-1">
              <button
                type="button"
                onClick={() => onApplyPreset(minDate, maxDate)}
                className={`rounded-md px-2.5 py-1 text-xs font-medium transition ${
                  from === minDate && to === maxDate
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                Весь период
              </button>
              <button
                type="button"
                onClick={() => onApplyPreset('2026-12-06', '2026-12-07')}
                className={`rounded-md px-2.5 py-1 text-xs font-medium transition ${
                  from === '2026-12-06' && to === '2026-12-07'
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
                title="Проверка FIFO-списания без потери истории"
              >
                06.12–07.12
              </button>
              <button
                type="button"
                onClick={() => onApplyPreset('2026-12-01', '2026-12-05')}
                className={`rounded-md px-2.5 py-1 text-xs font-medium transition ${
                  from === '2026-12-01' && to === '2026-12-05'
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                На 05.12
              </button>
            </div>
          </div>

          <div className="inline-flex rounded-lg border border-slate-200 bg-slate-100 p-0.5">
            {(['all', 'Ozon', 'WB'] as const).map((mp) => {
              const active = marketplace === mp;
              const label =
                mp === 'all' ? 'Все площадки' : mp === 'Ozon' ? 'Ozon' : 'Wildberries';
              return (
                <button
                  key={mp}
                  type="button"
                  onClick={() => onChangeMarketplace(mp)}
                  className={`rounded-md px-3 py-1 text-xs font-semibold transition ${
                    active
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </header>
  );
}
