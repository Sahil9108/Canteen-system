import { AlertTriangle, CheckCircle2, Info, X, XCircle } from 'lucide-react';
import { useCanteen } from '../../context/CanteenContext';

export function ToastContainer() {
  const { toasts, dismissToast } = useCanteen();
  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      className="print-hidden fixed bottom-20 md:bottom-5 right-4 z-[70] flex flex-col gap-2 max-w-sm w-[calc(100vw-2rem)] pointer-events-none"
    >
      {toasts.map((toast) => {
        const toneStyles =
          toast.tone === 'success'
            ? { wrap: 'bg-[#0F172A] text-white border-[#10B981]/50', Icon: CheckCircle2, iconClass: 'text-[#34D399]' }
            : toast.tone === 'warning'
              ? { wrap: 'bg-[#0F172A] text-white border-[#F59E0B]/50', Icon: AlertTriangle, iconClass: 'text-[#FBBF24]' }
              : toast.tone === 'error'
                ? { wrap: 'bg-[#7F1D1D] text-white border-[#EF4444]/60', Icon: XCircle, iconClass: 'text-[#FCA5A5]' }
                : { wrap: 'bg-[#1E293B] text-white border-slate-600', Icon: Info, iconClass: 'text-sky-300' };
        const Icon = toneStyles.Icon;

        return (
          <div
            key={toast.id}
            className={`pointer-events-auto animate-slide-up flex items-center gap-2.5 px-3.5 py-2.5 rounded-lg border shadow-lg text-sm font-medium ${toneStyles.wrap}`}
          >
            <Icon className={`w-4 h-4 shrink-0 ${toneStyles.iconClass}`} aria-hidden="true" />
            <span className="flex-1 leading-snug">{toast.message}</span>
            <button
              type="button"
              onClick={() => dismissToast(toast.id)}
              aria-label="Dismiss notification"
              className="p-1 text-slate-400 hover:text-white rounded cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
