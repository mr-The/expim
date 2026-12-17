import { useState } from 'react';
import { Eye, PackagePlus, ShoppingBag, Trash2 } from 'lucide-react';
import type { DrawerSelection, ReceiptRecord, SaleRecord } from '../types';
import { formatPct, formatRub, formatShortDate } from '../utils/format';

interface OperationsTabsProps {
  sales: SaleRecord[];
  receipts: ReceiptRecord[];
  onSelect: (selection: DrawerSelection) => void;
  onDeleteSale: (id: number) => Promise<void>;
  onDeleteReceipt: (id: number) => Promise<void>;
}

export function OperationsTabs({
  sales,
  receipts,
  onSelect,
  onDeleteSale,
  onDeleteReceipt,
}: OperationsTabsProps) {
  const [tab, setTab] = useState<'sales' | 'receipts'>('sales');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  async function handleDeleteSale(e: React.MouseEvent, id: number) {
    e.stopPropagation();
    setErrorMsg(null);
    setBusyId(`sale-${id}`);
    try {
      await onDeleteSale(id);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Ошибка удаления');
    } finally {
      setBusyId(null);
    }
  }

  async function handleDeleteReceipt(e: React.MouseEvent, id: number) {
    e.stopPropagation();
    setErrorMsg(null);
    setBusyId(`receipt-${id}`);
    try {
      await onDeleteReceipt(id);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Ошибка удаления');
    } finally {
      setBusyId(null);
    }
  }

  return (
    <section className="rounded-2xl border border-slate-200 bg-white shadow-xs">
      <div className="flex flex-col gap-3 border-b border-slate-100 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setTab('sales');
              setErrorMsg(null);
            }}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-semibold transition ${
              tab === 'sales'
                ? 'bg-slate-900 text-white'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            <ShoppingBag className="h-4 w-4" />
            Продажи и списание FIFO ({sales.length})
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('receipts');
              setErrorMsg(null);
            }}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-semibold transition ${
              tab === 'receipts'
                ? 'bg-slate-900 text-white'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            <PackagePlus className="h-4 w-4" />
            Поступления (партии) ({receipts.length})
          </button>
        </div>

        <span className="text-xs text-slate-500">
          Клик по продаже открывает пошаговую детализацию FIFO и расходов
        </span>
      </div>

      {errorMsg && (
        <div className="mx-5 mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-medium text-rose-700">
          {errorMsg}
        </div>
      )}

      {tab === 'sales' ? (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50/70 text-xs font-semibold text-slate-500">
                <th className="px-5 py-3">Дата</th>
                <th className="px-4 py-3">Площадка</th>
                <th className="px-4 py-3">Товар</th>
                <th className="px-4 py-3 text-right">Кол-во × Цена</th>
                <th className="px-4 py-3 text-right">Выручка</th>
                <th className="px-4 py-3">Списание FIFO</th>
                <th className="px-4 py-3 text-right">Расходы МП</th>
                <th className="px-4 py-3 text-right">Прибыль</th>
                <th className="px-5 py-3 text-right">Действия</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {sales.length === 0 ? (
                <tr>
                  <td
                    colSpan={9}
                    className="px-5 py-8 text-center text-sm text-slate-400"
                  >
                    Нет продаж за выбранный период
                  </td>
                </tr>
              ) : (
                sales.map((s) => (
                  <tr
                    key={s.id}
                    onClick={() => onSelect({ kind: 'sale', saleId: s.id })}
                    className="cursor-pointer transition hover:bg-slate-50"
                  >
                    <td className="tabular-nums px-5 py-3.5 font-medium text-slate-700">
                      {formatShortDate(s.saleDate)}
                    </td>
                    <td className="px-4 py-3.5">
                      <span
                        className={`inline-flex rounded-md px-2 py-0.5 text-xs font-bold ${
                          s.marketplace === 'Ozon'
                            ? 'bg-blue-100 text-blue-700'
                            : 'bg-fuchsia-100 text-fuchsia-700'
                        }`}
                      >
                        {s.marketplace}
                      </span>
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="font-medium text-slate-900">
                        {s.productName}
                      </div>
                      {s.externalOrderId && (
                        <div className="font-mono text-[11px] text-slate-400">
                          {s.externalOrderId}
                        </div>
                      )}
                    </td>
                    <td className="tabular-nums px-4 py-3.5 text-right text-slate-600">
                      {s.quantity} × {formatRub(s.unitPrice)}
                    </td>
                    <td className="tabular-nums px-4 py-3.5 text-right font-medium text-slate-900">
                      {formatRub(s.revenue)}
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="tabular-nums font-medium text-indigo-700">
                        {formatRub(s.cogs)}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {s.allocations
                          .map(
                            (a) =>
                              `${a.quantity}×${a.unitCost} (${formatShortDate(a.receiptDate)})`
                          )
                          .join(' + ')}
                      </div>
                    </td>
                    <td className="tabular-nums px-4 py-3.5 text-right text-amber-700">
                      {formatRub(s.expenses.total)}
                    </td>
                    <td className="tabular-nums px-4 py-3.5 text-right">
                      <div
                        className={`font-bold ${
                          s.profit >= 0 ? 'text-emerald-700' : 'text-rose-600'
                        }`}
                      >
                        {formatRub(s.profit)}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {formatPct(s.marginPct)}
                      </div>
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onSelect({ kind: 'sale', saleId: s.id });
                          }}
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                          title="Детализация расчёта"
                        >
                          <Eye className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          disabled={busyId === `sale-${s.id}`}
                          onClick={(e) => handleDeleteSale(e, s.id)}
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-40"
                          title="Удалить продажу"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50/70 text-xs font-semibold text-slate-500">
                <th className="px-5 py-3">Дата</th>
                <th className="px-4 py-3">Товар</th>
                <th className="px-4 py-3">Поставщик</th>
                <th className="px-4 py-3 text-right">Поступило</th>
                <th className="px-4 py-3 text-right">Цена за ед.</th>
                <th className="px-4 py-3 text-right">Сумма партии</th>
                <th className="px-4 py-3 text-right">Списано</th>
                <th className="px-4 py-3 text-right">Остаток</th>
                <th className="px-5 py-3 text-right">Действия</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {receipts.length === 0 ? (
                <tr>
                  <td
                    colSpan={9}
                    className="px-5 py-8 text-center text-sm text-slate-400"
                  >
                    Нет поступлений до конца периода
                  </td>
                </tr>
              ) : (
                receipts.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50/70">
                    <td className="tabular-nums px-5 py-3.5 font-medium text-slate-700">
                      {formatShortDate(r.receiptDate)}
                      {!r.inPeriod && (
                        <span className="ml-1.5 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-500">
                          до периода
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="font-medium text-slate-900">
                        {r.productName}
                      </div>
                      <div className="font-mono text-[11px] text-slate-400">
                        {r.sku}
                      </div>
                    </td>
                    <td className="px-4 py-3.5 text-slate-600">{r.supplier}</td>
                    <td className="tabular-nums px-4 py-3.5 text-right text-slate-700">
                      {r.quantity} шт.
                    </td>
                    <td className="tabular-nums px-4 py-3.5 text-right text-slate-700">
                      {formatRub(r.unitCost)}
                    </td>
                    <td className="tabular-nums px-4 py-3.5 text-right font-medium text-slate-900">
                      {formatRub(r.totalCost)}
                    </td>
                    <td className="tabular-nums px-4 py-3.5 text-right text-indigo-700">
                      {r.consumedQty} шт.
                    </td>
                    <td className="tabular-nums px-4 py-3.5 text-right font-semibold text-sky-700">
                      {r.remainingQty} шт. ({formatRub(r.remainingValue)})
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <button
                        type="button"
                        disabled={busyId === `receipt-${r.id}`}
                        onClick={(e) => handleDeleteReceipt(e, r.id)}
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-40"
                        title="Удалить поступление"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
