import { useState } from 'react';
import { X } from 'lucide-react';
import type { Marketplace, ProductOption } from '../types';
import { formatRub } from '../utils/format';

interface AddSaleModalProps {
  open: boolean;
  products: ProductOption[];
  defaultDate: string;
  onClose: () => void;
  onSubmit: (payload: {
    marketplace: Marketplace;
    productId: number;
    saleDate: string;
    quantity: number;
    unitPrice: number;
    commission: number;
    logistics: number;
    advertising: number;
  }) => Promise<void>;
}

export function AddSaleModal({
  open,
  products,
  defaultDate,
  onClose,
  onSubmit,
}: AddSaleModalProps) {
  const [marketplace, setMarketplace] = useState<Marketplace>('Ozon');
  const [productId, setProductId] = useState<number>(products[0]?.id ?? 1);
  const [saleDate, setSaleDate] = useState(defaultDate || '2026-12-08');
  const [quantity, setQuantity] = useState('1');
  const [unitPrice, setUnitPrice] = useState('1500');
  const [commission, setCommission] = useState('150');
  const [logistics, setLogistics] = useState('60');
  const [advertising, setAdvertising] = useState('50');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const selectedProduct = products.find((p) => p.id === productId);
  const estRevenue = (Number(quantity) || 0) * (Number(unitPrice) || 0);
  const estExpenses =
    (Number(commission) || 0) +
    (Number(logistics) || 0) +
    (Number(advertising) || 0);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await onSubmit({
        marketplace,
        productId,
        saleDate,
        quantity: Number(quantity),
        unitPrice: Number(unitPrice),
        commission: Number(commission) || 0,
        logistics: Number(logistics) || 0,
        advertising: Number(advertising) || 0,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Ошибка добавления продажи');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[1px]">
      <div className="w-full max-w-md rounded-2xl bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <h3 className="text-base font-bold text-slate-900">Новая продажа</h3>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-5">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Площадка
              </label>
              <select
                value={marketplace}
                onChange={(e) => setMarketplace(e.target.value as Marketplace)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="Ozon">Ozon</option>
                <option value="WB">Wildberries</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Дата продажи
              </label>
              <input
                type="date"
                required
                value={saleDate}
                onChange={(e) => setSaleDate(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              Товар
            </label>
            <select
              value={productId}
              onChange={(e) => setProductId(Number(e.target.value))}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            >
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.sku}) — доступно {p.availableQty} шт.
                </option>
              ))}
            </select>
            {selectedProduct && (
              <p className="mt-1 text-[11px] text-slate-500">
                Текущий свободный остаток: {selectedProduct.availableQty} шт.
                Себестоимость спишется по FIFO автоматически.
              </p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Количество (шт.)
              </label>
              <input
                type="number"
                min={1}
                step={1}
                required
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Цена за ед. (₽)
              </label>
              <input
                type="number"
                min={0}
                step="0.01"
                required
                value={unitPrice}
                onChange={(e) => setUnitPrice(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div>
            <div className="mb-1.5 text-xs font-medium text-slate-700">
              Расходы маркетплейса по сделке (₽)
            </div>
            <div className="grid grid-cols-3 gap-2.5">
              <div>
                <label className="mb-1 block text-[11px] text-slate-500">
                  Комиссия
                </label>
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  value={commission}
                  onChange={(e) => setCommission(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] text-slate-500">
                  Логистика
                </label>
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  value={logistics}
                  onChange={(e) => setLogistics(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] text-slate-500">
                  Реклама
                </label>
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  value={advertising}
                  onChange={(e) => setAdvertising(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm"
                />
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between rounded-xl bg-slate-50 px-3.5 py-2.5 text-xs">
            <span className="text-slate-600">
              Выручка: <strong>{formatRub(estRevenue)}</strong>
            </span>
            <span className="text-slate-600">
              Расходы: <strong>{formatRub(estExpenses)}</strong>
            </span>
          </div>

          {error && (
            <div className="rounded-lg bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
              {error}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50"
            >
              Отмена
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50"
            >
              {submitting ? 'Проведение...' : 'Провести продажу'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
