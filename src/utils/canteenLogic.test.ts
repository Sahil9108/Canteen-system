import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildOrderItemsFromCart,
  buildTableQrUrl,
  calculateAnalytics,
  calculateOrderTotals,
  filterMenuItems,
  filterOrders,
  formatElapsedTime,
  formatOrdersCsv,
  generateTokenNumber,
  parseRouteState,
  sanitizeCsvCell,
  validateMenuItem,
  validateOrderCheckout,
  validateTableInput,
} from './canteenLogic';
import { createSeedDatabase } from '../data/seedData';
import type { Order } from '../types';

test('generateTokenNumber increments from highest existing OU token', () => {
  const db = createSeedDatabase();
  assert.equal(generateTokenNumber([]), 'OU-1001');
  assert.equal(generateTokenNumber(db.orders), 'OU-1007');
});

test('calculateOrderTotals sums price * quantity accurately', () => {
  const totals = calculateOrderTotals([
    { price: 30, quantity: 2 },
    { price: 60, quantity: 1 },
    { price: 15, quantity: 0 },
  ]);
  assert.equal(totals.subtotal, 120);
  assert.equal(totals.total, 120);
  assert.equal(totals.itemCount, 3);
});

test('validateOrderCheckout enforces canteen open status, non-empty cart, table, and stock', () => {
  const db = createSeedDatabase();
  const soldOutMenu = db.menuItems.map((m) =>
    m.id === 'item-samosa' ? { ...m, isAvailable: false } : m,
  );

  assert.equal(
    validateOrderCheckout({ cartItems: [], tableId: 'T-01', isOpen: true, menuItems: db.menuItems })
      .valid,
    false,
  );
  assert.equal(
    validateOrderCheckout({
      cartItems: [{ menuItemId: 'item-samosa', quantity: 1, note: '' }],
      tableId: 'T-01',
      isOpen: false,
      menuItems: db.menuItems,
    }).valid,
    false,
  );
  assert.equal(
    validateOrderCheckout({
      cartItems: [{ menuItemId: 'item-samosa', quantity: 1, note: '' }],
      tableId: '',
      isOpen: true,
      menuItems: db.menuItems,
    }).valid,
    false,
  );
  assert.equal(
    validateOrderCheckout({
      cartItems: [{ menuItemId: 'item-samosa', quantity: 1, note: '' }],
      tableId: 'T-01',
      isOpen: true,
      menuItems: soldOutMenu,
    }).valid,
    false,
  );
  assert.equal(
    validateOrderCheckout({
      cartItems: [{ menuItemId: 'item-samosa', quantity: 2, note: 'Extra chutney' }],
      tableId: 'T-04',
      isOpen: true,
      menuItems: db.menuItems,
      tables: db.tables,
    }).valid,
    true,
  );
  const tablesWithInactive = db.tables.map((t) =>
    t.id === 'T-04' ? { ...t, isActive: false } : t,
  );
  assert.equal(
    validateOrderCheckout({
      cartItems: [{ menuItemId: 'item-samosa', quantity: 1, note: '' }],
      tableId: 'T-04',
      isOpen: true,
      menuItems: db.menuItems,
      tables: tablesWithInactive,
    }).valid,
    false,
  );
  assert.equal(
    validateOrderCheckout({
      cartItems: [{ menuItemId: 'item-samosa', quantity: 1, note: '' }],
      tableId: 'T-99',
      isOpen: true,
      menuItems: db.menuItems,
      tables: db.tables,
    }).valid,
    false,
  );
  assert.equal(
    validateOrderCheckout({
      cartItems: [{ menuItemId: 'item-samosa', quantity: 1, note: '' }],
      tableId: 'COUNTER',
      isOpen: true,
      menuItems: db.menuItems,
      tables: db.tables,
    }).valid,
    true,
  );
});

test('validateMenuItem rejects empty name and non-positive prices', () => {
  assert.equal(validateMenuItem({ name: '', category: 'Snacks', price: 20 }).valid, false);
  assert.equal(validateMenuItem({ name: 'Cutlet', category: 'Snacks', price: -5 }).valid, false);
  assert.equal(validateMenuItem({ name: 'Cutlet', category: 'Snacks', price: 0 }).valid, false);
  assert.equal(validateMenuItem({ name: 'Cutlet', category: 'Snacks', price: 35 }).valid, true);
});

test('validateTableInput prevents duplicate IDs on create and accepts valid table', () => {
  const db = createSeedDatabase();
  assert.equal(validateTableInput('T-01', 'Duplicate', 4, db.tables, false).valid, false);
  assert.equal(validateTableInput('T-01', 'Updated Label', 6, db.tables, true).valid, true);
  assert.equal(validateTableInput('T-11', 'New Terrace', 4, db.tables, false).valid, true);
});

test('calculateAnalytics excludes cancelled orders and splits UPI vs CASH', () => {
  const now = new Date('2026-12-18T14:00:00.000Z');
  const orders: Order[] = [
    {
      id: '1',
      tokenNumber: 'OU-1001',
      tableId: 'T-01',
      items: [{ menuItemId: 'item-samosa', name: 'Samosa', price: 30, quantity: 2, note: '' }],
      subtotal: 60,
      total: 60,
      paymentMethod: 'UPI',
      paymentStatus: 'PAID',
      status: 'COMPLETED',
      createdAt: '2026-12-18T12:15:00.000Z',
      updatedAt: '2026-12-18T12:25:00.000Z',
    },
    {
      id: '2',
      tokenNumber: 'OU-1002',
      tableId: 'T-02',
      items: [{ menuItemId: 'item-samosa', name: 'Samosa', price: 30, quantity: 1, note: '' }],
      subtotal: 30,
      total: 30,
      paymentMethod: 'CASH',
      paymentStatus: 'UNPAID',
      status: 'PENDING',
      createdAt: '2026-12-18T13:05:00.000Z',
      updatedAt: '2026-12-18T13:05:00.000Z',
    },
    {
      id: '3',
      tokenNumber: 'OU-1003',
      tableId: 'T-03',
      items: [{ menuItemId: 'item-chai', name: 'Chai', price: 15, quantity: 4, note: '' }],
      subtotal: 60,
      total: 60,
      paymentMethod: 'CASH',
      paymentStatus: 'UNPAID',
      status: 'CANCELLED',
      createdAt: '2026-12-18T13:20:00.000Z',
      updatedAt: '2026-12-18T13:25:00.000Z',
    },
  ];

  const stats = calculateAnalytics(orders, 'today', now);
  assert.equal(stats.totalRevenue, 90);
  assert.equal(stats.totalOrders, 2);
  assert.equal(stats.cancelledOrders, 1);
  assert.equal(stats.pendingPaymentsCount, 1);
  assert.equal(stats.averageOrderValue, 45);
  assert.equal(stats.paymentSplit[0].revenue, 60);
  assert.equal(stats.paymentSplit[1].revenue, 30);
  assert.equal(stats.topItems[0].name, 'Samosa');
  assert.equal(stats.topItems[0].quantity, 3);
});

test('filterMenuItems and filterOrders filter accurately', () => {
  const db = createSeedDatabase();
  const cheeseMaggiMatches = filterMenuItems(db.menuItems, { search: 'cheese maggi' });
  assert.equal(cheeseMaggiMatches.length, 1);
  assert.equal(cheeseMaggiMatches[0].id, 'item-veg-maggi');
  const maggiCategoryMatches = filterMenuItems(db.menuItems, { search: 'maggi' });
  assert.equal(maggiCategoryMatches.length, 3);

  const pendingOrders = filterOrders(db.orders, { status: 'PENDING' });
  assert.equal(pendingOrders.length, 1);
  assert.equal(pendingOrders[0].tokenNumber, 'OU-1006');
});

test('sanitizeCsvCell escapes quotes and neutralizes formulas', () => {
  assert.equal(sanitizeCsvCell('=SUM(A1:A2)'), `"'=SUM(A1:A2)"`);
  assert.equal(sanitizeCsvCell('Hello "World"'), '"Hello ""World"""');
  const csv = formatOrdersCsv([createSeedDatabase().orders[0]]);
  assert.match(csv, /^"Token","Date & Time"/);
  assert.match(csv, /"OU-1001"/);
});

test('parseRouteState handles query params and view paths cleanly', () => {
  const db = createSeedDatabase();
  assert.deepEqual(parseRouteState('/', '?table=T-04', db.tables), {
    view: 'customer',
    tableId: 'T-04',
  });
  assert.deepEqual(parseRouteState('/staff', '', db.tables), {
    view: 'staff',
    tableId: '',
  });
  assert.deepEqual(parseRouteState('/', '?view=admin', db.tables), {
    view: 'admin',
    tableId: '',
  });
  assert.equal(
    buildTableQrUrl('https://ou-canteen.app/', 'T-04'),
    'https://ou-canteen.app/?table=T-04',
  );
  assert.equal(
    formatElapsedTime('2026-12-18T12:00:00.000Z', new Date('2026-12-18T12:04:09.000Z').getTime()),
    '4m 09s',
  );
  assert.equal(
    buildOrderItemsFromCart([{ menuItemId: 'item-chai', quantity: 2, note: 'Hot' }], db.menuItems)
      .length,
    1,
  );
});
