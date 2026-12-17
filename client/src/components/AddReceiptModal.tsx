import { useState } from 'react';
import { X } from 'lucide-react';
import type { ProductOption } from '../types';

interface AddReceiptModalProps {
  open: boolean;
  products: ProductOption[];
  defaultDate: string;
  onClose: () => void;
  onSubmit: (payload: {
    productId?: number;
    newProduct?: { name: string; sku: string; ozonId?: string; wbId?: string };
    receiptDate: string;
    quantity: number;
    unitCost: number;
    supplier?: string;
  }) => Promise<void>;
}

export function AddReceiptModal({
  open,
  products,
  defaultDate,
  onClose,
  onSubmit,
}: AddReceiptModalProps) {
  const [mode, setMode] = useState<'existing' | 'new'>('existing');
  const [productId, setProductId] = useState<number>(products[0]?.id ?? 1);
  const [newName, setNewName] = useState('');
  const [newSku, setNewSku] = useState('');
  const [ozonId, setOzonId] = useState('');
  const [wbId, setWbId] = useState('');
  const [receiptDate, setReceiptDate] = useState(defaultDate || '2026-12-08');
  const [quantity, setQuantity] = useState('2');
  const [unitCost, setUnitCost] = useState('900');
  const [supplier, setSupplier] = useState('Альфа Опт');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await onSubmit({
        ...(mode === 'existing'
          ? { productId }
          : {
              newProduct: {
                name: newName.trim(),
                sku: newSku.trim(),
                ozonId: ozonId.trim() || undefined,
                wbId: wbId.trim() || undefined,
              },
            }),
        receiptDate,
        quantity: Number(quantity),
        unitCost: Number(unitCost),
        supplier: supplier.trim() || undefined,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Ошибка сохранения');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[1px]">
      <div className="w-full max-w-md rounded-2xl bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <h3 className="text-base font-bold text-slate-900">
            Новое поступление товара
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-5">
          <div className="grid grid-cols-2 rounded-lg bg-slate-100 p-1 text-xs font-semibold">
            <button
              type="button"
              onClick={() => setMode('existing')}
              className={`rounded-md py-1.5 transition ${
                mode === 'existing'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600'
              }`}
            >
              Существующий товар
            </button>
            <button
              type="button"
              onClick={() => setMode('new')}
              className={`rounded-md py-1.5 transition ${
                mode === 'new'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600'
              }`}
            >
              Новый товар
            </button>
          </div>

          {mode === 'existing' ? (
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Товар
              </label>
              <select
                value={productId}
                onChange={(e) => setProductId(Number(e.target.value))}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
              >
                {products.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.sku}) — остаток {p.availableQty} шт.
                  </option>
                ))}
              </select>
            </div>
          ) : (
            <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3">
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Название *
                  </label>
                  <input
                    required
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    placeholder="Товар В"
                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Внутр. SKU *
                  </label>
                  <input
                    required
                    value={newSku}
                    onChange={(e) => setNewSku(e.target.value)}
                    placeholder="SKU-C"
                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Ozon ID (опц.)
                  </label>
                  <input
                    value={ozonId}
                    onChange={(e) => setOzonId(e.target.value)}
                    placeholder="OZ-100999"
                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    WB nmID (опц.)
                  </label>
                  <input
                    value={wbId}
                    onChange={(e) => setWbId(e.target.value)}
                    placeholder="WB-88499999"
                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm"
                  />
                </div>
              </div>
            </div>
          )}

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Дата
              </label>
              <input
                type="date"
                required
                value={receiptDate}
                onChange={(e) => setReceiptDate(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Кол-во (шт.)
              </label>
              <input
                type="number"
                min={1}
                step={1}
                required
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Закуп. (₽)
              </label>
              <input
                type="number"
                min={0}
                step="0.01"
                required
                value={unitCost}
                onChange={(e) => setUnitCost(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              Поставщик
            </label>
            <input
              value={supplier}
              onChange={(e) => setSupplier(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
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
              {submitting ? 'Сохранение...' : 'Добавить партию'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
