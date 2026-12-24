import type {
  AnalyticsSummary,
  AnalyticsTimeframe,
  AppView,
  CanteenTable,
  CartItem,
  HourlySalesBucket,
  MenuFilterOptions,
  MenuItem,
  Order,
  OrderFilterOptions,
  OrderItem,
  ValidationResult,
} from '../types';
import { COUNTER_PICKUP_ID } from '../data/seedData';

export function formatINR(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return `₹${safe.toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;
}

export function generateTokenNumber(existingOrders: Order[]): string {
  let maxNumber = 1000;
  for (const order of existingOrders) {
    const match = order.tokenNumber.match(/(\d+)$/);
    if (match) {
      const parsed = Number.parseInt(match[1], 10);
      if (parsed > maxNumber) {
        maxNumber = parsed;
      }
    }
  }
  return `OU-${maxNumber + 1}`;
}

export function generatePublicOrderToken(): string {
  const digits = 1000 + Math.floor(Math.random() * 9000);
  return `OU-${digits}`;
}

export function buildOrderItemsFromCart(
  cartItems: CartItem[],
  menuItems: MenuItem[],
): OrderItem[] {
  const byId = new Map(menuItems.map((item) => [item.id, item]));
  const result: OrderItem[] = [];
  for (const entry of cartItems) {
    if (entry.quantity <= 0) continue;
    const menuItem = byId.get(entry.menuItemId);
    if (!menuItem) continue;
    result.push({
      menuItemId: menuItem.id,
      name: menuItem.name,
      price: menuItem.price,
      quantity: entry.quantity,
      note: entry.note.trim(),
    });
  }
  return result;
}

export function calculateOrderTotals(items: Pick<OrderItem, 'price' | 'quantity'>[]): {
  subtotal: number;
  total: number;
  itemCount: number;
} {
  let subtotal = 0;
  let itemCount = 0;
  for (const item of items) {
    const qty = Math.max(0, Math.floor(item.quantity));
    const price = Math.max(0, item.price);
    subtotal += price * qty;
    itemCount += qty;
  }
  return { subtotal, total: subtotal, itemCount };
}

export function isSameDay(isoDate: string, reference: Date): boolean {
  const d = new Date(isoDate);
  if (Number.isNaN(d.getTime())) return false;
  return (
    d.getFullYear() === reference.getFullYear() &&
    d.getMonth() === reference.getMonth() &&
    d.getDate() === reference.getDate()
  );
}

export function isWithinDays(isoDate: string, reference: Date, days: number): boolean {
  const d = new Date(isoDate);
  if (Number.isNaN(d.getTime())) return false;
  const diffMs = reference.getTime() - d.getTime();
  const maxMs = days * 24 * 60 * 60 * 1000;
  return diffMs >= -60_000 && diffMs <= maxMs;
}

export function formatHourLabel(hour: number): string {
  const normalized = ((hour % 24) + 24) % 24;
  if (normalized === 0) return '12 AM';
  if (normalized < 12) return `${normalized} AM`;
  if (normalized === 12) return '12 PM';
  return `${normalized - 12} PM`;
}

export function calculateAnalytics(
  orders: Order[],
  timeframe: AnalyticsTimeframe,
  now: Date = new Date(),
): AnalyticsSummary {
  const filtered = orders.filter((order) => {
    if (timeframe === 'today') return isSameDay(order.createdAt, now);
    if (timeframe === 'week') return isWithinDays(order.createdAt, now, 7);
    return true;
  });

  const nonCancelled = filtered.filter((order) => order.status !== 'CANCELLED');
  const completedOrders = filtered.filter((order) => order.status === 'COMPLETED').length;
  const cancelledOrders = filtered.filter((order) => order.status === 'CANCELLED').length;
  const activeOrders = filtered.filter(
    (order) => order.status === 'PENDING' || order.status === 'PROCESSING',
  ).length;

  let totalRevenue = 0;
  let pendingPaymentsCount = 0;
  let pendingPaymentsAmount = 0;
  let upiRevenue = 0;
  let upiOrders = 0;
  let cashRevenue = 0;
  let cashOrders = 0;

  const hourlyMap = new Map<number, { revenue: number; orders: number }>();
  const itemMap = new Map<string, { menuItemId: string; name: string; quantity: number; revenue: number }>();

  for (const order of nonCancelled) {
    totalRevenue += order.total;
    if (order.paymentStatus === 'UNPAID') {
      pendingPaymentsCount += 1;
      pendingPaymentsAmount += order.total;
    }

    if (order.paymentMethod === 'UPI') {
      upiRevenue += order.total;
      upiOrders += 1;
    } else {
      cashRevenue += order.total;
      cashOrders += 1;
    }

    const created = new Date(order.createdAt);
    if (!Number.isNaN(created.getTime())) {
      const hour = created.getHours();
      const bucket = hourlyMap.get(hour) ?? { revenue: 0, orders: 0 };
      bucket.revenue += order.total;
      bucket.orders += 1;
      hourlyMap.set(hour, bucket);
    }

    for (const item of order.items) {
      const current = itemMap.get(item.menuItemId) ?? {
        menuItemId: item.menuItemId,
        name: item.name,
        quantity: 0,
        revenue: 0,
      };
      current.quantity += item.quantity;
      current.revenue += item.price * item.quantity;
      itemMap.set(item.menuItemId, current);
    }
  }

  const sortedHours = Array.from(hourlyMap.keys()).sort((a, b) => a - b);
  const hourlySales: HourlySalesBucket[] = sortedHours.map((hour) => {
    const bucket = hourlyMap.get(hour)!;
    return {
      hour: formatHourLabel(hour),
      revenue: bucket.revenue,
      orders: bucket.orders,
    };
  });

  const topItems = Array.from(itemMap.values()).sort((a, b) => {
    if (b.quantity !== a.quantity) return b.quantity - a.quantity;
    return b.revenue - a.revenue;
  });

  return {
    totalRevenue,
    totalOrders: nonCancelled.length,
    completedOrders,
    cancelledOrders,
    activeOrders,
    averageOrderValue: nonCancelled.length > 0 ? Math.round(totalRevenue / nonCancelled.length) : 0,
    pendingPaymentsCount,
    pendingPaymentsAmount,
    hourlySales,
    paymentSplit: [
      { method: 'UPI', label: 'UPI', revenue: upiRevenue, orders: upiOrders },
      { method: 'CASH', label: 'Cash', revenue: cashRevenue, orders: cashOrders },
    ],
    topItems,
  };
}

export function validateMenuItem(input: {
  name: string;
  category: string;
  price: number;
  description?: string;
}): ValidationResult {
  const errors: Record<string, string> = {};
  if (!input.name.trim()) {
    errors.name = 'Item name is required.';
  }
  if (!input.category.trim()) {
    errors.category = 'Please choose a category.';
  }
  if (!Number.isFinite(input.price) || input.price <= 0) {
    errors.price = 'Price must be greater than ₹0.';
  } else if (input.price > 5000) {
    errors.price = 'Price seems too high (max ₹5,000).';
  }
  return { valid: Object.keys(errors).length === 0, errors };
}

export function validateTableInput(
  id: string,
  label: string,
  capacity: number,
  existingTables: CanteenTable[],
  isEditing = false,
): ValidationResult {
  const errors: Record<string, string> = {};
  const normalizedId = id.trim().toUpperCase();
  if (!normalizedId) {
    errors.id = 'Table ID is required (e.g., T-11).';
  } else if (!/^[A-Z0-9-]+$/.test(normalizedId)) {
    errors.id = 'Use letters, numbers, and hyphens only.';
  } else if (!isEditing && existingTables.some((t) => t.id.toUpperCase() === normalizedId)) {
    errors.id = `Table ${normalizedId} already exists.`;
  }
  if (!label.trim()) {
    errors.label = 'Table label is required.';
  }
  if (!Number.isFinite(capacity) || capacity < 1 || capacity > 30) {
    errors.capacity = 'Capacity must be between 1 and 30.';
  }
  return { valid: Object.keys(errors).length === 0, errors };
}

export function validateOrderCheckout(params: {
  cartItems: CartItem[];
  tableId: string;
  isOpen: boolean;
  menuItems: MenuItem[];
  tables?: CanteenTable[];
}): ValidationResult {
  const errors: Record<string, string> = {};
  if (!params.isOpen) {
    errors.canteen = 'The canteen is currently closed and not accepting new orders.';
  }
  const normalizedTableId = params.tableId.trim().toUpperCase();
  if (!normalizedTableId) {
    errors.tableId = 'Please select your table or Counter Pickup.';
  } else if (params.tables && normalizedTableId !== COUNTER_PICKUP_ID) {
    const matched = params.tables.find((t) => t.id.toUpperCase() === normalizedTableId);
    if (!matched) {
      errors.tableId = `Table ${normalizedTableId} is not available. Please choose an active table.`;
    } else if (!matched.isActive) {
      errors.tableId = `Table ${normalizedTableId} is currently inactive. Please choose another table.`;
    }
  }
  const activeCart = params.cartItems.filter((item) => item.quantity > 0);
  if (activeCart.length === 0) {
    errors.cart = 'Your cart is empty. Add at least one item to order.';
  } else {
    const byId = new Map(params.menuItems.map((item) => [item.id, item]));
    const soldOutNames: string[] = [];
    for (const entry of activeCart) {
      const found = byId.get(entry.menuItemId);
      if (!found || !found.isAvailable) {
        soldOutNames.push(found ? found.name : 'An item');
      }
    }
    if (soldOutNames.length > 0) {
      errors.cart = `Sold out items in cart: ${soldOutNames.join(', ')}. Please remove them first.`;
    }
  }
  return { valid: Object.keys(errors).length === 0, errors };
}

export function filterMenuItems(items: MenuItem[], filters: MenuFilterOptions): MenuItem[] {
  const query = (filters.search ?? '').trim().toLowerCase();
  return items.filter((item) => {
    if (filters.category && filters.category !== 'ALL' && item.category !== filters.category) {
      return false;
    }
    if (filters.diet === 'VEG' && !item.isVeg) return false;
    if (filters.diet === 'NON_VEG' && item.isVeg) return false;
    if (filters.availability === 'AVAILABLE' && !item.isAvailable) return false;
    if (filters.availability === 'SOLD_OUT' && item.isAvailable) return false;
    if (query) {
      const haystack = `${item.name} ${item.description} ${item.category}`.toLowerCase();
      if (!haystack.includes(query)) return false;
    }
    return true;
  });
}

export function filterOrders(orders: Order[], filters: OrderFilterOptions): Order[] {
  const query = (filters.search ?? '').trim().toLowerCase();
  return orders.filter((order) => {
    if (filters.status && filters.status !== 'ALL' && order.status !== filters.status) {
      return false;
    }
    if (filters.tableId && filters.tableId !== 'ALL' && order.tableId !== filters.tableId) {
      return false;
    }
    if (
      filters.paymentMethod &&
      filters.paymentMethod !== 'ALL' &&
      order.paymentMethod !== filters.paymentMethod
    ) {
      return false;
    }
    if (filters.date) {
      const d = new Date(order.createdAt);
      if (Number.isNaN(d.getTime())) return false;
      const yyyy = d.getFullYear();
      const mm = String(d.getMonth() + 1).padStart(2, '0');
      const dd = String(d.getDate()).padStart(2, '0');
      if (`${yyyy}-${mm}-${dd}` !== filters.date) return false;
    }
    if (query) {
      const itemsText = order.items.map((item) => `${item.name} ${item.note}`).join(' ');
      const haystack = `${order.tokenNumber} ${order.tableId} ${order.customerName ?? ''} ${order.customerNote ?? ''} ${itemsText}`.toLowerCase();
      if (!haystack.includes(query)) return false;
    }
    return true;
  });
}

export function sanitizeCsvCell(value: string | number): string {
  const str = String(value ?? '');
  const trimmedStart = str.replace(/^\s+/, '');
  const formulaSafe = /^[=+\-@\t\r]/.test(trimmedStart) ? `'${str}` : str;
  const escaped = formulaSafe.replace(/"/g, '""');
  return `"${escaped}"`;
}

export function formatOrdersCsv(orders: Order[]): string {
  const headers = [
    'Token',
    'Date & Time',
    'Table',
    'Customer',
    'Items',
    'Total (INR)',
    'Payment Method',
    'Payment Status',
    'Order Status',
    'Notes',
  ];
  const rows = orders.map((order) => {
    const itemsSummary = order.items
      .map((item) => `${item.quantity}x ${item.name}${item.note ? ` (${item.note})` : ''}`)
      .join('; ');
    return [
      order.tokenNumber,
      new Date(order.createdAt).toLocaleString('en-IN'),
      order.tableId === COUNTER_PICKUP_ID ? 'Counter Pickup' : order.tableId,
      order.customerName ?? '',
      itemsSummary,
      order.total,
      order.paymentMethod,
      order.paymentStatus,
      order.status,
      order.cancelReason ? `Cancel: ${order.cancelReason}` : order.customerNote ?? '',
    ]
      .map(sanitizeCsvCell)
      .join(',');
  });
  return [headers.map(sanitizeCsvCell).join(','), ...rows].join('\n');
}

export function parseRouteState(
  pathname: string,
  search: string,
  tables: CanteenTable[],
): { view: AppView; tableId: string } {
  const params = new URLSearchParams(search);
  const viewParam = (params.get('view') ?? '').toLowerCase();
  const cleanPath = pathname.replace(/\/+$/, '').toLowerCase();

  let view: AppView = 'customer';
  if (cleanPath.endsWith('/staff') || viewParam === 'staff') {
    view = 'staff';
  } else if (cleanPath.endsWith('/admin') || viewParam === 'admin') {
    view = 'admin';
  }

  const rawTable = (params.get('table') ?? '').trim().toUpperCase();
  if (!rawTable) {
    return { view, tableId: '' };
  }
  if (rawTable === COUNTER_PICKUP_ID || rawTable === 'PICKUP') {
    return { view, tableId: COUNTER_PICKUP_ID };
  }
  const matched = tables.find((t) => t.id.toUpperCase() === rawTable && t.isActive);
  return { view, tableId: matched ? matched.id : rawTable };
}

export function buildTableQrUrl(origin: string, tableId: string): string {
  const safeOrigin = origin.replace(/\/+$/, '');
  return `${safeOrigin}/?table=${encodeURIComponent(tableId)}`;
}

export function formatElapsedTime(createdAt: string, nowMs: number = Date.now()): string {
  const createdMs = new Date(createdAt).getTime();
  if (Number.isNaN(createdMs)) return '0m 00s';
  const totalSeconds = Math.max(0, Math.floor((nowMs - createdMs) / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  if (hours > 0) {
    return `${hours}h ${String(minutes).padStart(2, '0')}m`;
  }
  return `${minutes}m ${String(seconds).padStart(2, '0')}s`;
}

export function getTableDisplayLabel(tableId: string, tables: CanteenTable[]): string {
  if (!tableId) return 'Select table';
  if (tableId === COUNTER_PICKUP_ID) return 'Counter Pickup';
  const found = tables.find((t) => t.id.toUpperCase() === tableId.toUpperCase());
  return found ? found.label : `Table ${tableId}`;
}

export function getTableShortBadge(tableId: string): string {
  if (tableId === COUNTER_PICKUP_ID) return 'Counter';
  const match = tableId.match(/^T-(\d+)$/i);
  if (match) return `Table ${match[1].padStart(2, '0')}`;
  return tableId;
}
