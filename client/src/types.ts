export type Marketplace = 'Ozon' | 'WB';

export interface MarketplaceMapping {
  marketplace: Marketplace;
  externalId: string;
  externalSku: string | null;
}

export interface ProductAnalytics {
  productId: number;
  sku: string;
  name: string;
  mappings: MarketplaceMapping[];
  ordersCount: number;
  unitsSold: number;
  revenue: number;
  cogs: number;
  grossProfit: number;
  commission: number;
  logistics: number;
  advertising: number;
  expenses: number;
  profit: number;
  marginPct: number;
  inventoryUnits: number;
  inventoryValue: number;
}

export interface MarketplaceAnalytics {
  marketplace: Marketplace;
  ordersCount: number;
  unitsSold: number;
  revenue: number;
  cogs: number;
  commission: number;
  logistics: number;
  advertising: number;
  otherExpense: number;
  expenses: number;
  profit: number;
  marginPct: number;
  shareOfRevenuePct: number;
}

export interface FifoAllocation {
  receiptId: number;
  receiptDate: string;
  supplier: string;
  quantity: number;
  unitCost: number;
  totalCost: number;
}

export interface SaleRecord {
  id: number;
  marketplace: Marketplace;
  productId: number;
  sku: string;
  productName: string;
  saleDate: string;
  quantity: number;
  unitPrice: number;
  revenue: number;
  cogs: number;
  grossProfit: number;
  expenses: {
    commission: number;
    logistics: number;
    advertising: number;
    other: number;
    total: number;
  };
  profit: number;
  marginPct: number;
  externalOrderId: string | null;
  allocations: FifoAllocation[];
}

export interface ReceiptUsage {
  saleId: number;
  saleDate: string;
  marketplace: Marketplace;
  quantity: number;
  totalCost: number;
}

export interface ReceiptRecord {
  id: number;
  productId: number;
  sku: string;
  productName: string;
  receiptDate: string;
  inPeriod: boolean;
  quantity: number;
  unitCost: number;
  totalCost: number;
  consumedQty: number;
  remainingQty: number;
  remainingValue: number;
  supplier: string;
  note: string | null;
  usedInSales: ReceiptUsage[];
}

export interface ProductOption {
  id: number;
  sku: string;
  name: string;
  availableQty: number;
  mappings: MarketplaceMapping[];
}

export interface DailyPoint {
  date: string;
  revenue: number;
  cogs: number;
  expenses: number;
  profit: number;
}

export interface DashboardData {
  period: {
    from: string;
    to: string;
    minDate: string;
    maxDate: string;
    marketplace: Marketplace | 'all';
  };
  summary: {
    revenue: number;
    cogs: number;
    grossProfit: number;
    expenses: {
      total: number;
      commission: number;
      logistics: number;
      advertising: number;
      other: number;
    };
    profit: number;
    marginPct: number;
    grossMarginPct: number;
    unitsSold: number;
    ordersCount: number;
    inventoryUnits: number;
    inventoryValue: number;
    purchasedTotal: number;
    cumulativeCogs: number;
  };
  byProduct: ProductAnalytics[];
  byMarketplace: MarketplaceAnalytics[];
  dailySeries: DailyPoint[];
  sales: SaleRecord[];
  receipts: ReceiptRecord[];
  products: ProductOption[];
  sqlQuery: string;
}

export type DrawerSelection =
  | { kind: 'sale'; saleId: number }
  | { kind: 'product'; productId: number }
  | { kind: 'profit' }
  | { kind: 'inventory' }
  | null;
