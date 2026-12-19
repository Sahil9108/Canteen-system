import { useEffect, useMemo, useState } from 'react';
import {
  Bell,
  BellOff,
  CheckCircle2,
  Clock,
  Columns3,
  Flame,
  List,
  Lock,
  PackageCheck,
  X,
  XCircle,
} from 'lucide-react';
import { useCanteen } from '../../context/CanteenContext';
import type { Order, OrderStatus } from '../../types';
import {
  formatElapsedTime,
  formatINR,
  getTableShortBadge,
} from '../../utils/canteenLogic';
import { PaymentStatusBadge } from '../shared/StatusBadge';
import { StaffPinGate } from './StaffPinGate';
import { StockToggleDrawer } from './StockToggleDrawer';

const STAFF_UNLOCK_KEY = 'ou_canteen_staff_unlocked';

const LANES: { status: OrderStatus; title: string; headerAccent: string; dotColor: string }[] = [
  { status: 'PENDING', title: 'Pending', headerAccent: 'border-amber-500/50', dotColor: 'text-amber-400' },
  { status: 'PROCESSING', title: 'Processing', headerAccent: 'border-blue-500/50', dotColor: 'text-blue-400' },
  { status: 'COMPLETED', title: 'Completed', headerAccent: 'border-emerald-500/50', dotColor: 'text-emerald-400' },
  { status: 'CANCELLED', title: 'Cancelled', headerAccent: 'border-red-500/50', dotColor: 'text-red-400' },
];

export function StaffDashboard() {
  const {
    db,
    updateOrderStatus,
    updatePaymentStatus,
    soundEnabled,
    setSoundEnabled,
    pendingAlertPulse,
    clearPendingAlertPulse,
  } = useCanteen();

  const [unlocked, setUnlocked] = useState<boolean>(() => {
    try {
      return window.sessionStorage.getItem(STAFF_UNLOCK_KEY) === '1';
    } catch {
      return false;
    }
  });
  const [layoutMode, setLayoutMode] = useState<'board' | 'tabs'>('board');
  const [activeTab, setActiveTab] = useState<OrderStatus>('PENDING');
  const [stockOpen, setStockOpen] = useState(false);
  const [cancelTarget, setCancelTarget] = useState<Order | null>(null);
  const [cancelReason, setCancelReason] = useState('');
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    if (!unlocked) return;
    const timer = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [unlocked]);

  const grouped = useMemo(() => {
    const map: Record<OrderStatus, Order[]> = {
      PENDING: [],
      PROCESSING: [],
      COMPLETED: [],
      CANCELLED: [],
    };
    const sorted = [...db.orders].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    );
    for (const order of sorted) {
      map[order.status].push(order);
    }
    // Keep active queues FIFO (oldest first so kitchen clears waiting orders first)
    map.PENDING.reverse();
    map.PROCESSING.reverse();
    return map;
  }, [db.orders]);

  const soldOutCount = useMemo(
    () => db.menuItems.filter((item) => !item.isAvailable).length,
    [db.menuItems],
  );

  if (!unlocked) {
    return (
      <StaffPinGate
        onUnlock={() => {
          setUnlocked(true);
          try {
            window.sessionStorage.setItem(STAFF_UNLOCK_KEY, '1');
          } catch {
            // Ignore
          }
        }}
      />
    );
  }

  const handleLock = () => {
    setUnlocked(false);
    try {
      window.sessionStorage.removeItem(STAFF_UNLOCK_KEY);
    } catch {
      // Ignore
    }
  };

  const confirmCancelOrder = () => {
    if (!cancelTarget) return;
    updateOrderStatus(cancelTarget.id, 'CANCELLED', cancelReason || 'Cancelled by kitchen staff');
    setCancelTarget(null);
    setCancelReason('');
  };

  const renderOrderCard = (order: Order) => {
    const isActive = order.status === 'PENDING' || order.status === 'PROCESSING';
    const elapsed = formatElapsedTime(order.createdAt, nowMs);
    const createdAgeMins = Math.floor((nowMs - new Date(order.createdAt).getTime()) / 60000);
    const isDelayed = isActive && createdAgeMins >= 15;

    return (
      <article
        key={order.id}
        className={`rounded-xl bg-[#1E293B] border p-4 flex flex-col gap-3 transition-colors ${
          order.status === 'PENDING'
            ? 'border-amber-500/40'
            : order.status === 'PROCESSING'
              ? 'border-blue-500/40'
              : 'border-slate-700'
        }`}
      >
        {/* Top Row */}
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-lg font-extrabold font-mono text-white tracking-tight tabular-nums">
                {order.tokenNumber}
              </h3>
              <span className="px-2 py-0.5 rounded-md bg-slate-700 text-slate-100 text-xs font-bold whitespace-nowrap">
                {getTableShortBadge(order.tableId)}
              </span>
            </div>
            {order.customerName && (
              <p className="text-xs text-slate-400 mt-0.5 truncate">{order.customerName}</p>
            )}
          </div>

          <div className="text-right shrink-0">
            <span
              className={`inline-flex items-center gap-1 font-mono text-xs font-semibold tabular-nums ${
                isDelayed ? 'text-red-400' : isActive ? 'text-amber-300' : 'text-slate-400'
              }`}
            >
              <Clock className="w-3.5 h-3.5" aria-hidden="true" />
              {elapsed}
            </span>
          </div>
        </div>

        {/* Item list */}
        <div className="border-t border-b border-slate-700/80 py-2.5 space-y-2">
          {order.items.map((item, idx) => (
            <div key={`${item.menuItemId}-${idx}`} className="text-sm">
              <div className="flex items-start justify-between gap-2">
                <span className="text-slate-100 font-medium leading-snug">
                  <span className="font-mono font-bold text-[#FB923C] mr-1.5 tabular-nums">
                    {item.quantity}×
                  </span>
                  {item.name}
                </span>
                <span className="font-mono text-xs text-slate-400 tabular-nums shrink-0">
                  {formatINR(item.price * item.quantity)}
                </span>
              </div>
              {item.note && (
                <p className="text-xs text-amber-300 mt-0.5 pl-6">Note: {item.note}</p>
              )}
            </div>
          ))}

          {order.customerNote && (
            <p className="text-xs text-sky-300 pt-1.5 border-t border-slate-700/60">
              Order note: {order.customerNote}
            </p>
          )}
          {order.cancelReason && (
            <p className="text-xs text-red-300 pt-1.5 border-t border-slate-700/60">
              Reason: {order.cancelReason}
            </p>
          )}
        </div>

        {/* Payment & Total */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs">
            <span className="font-bold text-slate-200">{order.paymentMethod}</span>
            <PaymentStatusBadge status={order.paymentStatus} variant="dark" />
          </div>
          <span className="font-mono text-base font-extrabold text-white tabular-nums">
            {formatINR(order.total)}
          </span>
        </div>

        {/* Actions */}
        <div className="flex flex-col gap-2 pt-1">
          <div className="flex items-center gap-2">
            {order.status === 'PENDING' && (
              <button
                type="button"
                onClick={() => updateOrderStatus(order.id, 'PROCESSING')}
                className="flex-1 h-11 rounded-lg bg-[#3B82F6] hover:bg-blue-500 text-white text-sm font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
              >
                <Flame className="w-4 h-4" />
                Start Processing
              </button>
            )}

            {order.status === 'PROCESSING' && (
              <button
                type="button"
                onClick={() => updateOrderStatus(order.id, 'COMPLETED')}
                className="flex-1 h-11 rounded-lg bg-[#10B981] hover:bg-emerald-500 text-white text-sm font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
              >
                <CheckCircle2 className="w-4 h-4" />
                Mark Completed
              </button>
            )}

            {order.status !== 'CANCELLED' && (
              <button
                type="button"
                onClick={() =>
                  updatePaymentStatus(
                    order.id,
                    order.paymentStatus === 'PAID' ? 'UNPAID' : 'PAID',
                  )
                }
                className={`h-11 px-3 rounded-lg border text-xs font-bold whitespace-nowrap transition-colors cursor-pointer ${
                  order.status === 'COMPLETED' ? 'flex-1' : ''
                } ${
                  order.paymentStatus === 'PAID'
                    ? 'border-slate-600 text-slate-300 hover:bg-slate-700'
                    : 'border-amber-500/50 bg-amber-500/15 text-amber-300 hover:bg-amber-500/25'
                }`}
              >
                {order.paymentStatus === 'PAID' ? 'Set Unpaid' : 'Mark Paid'}
              </button>
            )}
          </div>

          {(order.status === 'PENDING' || order.status === 'PROCESSING') && (
            <button
              type="button"
              onClick={() => {
                setCancelTarget(order);
                setCancelReason('');
              }}
              className="h-9 rounded-lg border border-red-500/30 text-red-300 hover:bg-red-500/15 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              <XCircle className="w-3.5 h-3.5" />
              Cancel Order
            </button>
          )}
        </div>
      </article>
    );
  };

  return (
    <div className="min-h-[calc(100vh-2.5rem)] bg-[#0F172A] text-white">
      {/* Staff Header */}
      <header className="sticky top-10 z-30 bg-[#0F172A]/95 backdrop-blur-md border-b border-slate-800 px-4 sm:px-6 py-3">
        <div className="max-w-[1600px] mx-auto flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <h1 className="text-lg sm:text-xl font-extrabold tracking-tight whitespace-nowrap">
              Kitchen Order Board
            </h1>
            {pendingAlertPulse && grouped.PENDING.length > 0 && (
              <button
                type="button"
                onClick={clearPendingAlertPulse}
                className="px-2.5 py-1 rounded-md bg-amber-500 text-[#0F172A] text-xs font-bold animate-pulse whitespace-nowrap cursor-pointer"
              >
                New Order ({grouped.PENDING.length})
              </button>
            )}
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={() => setStockOpen(true)}
              className="h-9 px-3 rounded-lg bg-[#1E293B] hover:bg-slate-700 border border-slate-600 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <PackageCheck className="w-4 h-4 text-[#FB923C]" />
              <span>Stock</span>
              {soldOutCount > 0 && (
                <span className="font-mono text-[11px] text-red-300">({soldOutCount} out)</span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setSoundEnabled(!soundEnabled)}
              aria-label={soundEnabled ? 'Mute new order sound' : 'Unmute new order sound'}
              className="h-9 px-2.5 rounded-lg bg-[#1E293B] hover:bg-slate-700 border border-slate-600 text-slate-200 flex items-center gap-1.5 text-xs font-semibold cursor-pointer"
            >
              {soundEnabled ? <Bell className="w-4 h-4 text-emerald-400" /> : <BellOff className="w-4 h-4 text-slate-400" />}
              <span className="hidden sm:inline">{soundEnabled ? 'Sound On' : 'Muted'}</span>
            </button>

            <div className="hidden lg:inline-flex items-center p-0.5 bg-[#1E293B] border border-slate-700 rounded-lg">
              <button
                type="button"
                onClick={() => setLayoutMode('board')}
                aria-label="Kanban board layout"
                className={`h-8 px-2.5 rounded-md text-xs font-semibold flex items-center gap-1 cursor-pointer ${
                  layoutMode === 'board' ? 'bg-slate-700 text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                <Columns3 className="w-3.5 h-3.5" />
                Board
              </button>
              <button
                type="button"
                onClick={() => setLayoutMode('tabs')}
                aria-label="Tabbed queue layout"
                className={`h-8 px-2.5 rounded-md text-xs font-semibold flex items-center gap-1 cursor-pointer ${
                  layoutMode === 'tabs' ? 'bg-slate-700 text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                <List className="w-3.5 h-3.5" />
                Tabs
              </button>
            </div>

            <button
              type="button"
              onClick={handleLock}
              className="h-9 px-3 rounded-lg border border-slate-700 text-slate-300 hover:text-white hover:bg-slate-800 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <Lock className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Lock</span>
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-[1600px] mx-auto px-4 sm:px-6 py-5">
        {/* Status summary tabs (always visible on mobile/tablet or when Tabs layout chosen) */}
        <div
          className={`flex items-center gap-2 overflow-x-auto no-scrollbar mb-5 ${
            layoutMode === 'board' ? 'lg:hidden' : ''
          }`}
        >
          {LANES.map((lane) => {
            const count = grouped[lane.status].length;
            const active = activeTab === lane.status;
            return (
              <button
                key={lane.status}
                type="button"
                onClick={() => setActiveTab(lane.status)}
                className={`h-10 px-4 rounded-lg text-sm font-bold flex items-center gap-2 whitespace-nowrap shrink-0 border transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#EA580C] border-[#EA580C] text-white'
                    : 'bg-[#1E293B] border-slate-700 text-slate-300 hover:text-white'
                }`}
              >
                <span>{lane.title}</span>
                <span className="font-mono text-xs tabular-nums px-1.5 py-0.5 rounded bg-black/25">
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Desktop Kanban Board View */}
        {layoutMode === 'board' ? (
          <div className="hidden lg:grid grid-cols-4 gap-4 items-start">
            {LANES.map((lane) => {
              const orders = grouped[lane.status];
              return (
                <section
                  key={lane.status}
                  aria-label={`${lane.title} orders`}
                  className="bg-[#162032] border border-slate-800 rounded-2xl p-3 space-y-3 min-h-[60vh]"
                >
                  <div className={`flex items-center justify-between pb-2.5 border-b ${lane.headerAccent}`}>
                    <h2 className={`text-sm font-bold ${lane.dotColor}`}>{lane.title}</h2>
                    <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-slate-800 text-slate-200 tabular-nums">
                      {orders.length}
                    </span>
                  </div>

                  {orders.length === 0 ? (
                    <p className="text-xs text-slate-500 text-center py-10">
                      No {lane.title.toLowerCase()} orders
                    </p>
                  ) : (
                    <div className="space-y-3">{orders.map(renderOrderCard)}</div>
                  )}
                </section>
              );
            })}
          </div>
        ) : null}

        {/* Mobile/Tablet or Tabs Mode Grid */}
        <div className={layoutMode === 'board' ? 'lg:hidden' : ''}>
          {grouped[activeTab].length === 0 ? (
            <div className="py-16 text-center rounded-2xl border border-slate-800 bg-[#162032]">
              <p className="text-sm font-medium text-slate-400">
                No {activeTab.toLowerCase()} orders right now.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {grouped[activeTab].map(renderOrderCard)}
            </div>
          )}
        </div>
      </main>

      <StockToggleDrawer open={stockOpen} onClose={() => setStockOpen(false)} />

      {/* Cancel Order Modal */}
      {cancelTarget && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label={`Cancel order ${cancelTarget.tokenNumber}`}
        >
          <button
            type="button"
            onClick={() => setCancelTarget(null)}
            aria-label="Close cancel dialog"
            className="absolute inset-0 bg-slate-950/70 cursor-pointer"
          />
          <div className="relative z-10 w-full max-w-sm bg-[#1E293B] border border-slate-700 rounded-2xl p-5 shadow-2xl space-y-4">
            <div className="flex items-start justify-between">
              <div>
                <h2 className="text-base font-bold text-white">
                  Cancel {cancelTarget.tokenNumber}?
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Optional reason shown on customer tracker.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCancelTarget(null)}
                aria-label="Close"
                className="p-1 text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <input
              type="text"
              value={cancelReason}
              onChange={(e) => setCancelReason(e.target.value)}
              placeholder="e.g., Item ran out, customer left"
              aria-label="Cancellation reason"
              className="w-full h-10 px-3 rounded-lg bg-[#0F172A] border border-slate-600 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-red-500"
            />

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setCancelTarget(null)}
                className="flex-1 h-10 rounded-lg border border-slate-600 text-sm font-semibold text-slate-200 hover:bg-slate-700 cursor-pointer"
              >
                Keep Order
              </button>
              <button
                type="button"
                onClick={confirmCancelOrder}
                className="flex-1 h-10 rounded-lg bg-red-600 hover:bg-red-500 text-white text-sm font-bold cursor-pointer"
              >
                Confirm Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
