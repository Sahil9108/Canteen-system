import type { OrderStatus, PaymentStatus } from '../../types';
import { CheckCircle2, Clock, Flame, XCircle } from 'lucide-react';

const STATUS_CONFIG: Record<
  OrderStatus,
  { label: string; lightClass: string; darkClass: string; icon: typeof Clock }
> = {
  PENDING: {
    label: 'Pending',
    lightClass: 'text-[#B45309] bg-[#FEF3C7] border-[#FCD34D]',
    darkClass: 'text-[#FCD34D] bg-[#F59E0B]/15 border-[#F59E0B]/40',
    icon: Clock,
  },
  PROCESSING: {
    label: 'Processing',
    lightClass: 'text-[#1D4ED8] bg-[#DBEAFE] border-[#93C5FD]',
    darkClass: 'text-[#93C5FD] bg-[#3B82F6]/15 border-[#3B82F6]/40',
    icon: Flame,
  },
  COMPLETED: {
    label: 'Completed',
    lightClass: 'text-[#047857] bg-[#D1FAE5] border-[#6EE7B7]',
    darkClass: 'text-[#6EE7B7] bg-[#10B981]/15 border-[#10B981]/40',
    icon: CheckCircle2,
  },
  CANCELLED: {
    label: 'Cancelled',
    lightClass: 'text-[#B91C1C] bg-[#FEE2E2] border-[#FCA5A5]',
    darkClass: 'text-[#FCA5A5] bg-[#EF4444]/15 border-[#EF4444]/40',
    icon: XCircle,
  },
};

export function OrderStatusBadge({
  status,
  variant = 'light',
}: {
  status: OrderStatus;
  variant?: 'light' | 'dark';
}) {
  const cfg = STATUS_CONFIG[status];
  const Icon = cfg.icon;
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2 py-0.5 text-xs font-semibold rounded-md border whitespace-nowrap shrink-0 ${
        variant === 'dark' ? cfg.darkClass : cfg.lightClass
      }`}
    >
      <Icon className="w-3.5 h-3.5" aria-hidden="true" />
      <span>{cfg.label}</span>
    </span>
  );
}

export function PaymentStatusBadge({
  status,
  variant = 'light',
}: {
  status: PaymentStatus;
  variant?: 'light' | 'dark';
}) {
  const isPaid = status === 'PAID';
  const style =
    variant === 'dark'
      ? isPaid
        ? 'text-[#6EE7B7] bg-[#10B981]/15'
        : 'text-[#FCD34D] bg-[#F59E0B]/15'
      : isPaid
        ? 'text-[#047857] bg-[#ECFDF5]'
        : 'text-[#B45309] bg-[#FFFBEB]';
  return (
    <span className={`inline-flex items-center px-2 py-0.5 text-xs font-semibold rounded whitespace-nowrap shrink-0 ${style}`}>
      {isPaid ? 'Paid' : 'Unpaid'}
    </span>
  );
}
