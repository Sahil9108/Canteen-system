import { useMemo, useState } from 'react';
import {
  AlertCircle,
  Check,
  Copy,
  Minus,
  Plus,
  QrCode,
  ShoppingBag,
  Trash2,
  X,
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { useCanteen } from '../../context/CanteenContext';
import type { PaymentMethod } from '../../types';
import { COUNTER_PICKUP_ID } from '../../data/seedData';
import {
  buildOrderItemsFromCart,
  calculateOrderTotals,
  formatINR,
  getTableDisplayLabel,
  validateOrderCheckout,
} from '../../utils/canteenLogic';
import { FoodVisual } from '../shared/FoodVisual';
import { VegIndicator } from '../shared/VegIndicator';

interface CartDrawerProps {
  open: boolean;
  onClose: () => void;
  onOrderPlaced: (orderId: string) => void;
}

export function CartDrawer({ open, onClose, onOrderPlaced }: CartDrawerProps) {
  const {
    db,
    cart,
    selectedTableId,
    setSelectedTableId,
    updateCartQuantity,
    updateCartNote,
    removeFromCart,
    clearCart,
    placeOrder,
    pushToast,
  } = useCanteen();

  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('UPI');
  const [customerName, setCustomerName] = useState('');
  const [customerNote, setCustomerNote] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [copiedUpi, setCopiedUpi] = useState(false);

  const detailedItems = useMemo(() => {
    const byId = new Map(db.menuItems.map((item) => [item.id, item]));
    return cart
      .map((entry) => {
        const menuItem = byId.get(entry.menuItemId);
        if (!menuItem) return null;
        return { ...entry, menuItem };
      })
      .filter((entry): entry is NonNullable<typeof entry> => entry !== null);
  }, [cart, db.menuItems]);

  const totals = useMemo(() => {
    const orderItems = buildOrderItemsFromCart(cart, db.menuItems);
    return calculateOrderTotals(orderItems);
  }, [cart, db.menuItems]);

  const activeTables = useMemo(() => db.tables.filter((t) => t.isActive), [db.tables]);

  if (!open) return null;

  const upiUri = `upi://pay?pa=${encodeURIComponent(db.settings.upiId)}&pn=${encodeURIComponent(
    db.settings.canteenName,
  )}&am=${totals.total}&cu=INR`;

  const handleCopyUpi = async () => {
    try {
      await navigator.clipboard.writeText(db.settings.upiId);
      setCopiedUpi(true);
      pushToast('UPI ID copied.', 'success');
      window.setTimeout(() => setCopiedUpi(false), 1800);
    } catch {
      pushToast(`UPI ID: ${db.settings.upiId}`, 'info');
    }
  };

  const handleCheckout = () => {
    setFormError(null);
    const validation = validateOrderCheckout({
      cartItems: cart,
      tableId: selectedTableId,
      isOpen: db.settings.isOpen,
      menuItems: db.menuItems,
      tables: db.tables,
    });
    if (!validation.valid) {
      const firstError = Object.values(validation.errors)[0];
      setFormError(firstError);
      return;
    }

    const order = placeOrder({
      tableId: selectedTableId,
      paymentMethod,
      customerName,
      customerNote,
    });

    if (order) {
      setCustomerName('');
      setCustomerNote('');
      setFormError(null);
      onOrderPlaced(order.id);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[60] flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label="Your order cart"
    >
      <button
        type="button"
        onClick={onClose}
        aria-label="Close cart overlay"
        className="absolute inset-0 bg-slate-950/50 backdrop-blur-[2px] animate-fade-in cursor-pointer"
      />

      <aside className="relative z-10 w-full max-w-md bg-white h-full flex flex-col shadow-2xl animate-slide-right">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 shrink-0">
          <div>
            <h2 className="text-lg font-bold text-[#1E293B] leading-tight">Your Order</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {totals.itemCount} {totals.itemCount === 1 ? 'item' : 'items'}
              {selectedTableId ? ` · ${getTableDisplayLabel(selectedTableId, db.tables)}` : ''}
            </p>
          </div>
          <div className="flex items-center gap-1">
            {detailedItems.length > 0 && (
              <button
                type="button"
                onClick={clearCart}
                className="text-xs font-medium text-slate-500 hover:text-red-600 px-2.5 py-1.5 rounded-md transition-colors cursor-pointer"
              >
                Clear
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close cart drawer"
              className="min-w-[40px] min-h-[40px] flex items-center justify-center text-slate-500 hover:text-slate-900 rounded-lg hover:bg-slate-100 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5">
          {!db.settings.isOpen && (
            <div className="flex items-start gap-2.5 p-3 rounded-lg bg-red-50 border border-red-200 text-red-800 text-sm">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>The canteen is currently closed. Ordering is temporarily paused.</span>
            </div>
          )}

          {detailedItems.length === 0 ? (
            <div className="py-16 text-center">
              <div className="w-14 h-14 mx-auto rounded-2xl bg-slate-100 flex items-center justify-center text-slate-400 mb-3">
                <ShoppingBag className="w-7 h-7" />
              </div>
              <h3 className="text-base font-semibold text-[#1E293B]">Your tray is empty</h3>
              <p className="text-sm text-slate-500 mt-1 max-w-[240px] mx-auto">
                Add snacks, Maggi, meals, or chilled drinks from the menu to start ordering.
              </p>
              <button
                type="button"
                onClick={onClose}
                className="mt-5 px-5 py-2.5 bg-[#EA580C] text-white text-sm font-semibold rounded-lg hover:bg-[#C2410C] transition-colors cursor-pointer"
              >
                Browse Menu
              </button>
            </div>
          ) : (
            <>
              {/* Table selection */}
              <div>
                <label
                  htmlFor="checkout-table-select"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  Serving Table / Pickup
                </label>
                <select
                  id="checkout-table-select"
                  value={selectedTableId}
                  onChange={(e) => {
                    setSelectedTableId(e.target.value);
                    setFormError(null);
                  }}
                  className="w-full h-11 px-3 rounded-lg border border-slate-300 bg-white text-sm font-medium text-[#1E293B] focus:outline-none focus:ring-2 focus:ring-[#EA580C]/40 focus:border-[#EA580C]"
                >
                  <option value="">Choose your table...</option>
                  {activeTables.map((table) => (
                    <option key={table.id} value={table.id}>
                      {table.label} ({table.id})
                    </option>
                  ))}
                  <option value={COUNTER_PICKUP_ID}>Counter Pickup (Takeaway)</option>
                </select>
              </div>

              {/* Cart items */}
              <div className="divide-y divide-slate-100 border-t border-b border-slate-100">
                {detailedItems.map(({ menuItem, quantity, note }) => (
                  <div key={menuItem.id} className="py-3.5 space-y-2.5">
                    <div className="flex items-start gap-3">
                      <div className="w-14 h-12 rounded-lg overflow-hidden shrink-0 bg-slate-100">
                        <FoodVisual item={menuItem} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-1.5">
                          <VegIndicator isVeg={menuItem.isVeg} />
                          <h3 className="text-sm font-semibold text-[#1E293B] truncate">
                            {menuItem.name}
                          </h3>
                        </div>
                        <div className="flex items-center gap-2 mt-0.5 text-xs text-slate-500 tabular-nums">
                          <span>{formatINR(menuItem.price)} each</span>
                          {!menuItem.isAvailable && (
                            <span className="font-semibold text-red-600">· Sold Out</span>
                          )}
                        </div>
                      </div>
                      <div className="flex flex-col items-end gap-1.5 shrink-0">
                        <span className="text-sm font-bold text-[#1E293B] tabular-nums">
                          {formatINR(menuItem.price * quantity)}
                        </span>
                        <div className="flex items-center border border-slate-200 rounded-md overflow-hidden bg-slate-50">
                          <button
                            type="button"
                            onClick={() =>
                              quantity === 1
                                ? removeFromCart(menuItem.id)
                                : updateCartQuantity(menuItem.id, -1)
                            }
                            aria-label={`Decrease quantity of ${menuItem.name}`}
                            className="w-8 h-8 flex items-center justify-center text-slate-600 hover:bg-slate-200 cursor-pointer"
                          >
                            {quantity === 1 ? (
                              <Trash2 className="w-3.5 h-3.5 text-red-500" />
                            ) : (
                              <Minus className="w-3.5 h-3.5" />
                            )}
                          </button>
                          <span className="w-7 text-center text-xs font-bold text-[#1E293B] tabular-nums">
                            {quantity}
                          </span>
                          <button
                            type="button"
                            disabled={!menuItem.isAvailable}
                            onClick={() => updateCartQuantity(menuItem.id, 1)}
                            aria-label={`Increase quantity of ${menuItem.name}`}
                            className="w-8 h-8 flex items-center justify-center text-[#EA580C] hover:bg-orange-50 disabled:opacity-40 cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>

                    <input
                      type="text"
                      value={note}
                      onChange={(e) => updateCartNote(menuItem.id, e.target.value)}
                      placeholder="Cooking note (e.g., Less spicy, No onion)"
                      aria-label={`Cooking note for ${menuItem.name}`}
                      maxLength={80}
                      className="w-full h-9 px-3 text-xs rounded-md border border-slate-200 bg-slate-50 text-slate-800 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#EA580C]/30 focus:border-[#EA580C]"
                    />
                  </div>
                ))}
              </div>

              {/* Optional student info */}
              <div className="space-y-3">
                <div>
                  <label
                    htmlFor="customer-name-input"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    Name / Roll No <span className="font-normal text-slate-400">(optional)</span>
                  </label>
                  <input
                    id="customer-name-input"
                    type="text"
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="e.g., Aman Verma · CSE-2A"
                    maxLength={60}
                    className="w-full h-10 px-3 rounded-lg border border-slate-200 text-sm text-[#1E293B] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#EA580C]/30 focus:border-[#EA580C]"
                  />
                </div>
                <div>
                  <label
                    htmlFor="customer-note-input"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    Order Note <span className="font-normal text-slate-400">(optional)</span>
                  </label>
                  <input
                    id="customer-note-input"
                    type="text"
                    value={customerNote}
                    onChange={(e) => setCustomerNote(e.target.value)}
                    placeholder="Any overall instruction for the kitchen"
                    maxLength={120}
                    className="w-full h-10 px-3 rounded-lg border border-slate-200 text-sm text-[#1E293B] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#EA580C]/30 focus:border-[#EA580C]"
                  />
                </div>
              </div>

              {/* Payment method */}
              <div>
                <p className="text-xs font-semibold text-slate-700 mb-2">Payment Method</p>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setPaymentMethod('UPI')}
                    className={`p-3 rounded-lg border text-left transition-colors cursor-pointer ${
                      paymentMethod === 'UPI'
                        ? 'border-[#EA580C] bg-[#FFF7ED] text-[#9A3412]'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <span className="block text-sm font-bold">UPI Payment</span>
                    <span className="block text-[11px] text-slate-500 mt-0.5">
                      Scan or pay at table
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setPaymentMethod('CASH')}
                    className={`p-3 rounded-lg border text-left transition-colors cursor-pointer ${
                      paymentMethod === 'CASH'
                        ? 'border-[#EA580C] bg-[#FFF7ED] text-[#9A3412]'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <span className="block text-sm font-bold">Cash on Pickup</span>
                    <span className="block text-[11px] text-slate-500 mt-0.5">
                      Pay at counter
                    </span>
                  </button>
                </div>

                {paymentMethod === 'UPI' && (
                  <div className="mt-3 p-3 rounded-lg bg-slate-50 border border-slate-200 flex items-center gap-3">
                    <div className="p-1.5 bg-white rounded-md border border-slate-200 shrink-0">
                      <QRCodeSVG value={upiUri} size={64} level="M" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1 text-[11px] font-medium text-slate-500">
                        <QrCode className="w-3 h-3" aria-hidden="true" />
                        <span>Pay {formatINR(totals.total)} via UPI</span>
                      </div>
                      <p className="font-mono text-xs font-semibold text-[#1E293B] truncate mt-0.5">
                        {db.settings.upiId}
                      </p>
                      <button
                        type="button"
                        onClick={handleCopyUpi}
                        className="mt-1.5 inline-flex items-center gap-1 text-xs font-semibold text-[#EA580C] hover:text-[#C2410C] cursor-pointer"
                      >
                        {copiedUpi ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                        <span>{copiedUpi ? 'Copied' : 'Copy UPI ID'}</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {formError && (
                <div
                  role="alert"
                  className="flex items-start gap-2 p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs font-medium"
                >
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{formError}</span>
                </div>
              )}
            </>
          )}
        </div>

        {/* Footer */}
        {detailedItems.length > 0 && (
          <div className="border-t border-slate-200 px-5 py-4 bg-white shrink-0 space-y-3">
            <div className="space-y-1 text-sm">
              <div className="flex items-center justify-between text-slate-600">
                <span>Subtotal</span>
                <span className="font-mono tabular-nums">{formatINR(totals.subtotal)}</span>
              </div>
              <div className="flex items-center justify-between font-bold text-[#1E293B] text-base pt-1 border-t border-slate-100">
                <span>Total Payable</span>
                <span className="font-mono tabular-nums">{formatINR(totals.total)}</span>
              </div>
            </div>

            <button
              type="button"
              disabled={!db.settings.isOpen}
              onClick={handleCheckout}
              className="w-full h-12 rounded-xl bg-[#EA580C] hover:bg-[#C2410C] disabled:bg-slate-300 disabled:text-slate-500 text-white font-bold text-sm transition-colors cursor-pointer disabled:cursor-not-allowed"
            >
              {db.settings.isOpen ? `Place Order · ${formatINR(totals.total)}` : 'Canteen Closed'}
            </button>
          </div>
        )}
      </aside>
    </div>
  );
}
