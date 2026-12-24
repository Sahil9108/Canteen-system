import type { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import {
  BOOTSTRAPPED_ADMIN_EMAIL,
  db,
  handleFirestoreError,
  OperationType,
} from '../lib/firebase';
import {
  DEFAULT_CATEGORIES,
  SEED_MENU_ITEMS,
  SEED_SETTINGS,
  SEED_TABLES,
  createSeedOrders,
} from '../data/seedData';
import type {
  CanteenTable,
  MenuItem,
  Order,
  OrderStatus,
  PaymentStatus,
  SiteSettings,
} from '../types';

export interface PublicSettingsDoc {
  canteenName: string;
  campusLocation: string;
  announcementBanner: string;
  isOpen: boolean;
  openHours: string;
  upiId: string;
  categories: string[];
}

export interface StaffInviteRecord {
  id: string; // lowercased email
  email: string;
  addedBy: string;
  createdAt: string;
}

export interface ResolvedUserRole {
  isAdmin: boolean;
  isStaff: boolean;
}

function toIsoString(value: unknown): string {
  if (value instanceof Timestamp) {
    return value.toDate().toISOString();
  }
  if (typeof value === 'string') {
    return value;
  }
  return new Date().toISOString();
}

function clampStr(value: string, maxLen: number): string {
  return value.trim().slice(0, maxLen);
}

function sanitizeDocId(value: string): string {
  return value.trim().replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 128);
}

function sanitizeTableId(value: string): string {
  return value.trim().toUpperCase().replace(/[^A-Z0-9-]/g, '-').slice(0, 64);
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase().slice(0, 120);
}

function isEmailValid(email: string): boolean {
  return /^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/.test(email);
}

// -----------------------------------------------------------------------------
// Role Resolution
// -----------------------------------------------------------------------------
export async function resolveUserRole(user: User | null): Promise<ResolvedUserRole> {
  if (!user) return { isAdmin: false, isStaff: false };

  const emailLower = user.email ? normalizeEmail(user.email) : '';
  if (user.emailVerified && emailLower === BOOTSTRAPPED_ADMIN_EMAIL) {
    return { isAdmin: true, isStaff: true };
  }

  let isAdmin = false;
  let isStaff = false;

  try {
    const adminSnap = await getDoc(doc(db, 'admins', user.uid));
    if (adminSnap.exists()) {
      return { isAdmin: true, isStaff: true };
    }
  } catch {
    // Permission error or missing doc simply means not in admins
  }

  try {
    const staffSnap = await getDoc(doc(db, 'staff', user.uid));
    if (staffSnap.exists()) {
      isStaff = true;
    }
  } catch {
    // Ignore
  }

  if (!isStaff && user.emailVerified && emailLower && isEmailValid(emailLower)) {
    try {
      const inviteSnap = await getDoc(doc(db, 'staffInvites', emailLower));
      if (inviteSnap.exists()) {
        isStaff = true;
      }
    } catch {
      // Ignore
    }
  }

  return { isAdmin, isStaff };
}

// -----------------------------------------------------------------------------
// Subscriptions (Real-Time Listeners)
// -----------------------------------------------------------------------------
export function subscribePublicSettings(
  onData: (settings: PublicSettingsDoc | null) => void,
): Unsubscribe {
  const path = 'publicSettings/main';
  return onSnapshot(
    doc(db, 'publicSettings', 'main'),
    (snap) => {
      if (!snap.exists()) {
        onData(null);
        return;
      }
      const d = snap.data();
      onData({
        canteenName: typeof d.canteenName === 'string' ? d.canteenName : SEED_SETTINGS.canteenName,
        campusLocation:
          typeof d.campusLocation === 'string' ? d.campusLocation : SEED_SETTINGS.campusLocation,
        announcementBanner:
          typeof d.announcementBanner === 'string' ? d.announcementBanner : '',
        isOpen: typeof d.isOpen === 'boolean' ? d.isOpen : true,
        openHours: typeof d.openHours === 'string' ? d.openHours : SEED_SETTINGS.openHours,
        upiId: typeof d.upiId === 'string' ? d.upiId : SEED_SETTINGS.upiId,
        categories: Array.isArray(d.categories) && d.categories.length > 0
          ? d.categories.filter((c): c is string => typeof c === 'string')
          : [...DEFAULT_CATEGORIES],
      });
    },
    (error) => {
      handleFirestoreError(error, OperationType.GET, path);
    },
  );
}

export function subscribePrivateSettings(
  onData: (staffPin: string | null) => void,
): Unsubscribe {
  const path = 'privateSettings/main';
  return onSnapshot(
    doc(db, 'privateSettings', 'main'),
    (snap) => {
      if (!snap.exists()) {
        onData(null);
        return;
      }
      const d = snap.data();
      onData(typeof d.staffPin === 'string' ? d.staffPin : SEED_SETTINGS.staffPin);
    },
    (error) => {
      handleFirestoreError(error, OperationType.GET, path);
    },
  );
}

export function subscribeMenuItems(onData: (items: MenuItem[]) => void): Unsubscribe {
  const path = 'menuItems';
  const q = query(
    collection(db, path),
    where('isAvailable', 'in', [true, false]),
    limit(100),
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const items: MenuItem[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          id: typeof data.id === 'string' ? data.id : d.id,
          name: String(data.name ?? ''),
          category: String(data.category ?? 'Snacks'),
          price: Number(data.price ?? 0),
          description: String(data.description ?? ''),
          isVeg: Boolean(data.isVeg),
          isAvailable: Boolean(data.isAvailable),
          imageUrl: String(data.imageUrl ?? ''),
        };
      });
      // Keep photographed items first, then stable name order
      items.sort((a, b) => {
        const aHasImg = a.imageUrl ? 0 : 1;
        const bHasImg = b.imageUrl ? 0 : 1;
        if (aHasImg !== bHasImg) return aHasImg - bHasImg;
        return a.name.localeCompare(b.name);
      });
      onData(items);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    },
  );
}

export function subscribeTables(onData: (tables: CanteenTable[]) => void): Unsubscribe {
  const path = 'tables';
  const q = query(
    collection(db, path),
    where('isActive', 'in', [true, false]),
    limit(50),
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const tables: CanteenTable[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          id: typeof data.id === 'string' ? data.id : d.id,
          label: String(data.label ?? d.id),
          capacity: Number(data.capacity ?? 4),
          isActive: Boolean(data.isActive),
        };
      });
      tables.sort((a, b) => a.id.localeCompare(b.id, undefined, { numeric: true }));
      onData(tables);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    },
  );
}

function mapOrderDoc(id: string, data: Record<string, unknown>): Order {
  return {
    id: typeof data.id === 'string' ? data.id : id,
    tokenNumber: String(data.tokenNumber ?? 'OU-0000'),
    tableId: String(data.tableId ?? 'COUNTER'),
    items: Array.isArray(data.items)
      ? data.items.map((item) => {
          const i = item as Record<string, unknown>;
          return {
            menuItemId: String(i.menuItemId ?? ''),
            name: String(i.name ?? ''),
            price: Number(i.price ?? 0),
            quantity: Number(i.quantity ?? 1),
            note: String(i.note ?? ''),
          };
        })
      : [],
    subtotal: Number(data.subtotal ?? 0),
    total: Number(data.total ?? 0),
    paymentMethod: data.paymentMethod === 'CASH' ? 'CASH' : 'UPI',
    paymentStatus: data.paymentStatus === 'PAID' ? 'PAID' : 'UNPAID',
    status: (['PENDING', 'PROCESSING', 'COMPLETED', 'CANCELLED'].includes(String(data.status))
      ? String(data.status)
      : 'PENDING') as OrderStatus,
    customerName: typeof data.customerName === 'string' ? data.customerName : undefined,
    customerNote: typeof data.customerNote === 'string' ? data.customerNote : undefined,
    cancelReason: typeof data.cancelReason === 'string' ? data.cancelReason : undefined,
    createdAt: toIsoString(data.createdAt),
    updatedAt: toIsoString(data.updatedAt),
  };
}

export function subscribeOrders(onData: (orders: Order[]) => void): Unsubscribe {
  const path = 'orders';
  const q = query(
    collection(db, path),
    where('status', 'in', ['PENDING', 'PROCESSING', 'COMPLETED', 'CANCELLED']),
    limit(200),
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const orders = snapshot.docs.map((d) => mapOrderDoc(d.id, d.data()));
      orders.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      onData(orders);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    },
  );
}

export function subscribeSingleOrder(
  orderId: string,
  onData: (order: Order | null) => void,
): Unsubscribe {
  const path = `orders/${orderId}`;
  return onSnapshot(
    doc(db, 'orders', orderId),
    (snap) => {
      if (!snap.exists()) {
        onData(null);
        return;
      }
      onData(mapOrderDoc(snap.id, snap.data()));
    },
    (error) => {
      handleFirestoreError(error, OperationType.GET, path);
    },
  );
}

export function subscribeStaffInvites(
  onData: (invites: StaffInviteRecord[]) => void,
): Unsubscribe {
  const path = 'staffInvites';
  const q = query(collection(db, path), limit(50));
  return onSnapshot(
    q,
    (snapshot) => {
      const invites: StaffInviteRecord[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          email: String(data.email ?? d.id),
          addedBy: String(data.addedBy ?? ''),
          createdAt: toIsoString(data.createdAt),
        };
      });
      invites.sort((a, b) => a.email.localeCompare(b.email));
      onData(invites);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    },
  );
}

// -----------------------------------------------------------------------------
// Mutations
// -----------------------------------------------------------------------------
export async function createOrderDoc(order: Omit<Order, 'createdAt' | 'updatedAt'>): Promise<void> {
  const id = sanitizeDocId(order.id);
  const path = `orders/${id}`;
  const safeItems = order.items.slice(0, 30).map((item) => ({
    menuItemId: sanitizeDocId(item.menuItemId),
    name: clampStr(item.name, 100),
    price: Math.min(5000, Math.max(0.01, Number(item.price))),
    quantity: Math.min(50, Math.max(1, Math.floor(Number(item.quantity)))),
    note: clampStr(item.note ?? '', 200),
  }));

  const payload: Record<string, unknown> = {
    id,
    tokenNumber: clampStr(order.tokenNumber, 20),
    tableId: sanitizeTableId(order.tableId),
    items: safeItems,
    subtotal: Number(order.subtotal),
    total: Number(order.total),
    paymentMethod: order.paymentMethod,
    paymentStatus: 'UNPAID',
    status: 'PENDING',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (order.customerName?.trim()) {
    payload.customerName = clampStr(order.customerName, 80);
  }
  if (order.customerNote?.trim()) {
    payload.customerNote = clampStr(order.customerNote, 240);
  }

  try {
    await setDoc(doc(db, 'orders', id), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateOrderStatusDoc(
  orderId: string,
  status: OrderStatus,
  cancelReason?: string,
): Promise<void> {
  const path = `orders/${orderId}`;
  const patch: Record<string, unknown> = {
    status,
    updatedAt: serverTimestamp(),
  };
  if (status === 'CANCELLED') {
    patch.cancelReason = clampStr(cancelReason || 'Cancelled by kitchen staff', 200);
  }
  try {
    await updateDoc(doc(db, 'orders', orderId), patch);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateOrderPaymentDoc(
  orderId: string,
  paymentStatus: PaymentStatus,
): Promise<void> {
  const path = `orders/${orderId}`;
  try {
    await updateDoc(doc(db, 'orders', orderId), {
      paymentStatus,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function toggleMenuItemStockDoc(
  menuItemId: string,
  isAvailable: boolean,
): Promise<void> {
  const path = `menuItems/${menuItemId}`;
  try {
    await updateDoc(doc(db, 'menuItems', menuItemId), {
      isAvailable,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function createMenuItemDoc(item: MenuItem): Promise<void> {
  const id = sanitizeDocId(item.id);
  const path = `menuItems/${id}`;
  try {
    await setDoc(doc(db, 'menuItems', id), {
      id,
      name: clampStr(item.name, 100),
      category: clampStr(item.category, 60),
      price: Math.min(5000, Math.max(1, Number(item.price))),
      description: clampStr(item.description, 400),
      isVeg: Boolean(item.isVeg),
      isAvailable: Boolean(item.isAvailable),
      imageUrl: clampStr(item.imageUrl, 500),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateMenuItemDoc(item: MenuItem): Promise<void> {
  const path = `menuItems/${item.id}`;
  try {
    await updateDoc(doc(db, 'menuItems', item.id), {
      name: clampStr(item.name, 100),
      category: clampStr(item.category, 60),
      price: Math.min(5000, Math.max(1, Number(item.price))),
      description: clampStr(item.description, 400),
      isVeg: Boolean(item.isVeg),
      isAvailable: Boolean(item.isAvailable),
      imageUrl: clampStr(item.imageUrl, 500),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteMenuItemDoc(menuItemId: string): Promise<void> {
  const path = `menuItems/${menuItemId}`;
  try {
    await deleteDoc(doc(db, 'menuItems', menuItemId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function savePublicSettingsDoc(
  settings: Omit<SiteSettings, 'staffPin'>,
  categories: string[],
): Promise<void> {
  const path = 'publicSettings/main';
  const safeCategories = categories
    .map((c) => clampStr(c, 60))
    .filter(Boolean)
    .slice(0, 25);
  try {
    await setDoc(doc(db, 'publicSettings', 'main'), {
      canteenName: clampStr(settings.canteenName, 100) || SEED_SETTINGS.canteenName,
      campusLocation: clampStr(settings.campusLocation, 200),
      announcementBanner: clampStr(settings.announcementBanner, 240),
      isOpen: Boolean(settings.isOpen),
      openHours: clampStr(settings.openHours, 100),
      upiId: clampStr(settings.upiId, 100) || SEED_SETTINGS.upiId,
      categories: safeCategories.length > 0 ? safeCategories : [...DEFAULT_CATEGORIES],
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function savePrivateSettingsDoc(staffPin: string): Promise<void> {
  const path = 'privateSettings/main';
  const pin = staffPin.replace(/\D/g, '').slice(0, 6);
  try {
    await setDoc(doc(db, 'privateSettings', 'main'), {
      staffPin: /^\d{4,6}$/.test(pin) ? pin : SEED_SETTINGS.staffPin,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function upsertTableDoc(table: CanteenTable): Promise<void> {
  const id = sanitizeTableId(table.id);
  const path = `tables/${id}`;
  try {
    await setDoc(doc(db, 'tables', id), {
      id,
      label: clampStr(table.label, 80),
      capacity: Math.min(30, Math.max(1, Number(table.capacity))),
      isActive: Boolean(table.isActive),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteTableDoc(tableId: string): Promise<void> {
  const path = `tables/${tableId}`;
  try {
    await deleteDoc(doc(db, 'tables', tableId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function renameCategoryAcrossMenu(
  oldName: string,
  newName: string,
  currentItems: MenuItem[],
  settings: Omit<SiteSettings, 'staffPin'>,
  nextCategories: string[],
): Promise<void> {
  const batch = writeBatch(db);
  const safeCategories = nextCategories
    .map((c) => clampStr(c, 60))
    .filter(Boolean)
    .slice(0, 25);

  batch.set(doc(db, 'publicSettings', 'main'), {
    canteenName: clampStr(settings.canteenName, 100) || SEED_SETTINGS.canteenName,
    campusLocation: clampStr(settings.campusLocation, 200),
    announcementBanner: clampStr(settings.announcementBanner, 240),
    isOpen: Boolean(settings.isOpen),
    openHours: clampStr(settings.openHours, 100),
    upiId: clampStr(settings.upiId, 100) || SEED_SETTINGS.upiId,
    categories: safeCategories.length > 0 ? safeCategories : [...DEFAULT_CATEGORIES],
    updatedAt: serverTimestamp(),
  });

  for (const item of currentItems) {
    if (item.category === oldName) {
      batch.update(doc(db, 'menuItems', item.id), {
        category: clampStr(newName, 60),
        updatedAt: serverTimestamp(),
      });
    }
  }

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'publicSettings/main');
  }
}

export async function addStaffInviteDoc(email: string, addedByEmail: string): Promise<void> {
  const emailLower = normalizeEmail(email);
  if (!isEmailValid(emailLower)) {
    throw new Error('Please enter a valid Google email address.');
  }
  const path = `staffInvites/${emailLower}`;
  try {
    await setDoc(doc(db, 'staffInvites', emailLower), {
      email: emailLower,
      addedBy: normalizeEmail(addedByEmail),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function removeStaffInviteDoc(emailId: string): Promise<void> {
  const path = `staffInvites/${emailId}`;
  try {
    await deleteDoc(doc(db, 'staffInvites', emailId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

/**
 * Explicit admin-only action to seed the initial OU Campus Canteen menu, tables,
 * settings, and sample orders into Firestore. Never called automatically on mount.
 */
export async function seedInitialDatabaseToFirestore(includeSampleOrders = true): Promise<void> {
  const batch = writeBatch(db);

  batch.set(doc(db, 'publicSettings', 'main'), {
    canteenName: SEED_SETTINGS.canteenName,
    campusLocation: SEED_SETTINGS.campusLocation,
    announcementBanner: SEED_SETTINGS.announcementBanner,
    isOpen: SEED_SETTINGS.isOpen,
    openHours: SEED_SETTINGS.openHours,
    upiId: SEED_SETTINGS.upiId,
    categories: [...DEFAULT_CATEGORIES],
    updatedAt: serverTimestamp(),
  });

  batch.set(doc(db, 'privateSettings', 'main'), {
    staffPin: SEED_SETTINGS.staffPin,
    updatedAt: serverTimestamp(),
  });

  for (const item of SEED_MENU_ITEMS) {
    batch.set(doc(db, 'menuItems', item.id), {
      id: item.id,
      name: item.name,
      category: item.category,
      price: item.price,
      description: item.description,
      isVeg: item.isVeg,
      isAvailable: item.isAvailable,
      imageUrl: item.imageUrl,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  for (const table of SEED_TABLES) {
    batch.set(doc(db, 'tables', table.id), {
      id: table.id,
      label: table.label,
      capacity: table.capacity,
      isActive: table.isActive,
      updatedAt: serverTimestamp(),
    });
  }

  if (includeSampleOrders) {
    for (const order of createSeedOrders()) {
      const payload: Record<string, unknown> = {
        id: order.id,
        tokenNumber: order.tokenNumber,
        tableId: order.tableId,
        items: order.items,
        subtotal: order.subtotal,
        total: order.total,
        paymentMethod: order.paymentMethod,
        paymentStatus: order.paymentStatus,
        status: order.status,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (order.customerName) payload.customerName = order.customerName;
      if (order.customerNote) payload.customerNote = order.customerNote;
      batch.set(doc(db, 'orders', order.id), payload);
    }
  }

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'seedBatch');
  }
}
