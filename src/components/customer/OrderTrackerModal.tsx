import { useEffect, useState } from 'react';
import { CheckCircle2, Clock, Flame, ReceiptText, X, XCircle } from 'lucide-react';
import { useCanteen } from '../../context/CanteenContext';
import type { Order } from '../../types';
import {
  formatElapsedTime,
  formatINR,
  getTableDisplayLabel,
} from '../../utils/canteenLogic';
import { OrderStatusBadge, PaymentStatusBadge } from '../shared/StatusBadge';

interface OrderTrackerModalProps {
  order: Order | null;
  open: boolean;
  onClose: () => void;
  onOrderMore: () => void;
}

const STEPS = [
  { key: 'PENDING', title: 'Order Received', detail: 'Sent to kitchen queue', icon: Clock },
  { key: 'PROCESSING', title: 'Preparing', detail: 'Chef is making your food', icon: Flame },
  { key: 'COMPLETED', title: 'Ready / Served', detail: 'Enjoy your meal', icon: CheckCircle2 },
] as const;

export function OrderTrackerModal({ order, open, onClose, onOrderMore }: OrderTrackerModalProps) {
  const { db } = useCanteen();
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    if (!open || !order) return;
    if (order.status === 'COMPLETED' || order.status === 'CANCELLED') return;
    const timer = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [open, order]);

  if (!open || !order) return null;

  const activeStepIndex =
    order.status === 'COMPLETED' ? 2 : order.status === 'PROCESSING' ? 1 : 0;

  return (
    <div
      className="fixed inset-0 z-[65] flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`Order tracker for ${order.tokenNumber}`}
    >
      <button
        type="button"
        onClick={onClose}
        aria-label="Close order tracker"
        className="absolute inset-0 bg-slate-950/55 backdrop-blur-[2px] animate-fade-in cursor-pointer"
      />

      <div className="relative z-10 w-full sm:max-w-lg bg-white rounded-t-2xl sm:rounded-2xl shadow-2xl overflow-hidden max-h-[92vh] flex flex-col animate-slide-up">
        {/* Header */}
        <div className="px-5 py-4 bg-[#1E293B] text-white flex items-start justify-between gap-3 shrink-0">
          <div>
            <p className="text-xs text-slate-300 font-medium">Live Order Status</p>
            <h2 className="text-2xl font-extrabold font-mono tracking-tight tabular-nums mt-0.5">
              {order.tokenNumber}
            </h2>
            <p className="text-xs text-slate-300 mt-1">
              {getTableDisplayLabel(order.tableId, db.tables)} ·{' '}
              <span className="font-mono tabular-nums">{formatElapsedTime(order.createdAt, nowMs)}</span> ago
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close tracker modal"
            className="min-w-[40px] min-h-[40px] flex items-center justify-center text-slate-300 hover:text-white rounded-lg hover:bg-slate-700 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-6">
          {/* Live Status Badge & Stepper */}
          {order.status === 'CANCELLED' ? (
            <div className="p-4 rounded-xl bg-red-50 border border-red-200 flex items-start gap-3">
              <XCircle className="w-6 h-6 text-red-600 shrink-0 mt-0.5" />
              <div>
                <h3 className="text-sm font-bold text-red-900">Order Cancelled</h3>
                <p className="text-xs text-red-700 mt-1">
                  {order.cancelReason || 'Cancelled by kitchen staff. Please check at the counter.'}
                </p>
              </div>
            </div>
          ) : (
            <div>
              <div className="flex items-center justify-between mb-4">
                <span className="text-xs font-semibold text-slate-600">Progress</span>
                <OrderStatusBadge status={order.status} />
              </div>

              <div className="grid grid-cols-3 gap-2 relative">
                {STEPS.map((step, index) => {
                  const Icon = step.icon;
                  const reached = index <= activeStepIndex;
                  const isCurrent = index === activeStepIndex;
                  const activeColor =
                    order.status === 'COMPLETED'
                      ? 'bg-[#10B981] text-white border-[#10B981]'
                      : isCurrent && order.status === 'PROCESSING'
                        ? 'bg-[#3B82F6] text-white border-[#3B82F6]'
                        : reached
                          ? 'bg-[#EA580C] text-white border-[#EA580C]'
                          : 'bg-white text-slate-400 border-slate-200';
                  return (
                    <div key={step.key} className="flex flex-col items-center text-center relative">
                      {index < STEPS.length - 1 && (
                        <div
                          aria-hidden="true"
                          className={`absolute top-5 left-[58%] right-[-42%] h-0.5 ${
                            index < activeStepIndex ? 'bg-[#10B981]' : 'bg-slate-200'
                          }`}
                        />
                      )}
                      <div
                        className={`relative z-10 w-10 h-10 rounded-full border-2 flex items-center justify-center transition-colors ${activeColor}`}
                      >
                        <Icon className="w-4.5 h-4.5" />
                      </div>
                      <span
                        className={`mt-2 text-xs font-bold leading-tight ${
                          reached ? 'text-[#1E293B]' : 'text-slate-400'
                        }`}
                      >
                        {step.title}
                      </span>
                      <span className="mt-0.5 text-[11px] text-slate-500 leading-tight">
                        {step.detail}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Receipt Breakdown */}
          <div className="border-t border-slate-200 pt-4">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-bold text-[#1E293B] flex items-center gap-1.5">
                <ReceiptText className="w-4 h-4 text-slate-500" aria-hidden="true" />
                Order Summary
              </h3>
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-medium text-slate-600">{order.paymentMethod}</span>
                <PaymentStatusBadge status={order.paymentStatus} />
              </div>
            </div>

            <div className="divide-y divide-slate-100">
              {order.items.map((item, idx) => (
                <div key={`${item.menuItemId}-${idx}`} className="py-2 flex items-start justify-between gap-3 text-sm">
                  <div className="min-w-0">
                    <span className="font-medium text-[#1E293B]">
                      {item.quantity} × {item.name}
                    </span>
                    {item.note && (
                      <p className="text-xs text-slate-500 mt-0.5">Note: {item.note}</p>
                    )}
                  </div>
                  <span className="font-mono font-medium text-[#1E293B] tabular-nums shrink-0">
                    {formatINR(item.price * item.quantity)}
                  </span>
                </div>
              ))}
            </div>

            {(order.customerName || order.customerNote) && (
              <div className="mt-3 pt-3 border-t border-slate-100 text-xs text-slate-600 space-y-1">
                {order.customerName && (
                  <p>
                    <span className="font-semibold text-slate-700">Ordered by:</span>{' '}
                    {order.customerName}
                  </p>
                )}
                {order.customerNote && (
                  <p>
                    <span className="font-semibold text-slate-700">Note:</span> {order.customerNote}
                  </p>
                )}
              </div>
            )}

            <div className="mt-3 pt-3 border-t border-slate-200 flex items-center justify-between text-base font-bold text-[#1E293B]">
              <span>Total Amount</span>
              <span className="font-mono tabular-nums">{formatINR(order.total)}</span>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-4 border-t border-slate-200 bg-slate-50 flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 h-11 rounded-lg border border-slate-300 bg-white text-sm font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
          >
            Close
          </button>
          <button
            type="button"
            onClick={onOrderMore}
            className="flex-1 h-11 rounded-lg bg-[#EA580C] text-white text-sm font-bold hover:bg-[#C2410C] cursor-pointer"
          >
            Order More Items
          </button>
        </div>
      </div>
    </div>
  );
}
