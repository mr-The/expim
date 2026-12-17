import { useCallback, useEffect, useState } from 'react';
import {
  createReceipt,
  createSale,
  deleteReceipt,
  deleteSale,
  fetchDashboard,
  resetDemoData,
} from './api';
import { AddReceiptModal } from './components/AddReceiptModal';
import { AddSaleModal } from './components/AddSaleModal';
import { ChartsSection } from './components/ChartsSection';
import { DetailDrawer } from './components/DetailDrawer';
import { HeaderBar } from './components/HeaderBar';
import { InventorySection } from './components/InventorySection';
import { KpiCards } from './components/KpiCards';
import { MarketplacesTable } from './components/MarketplacesTable';
import { OperationsTabs } from './components/OperationsTabs';
import { ProductsTable } from './components/ProductsTable';
import { SqlModal } from './components/SqlModal';
import type { DashboardData, DrawerSelection, Marketplace } from './types';

export default function App() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [from, setFrom] = useState<string>('');
  const [to, setTo] = useState<string>('');
  const [marketplace, setMarketplace] = useState<Marketplace | 'all'>('all');
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const [drawer, setDrawer] = useState<DrawerSelection>(null);
  const [receiptModalOpen, setReceiptModalOpen] = useState(false);
  const [saleModalOpen, setSaleModalOpen] = useState(false);
  const [sqlModalOpen, setSqlModalOpen] = useState(false);
  const [resetting, setResetting] = useState(false);

  const loadDashboard = useCallback(
    async (opts?: {
      from?: string;
      to?: string;
      marketplace?: Marketplace | 'all';
    }) => {
      try {
        setError(null);
        const result = await fetchDashboard({
          from: opts?.from ?? (from || undefined),
          to: opts?.to ?? (to || undefined),
          marketplace: opts?.marketplace ?? marketplace,
        });
        setData(result);
        setFrom(result.period.from);
        setTo(result.period.to);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Ошибка загрузки');
      } finally {
        setLoading(false);
      }
    },
    [from, to, marketplace]
  );

  useEffect(() => {
    void loadDashboard({});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleFilterChange(next: {
    from?: string;
    to?: string;
    marketplace?: Marketplace | 'all';
  }) {
    const nextFrom = next.from ?? from;
    const nextTo = next.to ?? to;
    const nextMp = next.marketplace ?? marketplace;
    setFrom(nextFrom);
    setTo(nextTo);
    setMarketplace(nextMp);
    await loadDashboard({ from: nextFrom, to: nextTo, marketplace: nextMp });
  }

  async function handleAddReceipt(
    payload: Parameters<typeof createReceipt>[0]
  ) {
    await createReceipt(payload);
    // Расширяем правую границу, если новая операция добавлена позже текущего maxDate
    const nextTo = payload.receiptDate > to ? payload.receiptDate : to;
    const nextFrom = payload.receiptDate < from ? payload.receiptDate : from;
    setFrom(nextFrom);
    setTo(nextTo);
    await loadDashboard({ from: nextFrom, to: nextTo, marketplace });
  }

  async function handleAddSale(payload: Parameters<typeof createSale>[0]) {
    await createSale(payload);
    const nextTo = payload.saleDate > to ? payload.saleDate : to;
    const nextFrom = payload.saleDate < from ? payload.saleDate : from;
    setFrom(nextFrom);
    setTo(nextTo);
    await loadDashboard({ from: nextFrom, to: nextTo, marketplace });
  }

  async function handleDeleteSale(id: number) {
    await deleteSale(id);
    if (drawer?.kind === 'sale' && drawer.saleId === id) {
      setDrawer(null);
    }
    await loadDashboard({ from, to, marketplace });
  }

  async function handleDeleteReceipt(id: number) {
    await deleteReceipt(id);
    await loadDashboard({ from, to, marketplace });
  }

  async function handleReset() {
    setResetting(true);
    try {
      await resetDemoData();
      setDrawer(null);
      setMarketplace('all');
      const fresh = await fetchDashboard({ marketplace: 'all' });
      setData(fresh);
      setFrom(fresh.period.minDate);
      setTo(fresh.period.maxDate);
    } finally {
      setResetting(false);
    }
  }

  if (loading && !data) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 text-sm text-slate-500">
        Загрузка управленческой аналитики...
      </div>
    );
  }

  if (error && !data) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-slate-50 p-4">
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
        <button
          type="button"
          onClick={() => void loadDashboard({})}
          className="rounded-lg bg-slate-900 px-4 py-2 text-sm text-white"
        >
          Повторить
        </button>
      </div>
    );
  }

  if (!data) return null;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <HeaderBar
        from={from}
        to={to}
        minDate={data.period.minDate}
        maxDate={data.period.maxDate}
        marketplace={marketplace}
        onChangeFrom={(v) => void handleFilterChange({ from: v })}
        onChangeTo={(v) => void handleFilterChange({ to: v })}
        onChangeMarketplace={(v) => void handleFilterChange({ marketplace: v })}
        onApplyPreset={(f, t) => void handleFilterChange({ from: f, to: t })}
        onOpenReceiptModal={() => setReceiptModalOpen(true)}
        onOpenSaleModal={() => setSaleModalOpen(true)}
        onOpenSqlModal={() => setSqlModalOpen(true)}
        onReset={() => void handleReset()}
        resetting={resetting}
      />

      <main className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6 lg:px-8">
        <KpiCards
          summary={data.summary}
          periodTo={data.period.to}
          onSelect={setDrawer}
        />

        <ChartsSection
          byProduct={data.byProduct}
          byMarketplace={data.byMarketplace}
          expenses={data.summary.expenses}
        />

        <ProductsTable products={data.byProduct} onSelect={setDrawer} />

        <MarketplacesTable marketplaces={data.byMarketplace} />

        <InventorySection
          products={data.byProduct}
          receipts={data.receipts}
          periodTo={data.period.to}
        />

        <OperationsTabs
          sales={data.sales}
          receipts={data.receipts}
          onSelect={setDrawer}
          onDeleteSale={handleDeleteSale}
          onDeleteReceipt={handleDeleteReceipt}
        />
      </main>

      <DetailDrawer
        selection={drawer}
        data={data}
        onClose={() => setDrawer(null)}
        onSelect={setDrawer}
      />

      {receiptModalOpen && (
        <AddReceiptModal
          open={receiptModalOpen}
          products={data.products}
          defaultDate={data.period.maxDate}
          onClose={() => setReceiptModalOpen(false)}
          onSubmit={handleAddReceipt}
        />
      )}

      {saleModalOpen && (
        <AddSaleModal
          open={saleModalOpen}
          products={data.products}
          defaultDate={data.period.maxDate}
          onClose={() => setSaleModalOpen(false)}
          onSubmit={handleAddSale}
        />
      )}

      <SqlModal
        open={sqlModalOpen}
        sql={data.sqlQuery}
        onClose={() => setSqlModalOpen(false)}
      />
    </div>
  );
}
