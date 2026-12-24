import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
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
import { DEFAULT_CATEGORIES, SEED_SETTINGS } from '../data/seedData';
import { auth, googleProvider, testConnection } from '../lib/firebase';
import {
  addStaffInviteDoc,
  createMenuItemDoc,
  createOrderDoc,
  deleteMenuItemDoc,
  deleteTableDoc,
  removeStaffInviteDoc,
  renameCategoryAcrossMenu,
  resolveUserRole,
  savePrivateSettingsDoc,
  savePublicSettingsDoc,
  seedInitialDatabaseToFirestore,
  subscribeMenuItems,
  subscribeOrders,
  subscribePrivateSettings,
  subscribePublicSettings,
  subscribeSingleOrder,
  subscribeStaffInvites,
  subscribeTables,
  toggleMenuItemStockDoc,
  updateMenuItemDoc,
  updateOrderPaymentDoc,
  updateOrderStatusDoc,
  upsertTableDoc,
  type StaffInviteRecord,
} from '../services/firestoreService';
import {
  buildOrderItemsFromCart,
  calculateOrderTotals,
  generatePublicOrderToken,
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
  dataLoading: boolean;
  needsSeed: boolean;
  authReady: boolean;
  user: User | null;
  isAdmin: boolean;
  isStaff: boolean;
  roleChecking: boolean;
  authError: string;
  signInWithGoogle: () => Promise<void>;
  signOutUser: () => Promise<void>;
  staffInvites: StaffInviteRecord[];
  addStaffInvite: (email: string) => Promise<boolean>;
  removeStaffInvite: (emailId: string) => Promise<void>;
  seedInitialData: (includeSampleOrders?: boolean) => Promise<void>;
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
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    const notes = [587.33, 880];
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

function createOrderId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `ord-${crypto.randomUUID().replace(/-/g, '')}`;
  }
  return `ord-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
}

function createSafeId(prefix: string): string {
  const suffix =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 12)
      : `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  return `${prefix}-${suffix}`;
}

export function CanteenProvider({ children }: { children: React.ReactNode }) {
  const [settings, setSettings] = useState<SiteSettings>({ ...SEED_SETTINGS });
  const [categories, setCategories] = useState<string[]>([...DEFAULT_CATEGORIES]);
  const [menuItems, setMenuItems] = useState<MenuItem[]>([]);
  const [tables, setTables] = useState<CanteenTable[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [trackedOrder, setTrackedOrder] = useState<Order | null>(null);
  const [staffInvites, setStaffInvites] = useState<StaffInviteRecord[]>([]);

  const [publicSettingsLoaded, setPublicSettingsLoaded] = useState(false);
  const [menuLoaded, setMenuLoaded] = useState(false);
  const [tablesLoaded, setTablesLoaded] = useState(false);
  const [hasPublicSettingsDoc, setHasPublicSettingsDoc] = useState(true);

  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [isStaff, setIsStaff] = useState(false);
  const [roleChecking, setRoleChecking] = useState(false);
  const [authError, setAuthError] = useState('');

  const initialRoute = useMemo(
    () => parseRouteState(window.location.pathname, window.location.search, []),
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
  const prevPendingCountRef = useRef<number>(0);
  const hasLoadedOrdersOnceRef = useRef<boolean>(false);

  const pushToast = useCallback((message: string, tone: ToastMessage['tone'] = 'info') => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-2), { id, message, tone }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 3800);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  // Startup connectivity probe
  useEffect(() => {
    void testConnection();
  }, []);

  // Firebase Auth listener + RBAC role lookup
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthError('');
      if (!nextUser) {
        setIsAdmin(false);
        setIsStaff(false);
        setRoleChecking(false);
        setOrders([]);
        setStaffInvites([]);
        hasLoadedOrdersOnceRef.current = false;
        setAuthReady(true);
        return;
      }
      setRoleChecking(true);
      void resolveUserRole(nextUser)
        .then((role) => {
          setIsAdmin(role.isAdmin);
          setIsStaff(role.isStaff);
        })
        .catch(() => {
          setIsAdmin(false);
          setIsStaff(false);
        })
        .finally(() => {
          setRoleChecking(false);
          setAuthReady(true);
        });
    });
    return unsubscribe;
  }, []);

  // Public real-time subscriptions (zero-login Customer QR Menu)
  useEffect(() => {
    const unsubSettings = subscribePublicSettings((docData) => {
      setPublicSettingsLoaded(true);
      if (!docData) {
        setHasPublicSettingsDoc(false);
        return;
      }
      setHasPublicSettingsDoc(true);
      setCategories(docData.categories);
      setSettings((prev) => ({
        ...prev,
        canteenName: docData.canteenName,
        campusLocation: docData.campusLocation,
        announcementBanner: docData.announcementBanner,
        isOpen: docData.isOpen,
        openHours: docData.openHours,
        upiId: docData.upiId,
      }));
    });

    const unsubMenu = subscribeMenuItems((items) => {
      setMenuItems(items);
      setMenuLoaded(true);
    });

    const unsubTables = subscribeTables((nextTables) => {
      setTables(nextTables);
      setTablesLoaded(true);
    });

    return () => {
      unsubSettings();
      unsubMenu();
      unsubTables();
    };
  }, []);

  // Authenticated Staff/Admin live orders & private kitchen settings
  useEffect(() => {
    if (!authReady || !user || !isStaff) {
      return;
    }

    const unsubOrders = subscribeOrders((nextOrders) => {
      const nextPending = nextOrders.filter((o) => o.status === 'PENDING').length;
      if (hasLoadedOrdersOnceRef.current && nextPending > prevPendingCountRef.current) {
        setPendingAlertPulse(true);
        if (soundEnabled) playKitchenChime();
      }
      hasLoadedOrdersOnceRef.current = true;
      prevPendingCountRef.current = nextPending;
      setOrders(nextOrders);
    });

    const unsubPrivate = subscribePrivateSettings((pin) => {
      if (pin) {
        setSettings((prev) => ({ ...prev, staffPin: pin }));
      }
    });

    return () => {
      unsubOrders();
      unsubPrivate();
    };
  }, [authReady, isStaff, soundEnabled, user]);

  // Admin-only staff invite list
  useEffect(() => {
    if (!authReady || !user || !isAdmin) {
      return;
    }
    return subscribeStaffInvites(setStaffInvites);
  }, [authReady, isAdmin, user]);

  // Zero-login single-order live tracker subscription for customers
  useEffect(() => {
    if (!activeOrderId) {
      setTrackedOrder(null);
      return;
    }
    return subscribeSingleOrder(activeOrderId, (order) => {
      setTrackedOrder(order);
    });
  }, [activeOrderId]);

  // Persist cart in sessionStorage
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

  const signInWithGoogle = useCallback(async () => {
    setAuthError('');
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (error) {
      const code =
        typeof error === 'object' && error && 'code' in error
          ? String((error as { code: unknown }).code)
          : '';
      if (code === 'auth/popup-closed-by-user') {
        return;
      }
      const message =
        error instanceof Error ? error.message : 'Unable to sign in with Google.';
      setAuthError(message);
      pushToast('Google sign-in failed. Please try again.', 'error');
    }
  }, [pushToast]);

  const signOutUser = useCallback(async () => {
    try {
      await signOut(auth);
      pushToast('Signed out.', 'info');
    } catch {
      pushToast('Failed to sign out.', 'error');
    }
  }, [pushToast]);

  // Sync browser URL while preserving subpath for GitHub Pages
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
      const parsed = parseRouteState(window.location.pathname, window.location.search, tables);
      setViewState(parsed.view);
      if (parsed.tableId) {
        setSelectedTableIdState(parsed.tableId);
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [tables]);

  const db = useMemo<CanteenDatabase>(
    () => ({
      version: 2,
      categories,
      menuItems,
      tables,
      orders,
      settings,
    }),
    [categories, menuItems, orders, settings, tables],
  );

  const dataLoading = !publicSettingsLoaded || !menuLoaded || !tablesLoaded;
  const needsSeed =
    !dataLoading && (!hasPublicSettingsDoc || (menuItems.length === 0 && tables.length === 0));

  const addToCart = useCallback(
    (menuItemId: string) => {
      const menuItem = menuItems.find((item) => item.id === menuItemId);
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
    [menuItems, pushToast],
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
      const orderItems = buildOrderItemsFromCart(cart, menuItems);
      if (orderItems.length === 0) return null;
      const totals = calculateOrderTotals(orderItems);
      const nowIso = new Date().toISOString();
      const tokenNumber = generatePublicOrderToken();
      const orderId = createOrderId();

      const newOrder: Order = {
        id: orderId,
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

      setCart([]);
      setTrackedOrder(newOrder);
      setActiveOrderId(orderId);
      pushToast(
        `Order ${tokenNumber} placed for ${input.tableId === 'COUNTER' ? 'Counter Pickup' : input.tableId}.`,
        'success',
      );

      void createOrderDoc({
        id: newOrder.id,
        tokenNumber: newOrder.tokenNumber,
        tableId: newOrder.tableId,
        items: newOrder.items,
        subtotal: newOrder.subtotal,
        total: newOrder.total,
        paymentMethod: newOrder.paymentMethod,
        paymentStatus: 'UNPAID',
        status: 'PENDING',
        customerName: newOrder.customerName,
        customerNote: newOrder.customerNote,
      }).catch(() => {
        setActiveOrderId(null);
        setTrackedOrder(null);
        setCart(cart);
        pushToast('Failed to save order to database. Please try again.', 'error');
      });

      return newOrder;
    },
    [cart, menuItems, pushToast, setActiveOrderId],
  );

  const updateOrderStatus = useCallback(
    (orderId: string, status: OrderStatus, cancelReason?: string) => {
      void updateOrderStatusDoc(orderId, status, cancelReason)
        .then(() => {
          if (status !== 'PENDING') {
            setPendingAlertPulse(false);
          }
          pushToast(`Order updated to ${status.toLowerCase()}.`, 'info');
        })
        .catch(() => {
          pushToast('Could not update order status. Check permissions.', 'error');
        });
    },
    [pushToast],
  );

  const updatePaymentStatus = useCallback(
    (orderId: string, paymentStatus: PaymentStatus) => {
      void updateOrderPaymentDoc(orderId, paymentStatus)
        .then(() => {
          pushToast(`Payment marked as ${paymentStatus === 'PAID' ? 'Paid' : 'Unpaid'}.`, 'success');
        })
        .catch(() => {
          pushToast('Could not update payment status.', 'error');
        });
    },
    [pushToast],
  );

  const toggleMenuItemAvailability = useCallback(
    (menuItemId: string) => {
      const target = menuItems.find((item) => item.id === menuItemId);
      if (!target) return;
      void toggleMenuItemStockDoc(menuItemId, !target.isAvailable).catch(() => {
        pushToast('Failed to update stock status.', 'error');
      });
    },
    [menuItems, pushToast],
  );

  const addMenuItem = useCallback(
    (item: Omit<MenuItem, 'id'>): MenuItem => {
      const created: MenuItem = {
        ...item,
        id: createSafeId('item'),
      };
      const nextCategories = categories.includes(item.category)
        ? categories
        : [...categories, item.category];
      void createMenuItemDoc(created)
        .then(async () => {
          if (nextCategories !== categories) {
            await savePublicSettingsDoc(
              {
                canteenName: settings.canteenName,
                campusLocation: settings.campusLocation,
                announcementBanner: settings.announcementBanner,
                isOpen: settings.isOpen,
                openHours: settings.openHours,
                upiId: settings.upiId,
              },
              nextCategories,
            );
          }
          pushToast(`Added "${created.name}" to the menu.`, 'success');
        })
        .catch(() => {
          pushToast('Failed to add menu item.', 'error');
        });
      return created;
    },
    [categories, pushToast, settings],
  );

  const updateMenuItem = useCallback(
    (updated: MenuItem) => {
      void updateMenuItemDoc(updated)
        .then(() => {
          pushToast(`Updated "${updated.name}".`, 'success');
        })
        .catch(() => {
          pushToast('Failed to update menu item.', 'error');
        });
    },
    [pushToast],
  );

  const deleteMenuItem = useCallback(
    (menuItemId: string) => {
      void deleteMenuItemDoc(menuItemId)
        .then(() => {
          setCart((prev) => prev.filter((item) => item.menuItemId !== menuItemId));
          pushToast('Menu item deleted.', 'info');
        })
        .catch(() => {
          pushToast('Failed to delete menu item.', 'error');
        });
    },
    [pushToast],
  );

  const addCategory = useCallback(
    (rawName: string): boolean => {
      const name = rawName.trim();
      if (!name) return false;
      if (categories.some((cat) => cat.toLowerCase() === name.toLowerCase())) {
        pushToast(`Category "${name}" already exists.`, 'warning');
        return false;
      }
      const next = [...categories, name];
      void savePublicSettingsDoc(
        {
          canteenName: settings.canteenName,
          campusLocation: settings.campusLocation,
          announcementBanner: settings.announcementBanner,
          isOpen: settings.isOpen,
          openHours: settings.openHours,
          upiId: settings.upiId,
        },
        next,
      )
        .then(() => pushToast(`Category "${name}" added.`, 'success'))
        .catch(() => pushToast('Failed to add category.', 'error'));
      return true;
    },
    [categories, pushToast, settings],
  );

  const renameCategory = useCallback(
    (oldName: string, rawNewName: string): boolean => {
      const newName = rawNewName.trim();
      if (!newName || oldName === newName) return false;
      if (categories.some((cat) => cat.toLowerCase() === newName.toLowerCase())) {
        pushToast(`Category "${newName}" already exists.`, 'warning');
        return false;
      }
      const nextCategories = categories.map((cat) => (cat === oldName ? newName : cat));
      void renameCategoryAcrossMenu(
        oldName,
        newName,
        menuItems,
        {
          canteenName: settings.canteenName,
          campusLocation: settings.campusLocation,
          announcementBanner: settings.announcementBanner,
          isOpen: settings.isOpen,
          openHours: settings.openHours,
          upiId: settings.upiId,
        },
        nextCategories,
      )
        .then(() => pushToast(`Renamed "${oldName}" to "${newName}".`, 'success'))
        .catch(() => pushToast('Failed to rename category.', 'error'));
      return true;
    },
    [categories, menuItems, pushToast, settings],
  );

  const deleteCategory = useCallback(
    (name: string) => {
      const remaining = categories.filter((cat) => cat !== name);
      if (remaining.length === 0) {
        pushToast('At least one category must remain.', 'warning');
        return;
      }
      const fallback = remaining[0];
      void renameCategoryAcrossMenu(
        name,
        fallback,
        menuItems,
        {
          canteenName: settings.canteenName,
          campusLocation: settings.campusLocation,
          announcementBanner: settings.announcementBanner,
          isOpen: settings.isOpen,
          openHours: settings.openHours,
          upiId: settings.upiId,
        },
        remaining,
      )
        .then(() => pushToast(`Removed "${name}". Items moved to "${fallback}".`, 'info'))
        .catch(() => pushToast('Failed to remove category.', 'error'));
    },
    [categories, menuItems, pushToast, settings],
  );

  const addTable = useCallback(
    (table: CanteenTable) => {
      const normalized = {
        ...table,
        id: table.id.trim().toUpperCase(),
        label: table.label.trim(),
      };
      void upsertTableDoc(normalized)
        .then(() => pushToast(`Added ${normalized.id}.`, 'success'))
        .catch(() => pushToast('Failed to add table.', 'error'));
    },
    [pushToast],
  );

  const updateTable = useCallback(
    (table: CanteenTable) => {
      void upsertTableDoc(table)
        .then(() => pushToast(`Updated ${table.id}.`, 'success'))
        .catch(() => pushToast('Failed to update table.', 'error'));
    },
    [pushToast],
  );

  const deleteTable = useCallback(
    (tableId: string) => {
      void deleteTableDoc(tableId)
        .then(() => {
          if (selectedTableId === tableId) {
            setSelectedTableId('');
          }
          pushToast(`Removed table ${tableId}.`, 'info');
        })
        .catch(() => pushToast('Failed to remove table.', 'error'));
    },
    [pushToast, selectedTableId, setSelectedTableId],
  );

  const updateSettings = useCallback(
    (partial: Partial<SiteSettings>) => {
      const merged: SiteSettings = { ...settings, ...partial };
      const hasPublicChanges =
        partial.canteenName !== undefined ||
        partial.campusLocation !== undefined ||
        partial.announcementBanner !== undefined ||
        partial.isOpen !== undefined ||
        partial.openHours !== undefined ||
        partial.upiId !== undefined;
      const tasks: Promise<void>[] = [];
      if (hasPublicChanges) {
        tasks.push(
          savePublicSettingsDoc(
            {
              canteenName: merged.canteenName,
              campusLocation: merged.campusLocation,
              announcementBanner: merged.announcementBanner,
              isOpen: merged.isOpen,
              openHours: merged.openHours,
              upiId: merged.upiId,
            },
            categories,
          ),
        );
      }
      if (partial.staffPin !== undefined) {
        tasks.push(savePrivateSettingsDoc(merged.staffPin));
      }
      void Promise.all(tasks)
        .then(() => pushToast('Site settings saved to Firestore.', 'success'))
        .catch(() => pushToast('Failed to save site settings.', 'error'));
    },
    [categories, pushToast, settings],
  );

  const addStaffInvite = useCallback(
    async (email: string): Promise<boolean> => {
      if (!user?.email) return false;
      try {
        await addStaffInviteDoc(email, user.email);
        pushToast(`Added ${email.trim().toLowerCase()} as staff.`, 'success');
        return true;
      } catch (error) {
        pushToast(
          error instanceof Error ? error.message : 'Failed to add staff email.',
          'error',
        );
        return false;
      }
    },
    [pushToast, user],
  );

  const removeStaffInvite = useCallback(
    async (emailId: string) => {
      try {
        await removeStaffInviteDoc(emailId);
        pushToast(`Removed ${emailId} from staff access.`, 'info');
      } catch {
        pushToast('Failed to remove staff email.', 'error');
      }
    },
    [pushToast],
  );

  const seedInitialData = useCallback(
    async (includeSampleOrders = true) => {
      try {
        await seedInitialDatabaseToFirestore(includeSampleOrders);
        pushToast('Initial canteen menu, tables, and settings loaded into Firestore.', 'success');
      } catch {
        pushToast('Failed to load initial data. Ensure you are signed in as Admin.', 'error');
      }
    },
    [pushToast],
  );

  const resetDemoData = useCallback(() => {
    void seedInitialData(true);
  }, [seedInitialData]);

  const activeOrder = useMemo(() => {
    if (!activeOrderId) return null;
    if (trackedOrder && trackedOrder.id === activeOrderId) return trackedOrder;
    return orders.find((o) => o.id === activeOrderId) ?? null;
  }, [activeOrderId, orders, trackedOrder]);

  const value = useMemo<CanteenContextValue>(
    () => ({
      db,
      dataLoading,
      needsSeed,
      authReady,
      user,
      isAdmin,
      isStaff,
      roleChecking,
      authError,
      signInWithGoogle,
      signOutUser,
      staffInvites,
      addStaffInvite,
      removeStaffInvite,
      seedInitialData,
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
      addStaffInvite,
      addTable,
      addToCart,
      authError,
      authReady,
      cart,
      clearCart,
      dataLoading,
      db,
      deleteCategory,
      deleteMenuItem,
      deleteTable,
      dismissToast,
      isAdmin,
      isStaff,
      needsSeed,
      pendingAlertPulse,
      placeOrder,
      pushToast,
      removeFromCart,
      removeStaffInvite,
      renameCategory,
      resetDemoData,
      roleChecking,
      seedInitialData,
      selectedTableId,
      setActiveOrderId,
      setSelectedTableId,
      setView,
      signInWithGoogle,
      signOutUser,
      soundEnabled,
      staffInvites,
      toasts,
      toggleMenuItemAvailability,
      updateCartNote,
      updateCartQuantity,
      updateMenuItem,
      updateOrderStatus,
      updatePaymentStatus,
      updateSettings,
      updateTable,
      user,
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
