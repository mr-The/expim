import type { DashboardData, Marketplace } from './types';

export async function fetchDashboard(params: {
  from?: string;
  to?: string;
  marketplace?: Marketplace | 'all';
}): Promise<DashboardData> {
  const sp = new URLSearchParams();
  if (params.from) sp.set('from', params.from);
  if (params.to) sp.set('to', params.to);
  if (params.marketplace && params.marketplace !== 'all') {
    sp.set('marketplace', params.marketplace);
  }
  const qs = sp.toString();
  const res = await fetch(`/api/dashboard${qs ? `?${qs}` : ''}`);
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error ?? 'Не удалось загрузить аналитику');
  }
  return res.json();
}

export async function createReceipt(payload: {
  productId?: number;
  newProduct?: { name: string; sku: string; ozonId?: string; wbId?: string };
  receiptDate: string;
  quantity: number;
  unitCost: number;
  supplier?: string;
  note?: string;
}): Promise<{ id: number }> {
  const res = await fetch('/api/receipts', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error ?? 'Ошибка добавления поступления');
  }
  return data;
}

export async function deleteReceipt(id: number): Promise<void> {
  const res = await fetch(`/api/receipts/${id}`, { method: 'DELETE' });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error ?? 'Ошибка удаления поступления');
  }
}

export async function createSale(payload: {
  marketplace: Marketplace;
  productId: number;
  saleDate: string;
  quantity: number;
  unitPrice: number;
  commission: number;
  logistics: number;
  advertising: number;
}): Promise<{ id: number }> {
  const res = await fetch('/api/sales', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error ?? 'Ошибка добавления продажи');
  }
  return data;
}

export async function deleteSale(id: number): Promise<void> {
  const res = await fetch(`/api/sales/${id}`, { method: 'DELETE' });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error ?? 'Ошибка удаления продажи');
  }
}

export async function resetDemoData(): Promise<void> {
  const res = await fetch('/api/reset', { method: 'POST' });
  if (!res.ok) {
    throw new Error('Ошибка сброса данных');
  }
}
