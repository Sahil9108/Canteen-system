import type { CanteenDatabase, CanteenTable, MenuItem, Order, SiteSettings } from '../types';

export const COUNTER_PICKUP_ID = 'COUNTER';

export const DEFAULT_CATEGORIES: string[] = [
  'Snacks',
  'Maggi & Fast Food',
  'Meals',
  'Beverages',
];

export const SEED_SETTINGS: SiteSettings = {
  canteenName: 'OU Campus Canteen',
  campusLocation: 'Oriental University, Indore · Sanwer Road, Gate No. 1, Jakhya',
  announcementBanner: 'Mid-Sem Fast Track: Scan, order from your table, and skip the counter queue.',
  isOpen: true,
  openHours: '8:00 AM – 6:30 PM (Mon – Sat)',
  upiId: 'oucanteen.indore@upi',
  staffPin: '1234',
};

export const SEED_MENU_ITEMS: MenuItem[] = [
  {
    id: 'item-samosa',
    name: 'Samosa (2 pcs)',
    category: 'Snacks',
    price: 30,
    description: 'Crispy flaky pastry stuffed with spiced potatoes and peas, served with mint and tamarind chutneys.',
    isVeg: true,
    isAvailable: true,
    imageUrl: './src/assets/images/food_samosa_1797664587668.jpg',
  },
  {
    id: 'item-veg-maggi',
    name: 'Veg Cheese Maggi',
    category: 'Maggi & Fast Food',
    price: 60,
    description: 'Classic canteen Maggi tossed with crunchy capsicum, sweet corn, masala spice, and melted cheese.',
    isVeg: true,
    isAvailable: true,
    imageUrl: './src/assets/images/food_veg_cheese_maggi_1797664589307.jpg',
  },
  {
    id: 'item-chai',
    name: 'Masala Chai',
    category: 'Beverages',
    price: 15,
    description: 'Freshly brewed cutting chai infused with crushed green cardamom, ginger, and aromatic whole spices.',
    isVeg: true,
    isAvailable: true,
    imageUrl: './src/assets/images/food_masala_chai_1797664587441.jpg',
  },
  {
    id: 'item-chole-bhature',
    name: 'Chole Bhature',
    category: 'Meals',
    price: 70,
    description: 'Two puffy golden bhature paired with slow-cooked Amritsari chole, pickled onions, and green chillies.',
    isVeg: true,
    isAvailable: true,
    imageUrl: './src/assets/images/food_chole_bhature_1797664587481.jpg',
  },
  {
    id: 'item-paneer-roll',
    name: 'Paneer Roll',
    category: 'Maggi & Fast Food',
    price: 80,
    description: 'Flaky lachha paratha wrapped around smoky spiced paneer tikka, crunchy peppers, onions, and mint dip.',
    isVeg: true,
    isAvailable: true,
    imageUrl: './src/assets/images/food_paneer_roll_1797664590819.jpg',
  },
  {
    id: 'item-cold-coffee',
    name: 'Cold Coffee',
    category: 'Beverages',
    price: 50,
    description: 'Thick, frothy cafe-style iced coffee blended with chilled milk, chocolate drizzle, and cocoa dusting.',
    isVeg: true,
    isAvailable: true,
    imageUrl: './src/assets/images/food_cold_coffee_1797664590256.jpg',
  },
  {
    id: 'item-poha',
    name: 'Aloo Poha with Sev',
    category: 'Snacks',
    price: 25,
    description: 'Indore-style steamed flattened rice tempered with mustard seeds, curry leaves, Ratlami sev, and lemon.',
    isVeg: true,
    isAvailable: true,
    imageUrl: '',
  },
  {
    id: 'item-sandwich',
    name: 'Veg Grilled Sandwich',
    category: 'Maggi & Fast Food',
    price: 55,
    description: 'Crispy buttered jumbo bread loaded with spiced potato, tomato, cucumber, green chutney, and cheese.',
    isVeg: true,
    isAvailable: true,
    imageUrl: '',
  },
  {
    id: 'item-thali',
    name: 'Regular Veg Thali',
    category: 'Meals',
    price: 90,
    description: 'Complete student meal with seasonal sabzi, dal tadka, jeera rice, 4 tawa rotis, salad, and pickle.',
    isVeg: true,
    isAvailable: true,
    imageUrl: '',
  },
  {
    id: 'item-lime-soda',
    name: 'Fresh Lime Soda',
    category: 'Beverages',
    price: 30,
    description: 'Sparkling chilled lime soda balanced with rock salt and roasted cumin (sweet, salted, or mixed).',
    isVeg: true,
    isAvailable: true,
    imageUrl: '',
  },
];

export const SEED_TABLES: CanteenTable[] = [
  { id: 'T-01', label: 'Table 01 - Window', capacity: 4, isActive: true },
  { id: 'T-02', label: 'Table 02 - Window', capacity: 4, isActive: true },
  { id: 'T-03', label: 'Table 03 - Courtyard', capacity: 6, isActive: true },
  { id: 'T-04', label: 'Table 04 - Main Hall', capacity: 4, isActive: true },
  { id: 'T-05', label: 'Table 05 - Main Hall', capacity: 4, isActive: true },
  { id: 'T-06', label: 'Table 06 - Near Stage', capacity: 6, isActive: true },
  { id: 'T-07', label: 'Table 07 - Corner Booth', capacity: 2, isActive: true },
  { id: 'T-08', label: 'Table 08 - Corner Booth', capacity: 2, isActive: true },
  { id: 'T-09', label: 'Table 09 - East Wing', capacity: 4, isActive: true },
  { id: 'T-10', label: 'Table 10 - Group Bench', capacity: 8, isActive: true },
];

function hoursAgo(hours: number, minutes = 0): string {
  const date = new Date();
  date.setHours(date.getHours() - hours, date.getMinutes() - minutes, 0, 0);
  return date.toISOString();
}

export function createSeedOrders(): Order[] {
  return [
    {
      id: 'ord-1001',
      tokenNumber: 'OU-1001',
      tableId: 'T-02',
      items: [
        { menuItemId: 'item-poha', name: 'Aloo Poha with Sev', price: 25, quantity: 2, note: 'Extra sev' },
        { menuItemId: 'item-chai', name: 'Masala Chai', price: 15, quantity: 2, note: 'Less sugar' },
      ],
      subtotal: 80,
      total: 80,
      paymentMethod: 'UPI',
      paymentStatus: 'PAID',
      status: 'COMPLETED',
      customerName: 'Rohan Sharma (CSE-3B)',
      createdAt: hoursAgo(4, 15),
      updatedAt: hoursAgo(4, 2),
    },
    {
      id: 'ord-1002',
      tokenNumber: 'OU-1002',
      tableId: 'T-05',
      items: [
        { menuItemId: 'item-chole-bhature', name: 'Chole Bhature', price: 70, quantity: 2, note: 'Extra onion' },
        { menuItemId: 'item-lime-soda', name: 'Fresh Lime Soda', price: 30, quantity: 2, note: 'Sweet & salted' },
      ],
      subtotal: 200,
      total: 200,
      paymentMethod: 'UPI',
      paymentStatus: 'PAID',
      status: 'COMPLETED',
      customerName: 'Ananya Verma',
      createdAt: hoursAgo(3, 5),
      updatedAt: hoursAgo(2, 48),
    },
    {
      id: 'ord-1003',
      tokenNumber: 'OU-1003',
      tableId: 'T-08',
      items: [
        { menuItemId: 'item-thali', name: 'Regular Veg Thali', price: 90, quantity: 1, note: 'No pickle' },
        { menuItemId: 'item-cold-coffee', name: 'Cold Coffee', price: 50, quantity: 1, note: '' },
      ],
      subtotal: 140,
      total: 140,
      paymentMethod: 'CASH',
      paymentStatus: 'PAID',
      status: 'COMPLETED',
      createdAt: hoursAgo(2, 10),
      updatedAt: hoursAgo(1, 52),
    },
    {
      id: 'ord-1004',
      tokenNumber: 'OU-1004',
      tableId: 'T-03',
      items: [
        { menuItemId: 'item-paneer-roll', name: 'Paneer Roll', price: 80, quantity: 2, note: 'Spicy chutney' },
        { menuItemId: 'item-cold-coffee', name: 'Cold Coffee', price: 50, quantity: 1, note: '' },
      ],
      subtotal: 210,
      total: 210,
      paymentMethod: 'UPI',
      paymentStatus: 'PAID',
      status: 'PROCESSING',
      customerName: 'Kabir Patel (MBA)',
      customerNote: 'Please pack one roll to go',
      createdAt: hoursAgo(0, 14),
      updatedAt: hoursAgo(0, 9),
    },
    {
      id: 'ord-1005',
      tokenNumber: 'OU-1005',
      tableId: 'T-04',
      items: [
        { menuItemId: 'item-veg-maggi', name: 'Veg Cheese Maggi', price: 60, quantity: 2, note: 'Slightly soupy' },
        { menuItemId: 'item-samosa', name: 'Samosa (2 pcs)', price: 30, quantity: 1, note: '' },
      ],
      subtotal: 150,
      total: 150,
      paymentMethod: 'CASH',
      paymentStatus: 'UNPAID',
      status: 'PROCESSING',
      createdAt: hoursAgo(0, 10),
      updatedAt: hoursAgo(0, 5),
    },
    {
      id: 'ord-1006',
      tokenNumber: 'OU-1006',
      tableId: 'T-01',
      items: [
        { menuItemId: 'item-sandwich', name: 'Veg Grilled Sandwich', price: 55, quantity: 1, note: 'No onion' },
        { menuItemId: 'item-chai', name: 'Masala Chai', price: 15, quantity: 2, note: 'Strong kadak' },
      ],
      subtotal: 85,
      total: 85,
      paymentMethod: 'UPI',
      paymentStatus: 'UNPAID',
      status: 'PENDING',
      customerName: 'Meera Joshi (EC-2A)',
      customerNote: 'Deliver quickly before next lecture',
      createdAt: hoursAgo(0, 3),
      updatedAt: hoursAgo(0, 3),
    },
  ];
}

export function createSeedDatabase(): CanteenDatabase {
  return {
    version: 1,
    categories: [...DEFAULT_CATEGORIES],
    menuItems: SEED_MENU_ITEMS.map((item) => ({ ...item })),
    tables: SEED_TABLES.map((table) => ({ ...table })),
    orders: createSeedOrders(),
    settings: { ...SEED_SETTINGS },
  };
}
