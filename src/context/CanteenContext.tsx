import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type {
  AppView,
  CanteenDatabase,
  CanteenTable,
  CartItem,
  MenuItem,
  Order,
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
  SiteSettings,
} from '../types';
import { defaultStorageAdapter } from '../services/storageService';
import {
  buildOrderItemsFromCart,
  calculateOrderTotals,
  generateTokenNumber,
  parseRouteState,
} from '../utils/canteenLogic';

const ACTIVE_ORDER_KEY = 'ou_canteen_active_order_id';
const CART_KEY = 'ou_canteen_cart_v1';

export interface ToastMessage {
  id: string;
  message: string;
  tone: 'success' | 'info' | 'warning' | 'error';
}

interface PlaceOrderInput {
  tableId: string;
  paymentMethod: PaymentMethod;
  customerName?: string;
  customerNote?: string;
}

interface CanteenContextValue {
  db: CanteenDatabase;
  view: AppView;
  setView: (view: AppView, tableIdOverride?: string) => void;
  selectedTableId: string;
  setSelectedTableId: (tableId: string) => void;
  cart: CartItem[];
  addToCart: (menuItemId: string) => void;
  updateCartQuantity: (menuItemId: string, delta: number) => void;
  updateCartNote: (menuItemId: string, note: string) => void;
  removeFromCart: (menuItemId: string) => void;
  clearCart: () => void;
  activeOrderId: string | null;
  setActiveOrderId: (id: string | null) => void;
  activeOrder: Order | null;
  placeOrder: (input: PlaceOrderInput) => Order | null;
  updateOrderStatus: (orderId: string, status: OrderStatus, cancelReason?: string) => void;
  updatePaymentStatus: (orderId: string, paymentStatus: PaymentStatus) => void;
  toggleMenuItemAvailability: (menuItemId: string) => void;
  addMenuItem: (item: Omit<MenuItem, 'id'>) => MenuItem;
  updateMenuItem: (item: MenuItem) => void;
  deleteMenuItem: (menuItemId: string) => void;
  addCategory: (name: string) => boolean;
  renameCategory: (oldName: string, newName: string) => boolean;
  deleteCategory: (name: string) => void;
  addTable: (table: CanteenTable) => void;
  updateTable: (table: CanteenTable) => void;
  deleteTable: (tableId: string) => void;
  updateSettings: (partial: Partial<SiteSettings>) => void;
  resetDemoData: () => void;
  soundEnabled: boolean;
  setSoundEnabled: (enabled: boolean) => void;
  pendingAlertPulse: boolean;
  clearPendingAlertPulse: () => void;
  toasts: ToastMessage[];
  dismissToast: (id: string) => void;
  pushToast: (message: string, tone?: ToastMessage['tone']) => void;
}

const CanteenContext = createContext<CanteenContextValue | null>(null);

function playKitchenChime(): void {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    const notes = [587.33, 880]; // D5 -> A5 gentle service bell
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.14);
      gain.gain.setValueAtTime(0.001, now + idx * 0.14);
      gain.gain.exponentialRampToValueAtTime(0.11, now + idx * 0.14 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.14 + 0.35);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.14);
      osc.stop(now + idx * 0.14 + 0.38);
    });
  } catch {
    // Browser autoplay policies may block audio until user interaction
  }
}

export function CanteenProvider({ children }: { children: React.ReactNode }) {
  const [db, setDb] = useState<CanteenDatabase>(() => defaultStorageAdapter.load());
  const initialRoute = useMemo(
    () => parseRouteState(window.location.pathname, window.location.search, db.tables),
    // Run only once on mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  const [view, setViewState] = useState<AppView>(initialRoute.view);
  const [selectedTableId, setSelectedTableIdState] = useState<string>(initialRoute.tableId);

  const [cart, setCart] = useState<CartItem[]>(() => {
    try {
      const raw = window.sessionStorage.getItem(CART_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // Ignore storage failures
    }
    return [];
  });

  const [activeOrderId, setActiveOrderIdState] = useState<string | null>(() => {
    try {
      return window.sessionStorage.getItem(ACTIVE_ORDER_KEY);
    } catch {
      return null;
    }
  });

  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);
  const [pendingAlertPulse, setPendingAlertPulse] = useState<boolean>(false);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const prevPendingCountRef = useRef<number>(
    db.orders.filter((o) => o.status === 'PENDING').length,
  );

  const pushToast = useCallback((message: string, tone: ToastMessage['tone'] = 'info') => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-2), { id, message, tone }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 3600);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const persist = useCallback((updater: (prev: CanteenDatabase) => CanteenDatabase) => {
    setDb((prev) => {
      const next = updater(prev);
      defaultStorageAdapter.save(next);
      return next;
    });
  }, []);

  // Sync across tabs in real time via window storage event
  useEffect(() => {
    return defaultStorageAdapter.subscribe((externalDb) => {
      const nextPending = externalDb.orders.filter((o) => o.status === 'PENDING').length;
      if (nextPending > prevPendingCountRef.current) {
        setPendingAlertPulse(true);
        if (soundEnabled) playKitchenChime();
      }
      prevPendingCountRef.current = nextPending;
      setDb(externalDb);
    });
  }, [soundEnabled]);

  // Keep ref in sync for same-tab orders
  useEffect(() => {
    prevPendingCountRef.current = db.orders.filter((o) => o.status === 'PENDING').length;
  }, [db.orders]);

  // Persist cart & active order ID in sessionStorage
  useEffect(() => {
    try {
      window.sessionStorage.setItem(CART_KEY, JSON.stringify(cart));
    } catch {
      // Ignore
    }
  }, [cart]);

  const setActiveOrderId = useCallback((id: string | null) => {
    setActiveOrderIdState(id);
    try {
      if (id) {
        window.sessionStorage.setItem(ACTIVE_ORDER_KEY, id);
      } else {
        window.sessionStorage.removeItem(ACTIVE_ORDER_KEY);
      }
    } catch {
      // Ignore
    }
  }, []);

  // Sync browser URL without breaking static preview refreshes
  const setView = useCallback(
    (nextView: AppView, tableIdOverride?: string) => {
      setViewState(nextView);
      const effectiveTable = tableIdOverride !== undefined ? tableIdOverride : selectedTableId;
      if (tableIdOverride !== undefined) {
        setSelectedTableIdState(tableIdOverride);
      }
      const params = new URLSearchParams();
      if (nextView === 'staff') {
        params.set('view', 'staff');
      } else if (nextView === 'admin') {
        params.set('view', 'admin');
      } else if (effectiveTable) {
        params.set('table', effectiveTable);
      }
      const query = params.toString();
      const basePath = window.location.pathname || '/';
      const targetUrl = query ? `${basePath}?${query}` : basePath;
      try {
        window.history.pushState({ view: nextView, tableId: effectiveTable }, '', targetUrl);
      } catch {
        // Ignore restricted history environments
      }
    },
    [selectedTableId],
  );

  const setSelectedTableId = useCallback((tableId: string) => {
    setSelectedTableIdState(tableId);
    const params = new URLSearchParams(window.location.search);
    if (tableId) {
      params.set('table', tableId);
    } else {
      params.delete('table');
    }
    params.delete('view');
    const query = params.toString();
    const basePath = window.location.pathname || '/';
    try {
      window.history.replaceState({}, '', query ? `${basePath}?${query}` : basePath);
    } catch {
      // Ignore
    }
  }, []);

  useEffect(() => {
    const onPopState = () => {
      const parsed = parseRouteState(window.location.pathname, window.location.search, db.tables);
      setViewState(parsed.view);
      if (parsed.tableId) {
        setSelectedTableIdState(parsed.tableId);
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [db.tables]);

  const addToCart = useCallback(
    (menuItemId: string) => {
      const menuItem = db.menuItems.find((item) => item.id === menuItemId);
      if (!menuItem || !menuItem.isAvailable) {
        pushToast('This item is currently sold out.', 'warning');
        return;
      }
      setCart((prev) => {
        const existing = prev.find((item) => item.menuItemId === menuItemId);
        if (existing) {
          return prev.map((item) =>
            item.menuItemId === menuItemId
              ? { ...item, quantity: item.quantity + 1 }
              : item,
          );
        }
        return [...prev, { menuItemId, quantity: 1, note: '' }];
      });
    },
    [db.menuItems, pushToast],
  );

  const updateCartQuantity = useCallback((menuItemId: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((item) =>
          item.menuItemId === menuItemId
            ? { ...item, quantity: item.quantity + delta }
            : item,
        )
        .filter((item) => item.quantity > 0),
    );
  }, []);

  const updateCartNote = useCallback((menuItemId: string, note: string) => {
    setCart((prev) =>
      prev.map((item) => (item.menuItemId === menuItemId ? { ...item, note } : item)),
    );
  }, []);

  const removeFromCart = useCallback((menuItemId: string) => {
    setCart((prev) => prev.filter((item) => item.menuItemId !== menuItemId));
  }, []);

  const clearCart = useCallback(() => {
    setCart([]);
  }, []);

  const placeOrder = useCallback(
    (input: PlaceOrderInput): Order | null => {
      const orderItems = buildOrderItemsFromCart(cart, db.menuItems);
      if (orderItems.length === 0) return null;
      const totals = calculateOrderTotals(orderItems);
      const nowIso = new Date().toISOString();
      const tokenNumber = generateTokenNumber(db.orders);
      const newOrder: Order = {
        id: `ord-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        tokenNumber,
        tableId: input.tableId,
        items: orderItems,
        subtotal: totals.subtotal,
        total: totals.total,
        paymentMethod: input.paymentMethod,
        paymentStatus: 'UNPAID',
        status: 'PENDING',
        customerName: input.customerName?.trim() || undefined,
        customerNote: input.customerNote?.trim() || undefined,
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      persist((prev) => ({
        ...prev,
        orders: [newOrder, ...prev.orders],
      }));
      setCart([]);
      setActiveOrderId(newOrder.id);
      setPendingAlertPulse(true);
      if (soundEnabled) playKitchenChime();
      pushToast(`Order ${tokenNumber} placed for ${input.tableId === 'COUNTER' ? 'Counter Pickup' : input.tableId}.`, 'success');
      return newOrder;
    },
    [cart, db.menuItems, db.orders, persist, pushToast, setActiveOrderId, soundEnabled],
  );

  const updateOrderStatus = useCallback(
    (orderId: string, status: OrderStatus, cancelReason?: string) => {
      const nowIso = new Date().toISOString();
      persist((prev) => ({
        ...prev,
        orders: prev.orders.map((order) =>
          order.id === orderId
            ? {
                ...order,
                status,
                cancelReason: status === 'CANCELLED' ? cancelReason?.trim() || undefined : order.cancelReason,
                updatedAt: nowIso,
              }
            : order,
        ),
      }));
      if (status !== 'PENDING') {
        setPendingAlertPulse(false);
      }
      pushToast(`Order updated to ${status.toLowerCase()}.`, 'info');
    },
    [persist, pushToast],
  );

  const updatePaymentStatus = useCallback(
    (orderId: string, paymentStatus: PaymentStatus) => {
      const nowIso = new Date().toISOString();
      persist((prev) => ({
        ...prev,
        orders: prev.orders.map((order) =>
          order.id === orderId ? { ...order, paymentStatus, updatedAt: nowIso } : order,
        ),
      }));
      pushToast(`Payment marked as ${paymentStatus === 'PAID' ? 'Paid' : 'Unpaid'}.`, 'success');
    },
    [persist, pushToast],
  );

  const toggleMenuItemAvailability = useCallback(
    (menuItemId: string) => {
      persist((prev) => ({
        ...prev,
        menuItems: prev.menuItems.map((item) =>
          item.id === menuItemId ? { ...item, isAvailable: !item.isAvailable } : item,
        ),
      }));
    },
    [persist],
  );

  const addMenuItem = useCallback(
    (item: Omit<MenuItem, 'id'>): MenuItem => {
      const created: MenuItem = {
        ...item,
        id: `item-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      };
      persist((prev) => ({
        ...prev,
        categories: prev.categories.includes(item.category)
          ? prev.categories
          : [...prev.categories, item.category],
        menuItems: [created, ...prev.menuItems],
      }));
      pushToast(`Added "${created.name}" to the menu.`, 'success');
      return created;
    },
    [persist, pushToast],
  );

  const updateMenuItem = useCallback(
    (updated: MenuItem) => {
      persist((prev) => ({
        ...prev,
        menuItems: prev.menuItems.map((item) => (item.id === updated.id ? updated : item)),
      }));
      pushToast(`Updated "${updated.name}".`, 'success');
    },
    [persist, pushToast],
  );

  const deleteMenuItem = useCallback(
    (menuItemId: string) => {
      persist((prev) => ({
        ...prev,
        menuItems: prev.menuItems.filter((item) => item.id !== menuItemId),
      }));
      setCart((prev) => prev.filter((item) => item.menuItemId !== menuItemId));
      pushToast('Menu item deleted.', 'info');
    },
    [persist, pushToast],
  );

  const addCategory = useCallback(
    (rawName: string): boolean => {
      const name = rawName.trim();
      if (!name) return false;
      if (db.categories.some((cat) => cat.toLowerCase() === name.toLowerCase())) {
        pushToast(`Category "${name}" already exists.`, 'warning');
        return false;
      }
      persist((prev) => ({ ...prev, categories: [...prev.categories, name] }));
      pushToast(`Category "${name}" added.`, 'success');
      return true;
    },
    [db.categories, persist, pushToast],
  );

  const renameCategory = useCallback(
    (oldName: string, rawNewName: string): boolean => {
      const newName = rawNewName.trim();
      if (!newName || oldName === newName) return false;
      if (db.categories.some((cat) => cat.toLowerCase() === newName.toLowerCase())) {
        pushToast(`Category "${newName}" already exists.`, 'warning');
        return false;
      }
      persist((prev) => ({
        ...prev,
        categories: prev.categories.map((cat) => (cat === oldName ? newName : cat)),
        menuItems: prev.menuItems.map((item) =>
          item.category === oldName ? { ...item, category: newName } : item,
        ),
      }));
      pushToast(`Renamed "${oldName}" to "${newName}".`, 'success');
      return true;
    },
    [db.categories, persist, pushToast],
  );

  const deleteCategory = useCallback(
    (name: string) => {
      const remaining = db.categories.filter((cat) => cat !== name);
      if (remaining.length === 0) {
        pushToast('At least one category must remain.', 'warning');
        return;
      }
      const fallback = remaining[0];
      persist((prev) => ({
        ...prev,
        categories: remaining,
        menuItems: prev.menuItems.map((item) =>
          item.category === name ? { ...item, category: fallback } : item,
        ),
      }));
      pushToast(`Removed "${name}". Items moved to "${fallback}".`, 'info');
    },
    [db.categories, persist, pushToast],
  );

  const addTable = useCallback(
    (table: CanteenTable) => {
      const normalized = { ...table, id: table.id.trim().toUpperCase(), label: table.label.trim() };
      persist((prev) => ({
        ...prev,
        tables: [...prev.tables, normalized].sort((a, b) => a.id.localeCompare(b.id, undefined, { numeric: true })),
      }));
      pushToast(`Added ${normalized.id}.`, 'success');
    },
    [persist, pushToast],
  );

  const updateTable = useCallback(
    (table: CanteenTable) => {
      persist((prev) => ({
        ...prev,
        tables: prev.tables.map((t) => (t.id === table.id ? table : t)),
      }));
      pushToast(`Updated ${table.id}.`, 'success');
    },
    [persist, pushToast],
  );

  const deleteTable = useCallback(
    (tableId: string) => {
      persist((prev) => ({
        ...prev,
        tables: prev.tables.filter((t) => t.id !== tableId),
      }));
      if (selectedTableId === tableId) {
        setSelectedTableId('');
      }
      pushToast(`Removed table ${tableId}.`, 'info');
    },
    [persist, pushToast, selectedTableId, setSelectedTableId],
  );

  const updateSettings = useCallback(
    (partial: Partial<SiteSettings>) => {
      persist((prev) => ({
        ...prev,
        settings: { ...prev.settings, ...partial },
      }));
      pushToast('Site settings saved.', 'success');
    },
    [persist, pushToast],
  );

  const resetDemoData = useCallback(() => {
    const fresh = defaultStorageAdapter.reset();
    setDb(fresh);
    setCart([]);
    setActiveOrderId(null);
    pushToast('Demo data restored to default seed.', 'info');
  }, [pushToast, setActiveOrderId]);

  const activeOrder = useMemo(
    () => (activeOrderId ? db.orders.find((o) => o.id === activeOrderId) ?? null : null),
    [activeOrderId, db.orders],
  );

  const value = useMemo<CanteenContextValue>(
    () => ({
      db,
      view,
      setView,
      selectedTableId,
      setSelectedTableId,
      cart,
      addToCart,
      updateCartQuantity,
      updateCartNote,
      removeFromCart,
      clearCart,
      activeOrderId,
      setActiveOrderId,
      activeOrder,
      placeOrder,
      updateOrderStatus,
      updatePaymentStatus,
      toggleMenuItemAvailability,
      addMenuItem,
      updateMenuItem,
      deleteMenuItem,
      addCategory,
      renameCategory,
      deleteCategory,
      addTable,
      updateTable,
      deleteTable,
      updateSettings,
      resetDemoData,
      soundEnabled,
      setSoundEnabled,
      pendingAlertPulse,
      clearPendingAlertPulse: () => setPendingAlertPulse(false),
      toasts,
      dismissToast,
      pushToast,
    }),
    [
      activeOrder,
      activeOrderId,
      addCategory,
      addMenuItem,
      addTable,
      addToCart,
      cart,
      clearCart,
      db,
      deleteCategory,
      deleteMenuItem,
      deleteTable,
      dismissToast,
      pendingAlertPulse,
      placeOrder,
      pushToast,
      removeFromCart,
      renameCategory,
      resetDemoData,
      selectedTableId,
      setActiveOrderId,
      setSelectedTableId,
      setView,
      soundEnabled,
      toasts,
      toggleMenuItemAvailability,
      updateCartNote,
      updateCartQuantity,
      updateMenuItem,
      updateOrderStatus,
      updatePaymentStatus,
      updateSettings,
      updateTable,
      view,
    ],
  );

  return <CanteenContext.Provider value={value}>{children}</CanteenContext.Provider>;
}

export function useCanteen(): CanteenContextValue {
  const ctx = useContext(CanteenContext);
  if (!ctx) throw new Error('useCanteen must be used inside CanteenProvider');
  return ctx;
}
