export type AppView = 'customer' | 'staff' | 'admin';

export type PaymentMethod = 'UPI' | 'CASH';

export type PaymentStatus = 'UNPAID' | 'PAID';

export type OrderStatus = 'PENDING' | 'PROCESSING' | 'COMPLETED' | 'CANCELLED';

export type AnalyticsTimeframe = 'today' | 'week' | 'all';

export interface MenuItem {
  id: string;
  name: string;
  category: string;
  price: number;
  description: string;
  isVeg: boolean;
  isAvailable: boolean;
  imageUrl: string;
}

export interface CanteenTable {
  id: string;
  label: string;
  capacity: number;
  isActive: boolean;
}

export interface OrderItem {
  menuItemId: string;
  name: string;
  price: number;
  quantity: number;
  note: string;
}

export interface Order {
  id: string;
  tokenNumber: string;
  tableId: string;
  items: OrderItem[];
  subtotal: number;
  total: number;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  status: OrderStatus;
  customerName?: string;
  customerNote?: string;
  cancelReason?: string;
  createdAt: string;
  updatedAt: string;
}

export interface SiteSettings {
  canteenName: string;
  campusLocation: string;
  announcementBanner: string;
  isOpen: boolean;
  openHours: string;
  upiId: string;
  staffPin: string;
}

export interface CartItem {
  menuItemId: string;
  quantity: number;
  note: string;
}

export interface CanteenDatabase {
  version: number;
  categories: string[];
  menuItems: MenuItem[];
  tables: CanteenTable[];
  orders: Order[];
  settings: SiteSettings;
}

export interface HourlySalesBucket {
  hour: string;
  revenue: number;
  orders: number;
}

export interface PaymentSplitBucket {
  method: PaymentMethod;
  label: string;
  revenue: number;
  orders: number;
}

export interface TopSellingItem {
  menuItemId: string;
  name: string;
  quantity: number;
  revenue: number;
}

export interface AnalyticsSummary {
  totalRevenue: number;
  totalOrders: number;
  completedOrders: number;
  cancelledOrders: number;
  activeOrders: number;
  averageOrderValue: number;
  pendingPaymentsCount: number;
  pendingPaymentsAmount: number;
  hourlySales: HourlySalesBucket[];
  paymentSplit: PaymentSplitBucket[];
  topItems: TopSellingItem[];
}

export interface OrderFilterOptions {
  search?: string;
  status?: OrderStatus | 'ALL';
  tableId?: string;
  paymentMethod?: PaymentMethod | 'ALL';
  date?: string; // YYYY-MM-DD
}

export interface MenuFilterOptions {
  search?: string;
  category?: string;
  diet?: 'ALL' | 'VEG' | 'NON_VEG';
  availability?: 'ALL' | 'AVAILABLE' | 'SOLD_OUT';
}

export interface ValidationResult {
  valid: boolean;
  errors: Record<string, string>;
}

/**
 * Clean persistence adapter contract so LocalStorage can be swapped for
 * Firebase Firestore or Supabase without rewriting UI components.
 */
export interface CanteenStorageAdapter {
  load(): CanteenDatabase;
  save(data: CanteenDatabase): void;
  subscribe(listener: (data: CanteenDatabase) => void): () => void;
  reset(): CanteenDatabase;
}
