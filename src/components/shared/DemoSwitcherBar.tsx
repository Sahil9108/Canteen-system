import { ChefHat, LayoutDashboard, QrCode } from 'lucide-react';
import { useCanteen } from '../../context/CanteenContext';
import type { AppView } from '../../types';

const ROLE_TABS: { id: AppView; label: string; shortLabel: string; icon: typeof QrCode }[] = [
  { id: 'customer', label: 'Customer View', shortLabel: 'Customer', icon: QrCode },
  { id: 'staff', label: 'Staff Dashboard', shortLabel: 'Staff', icon: ChefHat },
  { id: 'admin', label: 'Admin Dashboard', shortLabel: 'Admin', icon: LayoutDashboard },
];

export function DemoSwitcherBar() {
  const { view, setView, db } = useCanteen();
  const pendingCount = db.orders.filter((o) => o.status === 'PENDING').length;

  return (
    <nav
      aria-label="Role switcher"
      className="print-hidden sticky top-0 z-50 h-10 bg-[#0F172A] text-slate-200 border-b border-slate-800 px-3 sm:px-6 flex items-center justify-between gap-2"
    >
      <span className="hidden sm:inline text-xs font-medium text-slate-400 whitespace-nowrap shrink-0">
        {db.settings.canteenName}
      </span>

      <div
        role="tablist"
        aria-label="Switch interface view"
        className="flex items-center gap-1 mx-auto sm:mx-0"
      >
        {ROLE_TABS.map((tab) => {
          const Icon = tab.icon;
          const active = view === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setView(tab.id)}
              className={`h-7 px-2.5 sm:px-3 rounded-md text-xs font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#EA580C] ${
                active
                  ? 'bg-[#EA580C] text-white'
                  : 'text-slate-300 hover:text-white hover:bg-slate-800'
              }`}
            >
              <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span className="sm:hidden">{tab.shortLabel}</span>
              <span className="hidden sm:inline">{tab.label}</span>
              {tab.id === 'staff' && pendingCount > 0 && (
                <span
                  className={`ml-0.5 px-1.5 py-0 text-[10px] font-bold rounded tabular-nums ${
                    active ? 'bg-white/25 text-white' : 'bg-[#F59E0B] text-[#0F172A]'
                  }`}
                  aria-label={`${pendingCount} pending orders`}
                >
                  {pendingCount}
                </span>
              )}
            </button>
          );
        })}
      </div>

      <span className="hidden md:inline text-xs text-slate-400 whitespace-nowrap shrink-0 tabular-nums">
        {db.settings.isOpen ? 'Open' : 'Closed'}
      </span>
    </nav>
  );
}
