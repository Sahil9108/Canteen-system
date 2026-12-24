import { useMemo, useState } from 'react';
import {
  AlertCircle,
  Clock,
  MapPin,
  Minus,
  Plus,
  ReceiptText,
  Search,
  ShoppingBag,
  X,
} from 'lucide-react';
import { useCanteen } from '../../context/CanteenContext';
import { COUNTER_PICKUP_ID } from '../../data/seedData';
import {
  buildOrderItemsFromCart,
  calculateOrderTotals,
  filterMenuItems,
  formatINR,
  getTableShortBadge,
} from '../../utils/canteenLogic';
import { FoodVisual } from '../shared/FoodVisual';
import { VegIndicator } from '../shared/VegIndicator';
import { OrderStatusBadge } from '../shared/StatusBadge';
import { CartDrawer } from './CartDrawer';
import { OrderTrackerModal } from './OrderTrackerModal';

export function CustomerView({ showTopSwitcher = true }: { showTopSwitcher?: boolean }) {
  const {
    db,
    dataLoading,
    setView,
    cart,
    selectedTableId,
    setSelectedTableId,
    addToCart,
    updateCartQuantity,
    activeOrder,
  } = useCanteen();

  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [dietFilter, setDietFilter] = useState<'ALL' | 'VEG' | 'NON_VEG'>('ALL');
  const [bannerDismissed, setBannerDismissed] = useState(false);
  const [cartOpen, setCartOpen] = useState(false);
  const [trackerOpen, setTrackerOpen] = useState(false);

  const activeTables = useMemo(() => db.tables.filter((t) => t.isActive), [db.tables]);

  const filteredItems = useMemo(
    () =>
      filterMenuItems(db.menuItems, {
        search,
        category: selectedCategory,
        diet: dietFilter,
      }),
    [db.menuItems, dietFilter, search, selectedCategory],
  );

  const cartTotals = useMemo(() => {
    const orderItems = buildOrderItemsFromCart(cart, db.menuItems);
    return calculateOrderTotals(orderItems);
  }, [cart, db.menuItems]);

  const cartQtyMap = useMemo(() => {
    const map = new Map<string, number>();
    for (const item of cart) {
      map.set(item.menuItemId, item.quantity);
    }
    return map;
  }, [cart]);

  const hasNonVegItems = useMemo(
    () => db.menuItems.some((item) => !item.isVeg),
    [db.menuItems],
  );

  const handleResetFilters = () => {
    setSearch('');
    setSelectedCategory('ALL');
    setDietFilter('ALL');
  };

  return (
    <div className={`${showTopSwitcher ? 'min-h-[calc(100vh-2.5rem)]' : 'min-h-screen'} bg-[#F8FAFC] pb-24 md:pb-12`}>
      {/* Slim announcement banner (max 1 slim banner) */}
      {!db.settings.isOpen ? (
        <div className="bg-red-700 text-white px-4 py-2 text-xs font-medium flex items-center justify-center gap-2 text-center">
          <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Canteen is currently closed ({db.settings.openHours}). You can browse the menu.</span>
        </div>
      ) : (
        db.settings.announcementBanner &&
        !bannerDismissed && (
          <div className="bg-[#FFF7ED] border-b border-[#FED7AA] text-[#9A3412] px-4 py-2 text-xs font-medium flex items-center justify-center gap-3">
            <span className="text-center truncate">{db.settings.announcementBanner}</span>
            <button
              type="button"
              onClick={() => setBannerDismissed(true)}
              aria-label="Dismiss announcement"
              className="p-0.5 text-[#9A3412]/70 hover:text-[#9A3412] shrink-0 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )
      )}

      {/* Clean 3-Zone Top Header */}
      <header className={`sticky ${showTopSwitcher ? 'top-10' : 'top-0'} z-30 bg-white/95 backdrop-blur-md border-b border-slate-200`}>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-4 sm:gap-8">
          {/* Zone 1: Single-line wordmark */}
          <a
            href="#menu"
            onClick={(e) => {
              e.preventDefault();
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="text-lg font-extrabold tracking-tight text-[#1E293B] whitespace-nowrap shrink-0 font-display"
          >
            {db.settings.canteenName}
          </a>

          {/* Zone 2: Clean single-line links */}
          <nav
            aria-label="Customer quick links"
            className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600"
          >
            <a
              href="#menu-grid"
              className="hover:text-[#1E293B] transition-colors whitespace-nowrap shrink-0"
            >
              Menu
            </a>
            {activeOrder && (
              <button
                type="button"
                onClick={() => setTrackerOpen(true)}
                className="hover:text-[#1E293B] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Track {activeOrder.tokenNumber}
              </button>
            )}
            <span className="text-slate-400 whitespace-nowrap shrink-0">
              {selectedTableId ? getTableShortBadge(selectedTableId) : 'No table selected'}
            </span>
          </nav>

          {/* Zone 3: 1 primary action */}
          <button
            type="button"
            onClick={() => setCartOpen(true)}
            aria-label={`Open cart (${cartTotals.itemCount} items)`}
            className="h-9 px-3.5 rounded-lg bg-[#EA580C] hover:bg-[#C2410C] text-white text-xs sm:text-sm font-semibold flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ShoppingBag className="w-4 h-4" aria-hidden="true" />
            <span>Cart</span>
            {cartTotals.itemCount > 0 && (
              <span className="font-mono tabular-nums bg-white/20 px-1.5 py-0.5 rounded text-[11px]">
                {cartTotals.itemCount} · {formatINR(cartTotals.total)}
              </span>
            )}
          </button>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 pt-5 sm:pt-7 space-y-6">
        {/* Welcome & Table Detection Strip */}
        <section className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-5 border-b border-slate-200">
          <div className="space-y-1.5 max-w-3xl">
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#1E293B] [text-wrap:balance]">
              Fresh campus bites, delivered straight to your table.
            </h1>
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs sm:text-sm text-slate-600">
              <span className="inline-flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5 text-[#EA580C] shrink-0" aria-hidden="true" />
                {db.settings.campusLocation}
              </span>
              <span aria-hidden="true" className="hidden sm:inline text-slate-300">
                ·
              </span>
              <span className="inline-flex items-center gap-1 whitespace-nowrap">
                <Clock className="w-3.5 h-3.5 text-slate-400 shrink-0" aria-hidden="true" />
                {db.settings.openHours}
              </span>
              <span aria-hidden="true" className="hidden lg:inline text-slate-300">
                ·
              </span>
              <span
                className={`whitespace-nowrap ${
                  db.settings.isOpen ? 'text-emerald-700 font-semibold' : 'text-red-700 font-semibold'
                }`}
              >
                {db.settings.isOpen ? 'Open for ordering' : 'Currently closed'}
              </span>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 shrink-0">
            <div className="flex items-center gap-2">
              <label
                htmlFor="customer-table-picker"
                className="text-xs font-semibold text-slate-600 whitespace-nowrap"
              >
                Table:
              </label>
              <select
                id="customer-table-picker"
                value={selectedTableId}
                onChange={(e) => setSelectedTableId(e.target.value)}
                className="flex-1 sm:flex-initial h-11 sm:h-10 sm:min-w-[190px] px-3 rounded-lg border border-slate-300 bg-white text-sm font-semibold text-[#1E293B] focus:outline-none focus:ring-2 focus:ring-[#EA580C]/40 focus:border-[#EA580C]"
              >
                <option value="">Select Table / Pickup</option>
                {activeTables.map((table) => (
                  <option key={table.id} value={table.id}>
                    {table.label}
                  </option>
                ))}
                <option value={COUNTER_PICKUP_ID}>Counter Pickup</option>
              </select>
            </div>

            {activeOrder && (
              <button
                type="button"
                onClick={() => setTrackerOpen(true)}
                className="hidden sm:flex h-10 px-3.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-sm font-semibold text-[#1E293B] items-center justify-center gap-2 whitespace-nowrap cursor-pointer"
              >
                <ReceiptText className="w-4 h-4 text-[#EA580C]" aria-hidden="true" />
                <span className="font-mono tabular-nums">{activeOrder.tokenNumber}</span>
                <OrderStatusBadge status={activeOrder.status} />
              </button>
            )}
          </div>
        </section>

        {/* Active Order Banner (Mobile-only single crisp tracker entry) */}
        {activeOrder && activeOrder.status !== 'COMPLETED' && activeOrder.status !== 'CANCELLED' && (
          <button
            type="button"
            onClick={() => setTrackerOpen(true)}
            className="w-full p-3.5 rounded-xl bg-[#1E293B] text-white flex items-center justify-between gap-3 text-left hover:bg-slate-800 transition-colors cursor-pointer sm:hidden"
          >
            <div className="min-w-0">
              <p className="text-xs text-slate-300">Active order</p>
              <p className="text-sm font-bold font-mono tabular-nums">
                {activeOrder.tokenNumber} · {getTableShortBadge(activeOrder.tableId)}
              </p>
            </div>
            <OrderStatusBadge status={activeOrder.status} variant="dark" />
          </button>
        )}

        {/* Filter & Search Bar */}
        <section className="space-y-3" aria-label="Menu filters">
          <div className="flex flex-col sm:flex-row sm:items-center gap-3">
            <div className="relative flex-1 max-w-md">
              <Search
                className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search samosa, Maggi, cold coffee..."
                aria-label="Search menu items"
                className="w-full h-11 pl-10 pr-4 rounded-xl border border-slate-200 bg-white text-sm text-[#1E293B] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#EA580C]/30 focus:border-[#EA580C]"
              />
            </div>

            <div
              role="group"
              aria-label="Dietary filter"
              className="inline-flex items-center p-1 bg-slate-200/70 rounded-lg self-start"
            >
              {(
                [
                  { id: 'ALL', label: 'All' },
                  { id: 'VEG', label: 'Veg' },
                  ...(hasNonVegItems ? [{ id: 'NON_VEG' as const, label: 'Non-Veg' }] : []),
                ] satisfies Array<{ id: 'ALL' | 'VEG' | 'NON_VEG'; label: string }>
              ).map((option) => (
                <button
                  key={option.id}
                  type="button"
                  onClick={() => setDietFilter(option.id)}
                  className={`h-8 px-3 rounded-md text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                    dietFilter === option.id
                      ? 'bg-white text-[#1E293B] shadow-xs'
                      : 'text-slate-600 hover:text-[#1E293B]'
                  }`}
                >
                  {option.label}
                </button>
              ))}
            </div>
          </div>

          {/* Category Tabs */}
          <div
            role="tablist"
            aria-label="Menu categories"
            className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={selectedCategory === 'ALL'}
              onClick={() => setSelectedCategory('ALL')}
              className={`h-9 px-4 rounded-lg text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                selectedCategory === 'ALL'
                  ? 'bg-[#1E293B] text-white'
                  : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
              }`}
            >
              All Items
            </button>
            {db.categories.map((category) => (
              <button
                key={category}
                type="button"
                role="tab"
                aria-selected={selectedCategory === category}
                onClick={() => setSelectedCategory(category)}
                className={`h-9 px-4 rounded-lg text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  selectedCategory === category
                    ? 'bg-[#1E293B] text-white'
                    : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
                }`}
              >
                {category}
              </button>
            ))}
          </div>
        </section>

        {/* Menu Grid */}
        <section id="menu-grid" aria-label="Menu items">
          {dataLoading ? (
            <div className="py-16 text-center bg-white rounded-2xl border border-slate-200">
              <p className="text-sm font-medium text-slate-600">Loading live menu…</p>
            </div>
          ) : db.menuItems.length === 0 ? (
            <div className="py-16 px-4 text-center bg-white rounded-2xl border border-slate-200">
              <h2 className="text-base font-bold text-[#1E293B]">Menu not set up yet</h2>
              <p className="text-sm text-slate-500 mt-1 max-w-md mx-auto">
                The live Firestore database is ready. Sign in to the Admin Dashboard to load the
                starter menu and QR tables or add your own items.
              </p>
              <button
                type="button"
                onClick={() => setView('admin')}
                className="mt-4 px-4 py-2 rounded-lg bg-[#EA580C] text-white text-xs font-bold hover:bg-[#C2410C] cursor-pointer"
              >
                Open Admin Dashboard
              </button>
            </div>
          ) : filteredItems.length === 0 ? (
            <div className="py-16 text-center bg-white rounded-2xl border border-slate-200">
              <h2 className="text-base font-bold text-[#1E293B]">No matching dishes found</h2>
              <p className="text-sm text-slate-500 mt-1">
                Try clearing your search term or switching categories.
              </p>
              <button
                type="button"
                onClick={handleResetFilters}
                className="mt-4 px-4 py-2 rounded-lg bg-[#1E293B] text-white text-xs font-semibold hover:bg-slate-800 cursor-pointer"
              >
                Reset Filters
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 sm:gap-6">
              {filteredItems.map((item) => {
                const qty = cartQtyMap.get(item.id) ?? 0;
                const soldOut = !item.isAvailable;

                return (
                  <article
                    key={item.id}
                    className={`bg-white rounded-2xl border border-slate-200 overflow-hidden flex flex-col transition-transform duration-150 ${
                      soldOut ? 'opacity-70' : 'hover:-translate-y-0.5 hover:shadow-md'
                    }`}
                  >
                    <div className="aspect-[4/3] w-full overflow-hidden bg-slate-100 relative">
                      <FoodVisual item={item} />
                      {soldOut && (
                        <div className="absolute inset-0 bg-slate-900/55 flex items-center justify-center">
                          <span className="px-3 py-1 bg-white text-slate-900 text-xs font-bold rounded-md">
                            Sold Out
                          </span>
                        </div>
                      )}
                    </div>

                    <div className="p-4 flex-1 flex flex-col">
                      <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                        <span className="truncate">{item.category}</span>
                        <span className="inline-flex items-center gap-1.5 shrink-0">
                          <VegIndicator isVeg={item.isVeg} />
                          <span>{item.isVeg ? 'Veg' : 'Non-Veg'}</span>
                        </span>
                      </div>

                      <h2 className="mt-1.5 text-base font-bold text-[#1E293B] leading-snug">
                        {item.name}
                      </h2>

                      <p className="mt-1 text-xs sm:text-sm text-slate-500 line-clamp-2 flex-1">
                        {item.description}
                      </p>

                      <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between gap-3">
                        <span className="text-lg font-extrabold font-mono text-[#1E293B] tabular-nums">
                          {formatINR(item.price)}
                        </span>

                        {soldOut ? (
                          <span className="text-xs font-semibold text-red-600 px-3 py-2">
                            Unavailable
                          </span>
                        ) : qty > 0 ? (
                          <div className="inline-flex items-center bg-[#EA580C] text-white rounded-lg overflow-hidden h-10">
                            <button
                              type="button"
                              onClick={() => updateCartQuantity(item.id, -1)}
                              aria-label={`Remove one ${item.name}`}
                              className="w-10 h-10 flex items-center justify-center hover:bg-[#C2410C] cursor-pointer"
                            >
                              <Minus className="w-4 h-4" />
                            </button>
                            <span className="w-7 text-center text-sm font-bold tabular-nums">
                              {qty}
                            </span>
                            <button
                              type="button"
                              onClick={() => addToCart(item.id)}
                              aria-label={`Add one more ${item.name}`}
                              className="w-10 h-10 flex items-center justify-center hover:bg-[#C2410C] cursor-pointer"
                            >
                              <Plus className="w-4 h-4" />
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            disabled={!db.settings.isOpen}
                            onClick={() => addToCart(item.id)}
                            aria-label={`Add ${item.name} to cart`}
                            className="h-10 px-4 rounded-lg bg-[#FFF7ED] hover:bg-[#EA580C] text-[#EA580C] hover:text-white border border-[#FED7AA] hover:border-[#EA580C] disabled:opacity-50 disabled:cursor-not-allowed text-sm font-bold transition-colors whitespace-nowrap cursor-pointer"
                          >
                            Add
                          </button>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </main>

      {/* Quiet Footer */}
      <footer className="max-w-7xl mx-auto px-4 sm:px-6 mt-12 pt-6 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500">
        <span>{db.settings.canteenName} · Oriental University, Indore</span>
        <span>Zero-login table ordering · Pay via UPI or Cash</span>
      </footer>

      {/* Mobile Sticky Bottom Cart Bar (compact <= 56px) */}
      {cartTotals.itemCount > 0 && (
        <div className="fixed bottom-0 left-0 right-0 z-40 p-3 bg-gradient-to-t from-[#F8FAFC] via-[#F8FAFC] to-transparent md:hidden">
          <button
            type="button"
            onClick={() => setCartOpen(true)}
            className="w-full h-12 px-4 rounded-xl bg-[#EA580C] hover:bg-[#C2410C] text-white shadow-lg flex items-center justify-between font-bold text-sm cursor-pointer"
          >
            <span className="tabular-nums">
              {cartTotals.itemCount} {cartTotals.itemCount === 1 ? 'item' : 'items'} ·{' '}
              {formatINR(cartTotals.total)}
            </span>
            <span className="inline-flex items-center gap-1.5">
              View Cart
              <ShoppingBag className="w-4 h-4" />
            </span>
          </button>
        </div>
      )}

      <CartDrawer
        open={cartOpen}
        onClose={() => setCartOpen(false)}
        onOrderPlaced={() => {
          setCartOpen(false);
          setTrackerOpen(true);
        }}
      />

      <OrderTrackerModal
        order={activeOrder}
        open={trackerOpen}
        onClose={() => setTrackerOpen(false)}
        onOrderMore={() => setTrackerOpen(false)}
      />
    </div>
  );
}
