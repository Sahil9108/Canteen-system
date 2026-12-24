import { useState } from 'react';
import {
  BarChart3,
  LogOut,
  Menu,
  QrCode,
  ReceiptText,
  Settings,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import { useCanteen } from '../../context/CanteenContext';
import { AdminLoginGate } from './AdminLoginGate';
import { AnalyticsTab } from './AnalyticsTab';
import { TransactionsTab } from './TransactionsTab';
import { MenuCrudTab } from './MenuCrudTab';
import { TablesQrTab } from './TablesQrTab';
import { SiteSettingsTab } from './SiteSettingsTab';

type AdminSection = 'analytics' | 'transactions' | 'menu' | 'tables' | 'settings';

const NAV_ITEMS: { id: AdminSection; label: string; icon: typeof BarChart3 }[] = [
  { id: 'analytics', label: 'Analytics', icon: BarChart3 },
  { id: 'transactions', label: 'Transactions', icon: ReceiptText },
  { id: 'menu', label: 'Menu & Stock', icon: UtensilsCrossed },
  { id: 'tables', label: 'Tables & QR', icon: QrCode },
  { id: 'settings', label: 'Site Settings', icon: Settings },
];

export function AdminDashboard() {
  const {
    db,
    authReady,
    user,
    isAdmin,
    roleChecking,
    needsSeed,
    seedInitialData,
    signOutUser,
  } = useCanteen();
  const [section, setSection] = useState<AdminSection>('analytics');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [seeding, setSeeding] = useState(false);

  const authenticated = authReady && !roleChecking && Boolean(user) && isAdmin;

  if (!authenticated) {
    return <AdminLoginGate />;
  }

  const handleLogout = () => {
    void signOutUser();
  };

  const handleSeed = () => {
    setSeeding(true);
    void seedInitialData(true).finally(() => setSeeding(false));
  };

  const activeNavLabel = NAV_ITEMS.find((n) => n.id === section)?.label ?? 'Analytics';

  const sidebarContent = (
    <div className="flex flex-col h-full bg-[#1E293B] text-slate-200">
      <div className="px-5 py-5 border-b border-slate-700/80 flex items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="text-sm font-extrabold text-white truncate">{db.settings.canteenName}</p>
          <p className="text-xs text-slate-400 mt-0.5">Admin Console</p>
        </div>
        <button
          type="button"
          onClick={() => setMobileNavOpen(false)}
          aria-label="Close admin sidebar"
          className="lg:hidden p-1.5 rounded text-slate-400 hover:text-white cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <nav aria-label="Admin sections" className="flex-1 p-3 space-y-1">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = section === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setSection(item.id);
                setMobileNavOpen(false);
              }}
              className={`w-full h-10 px-3 rounded-lg flex items-center gap-2.5 text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                active
                  ? 'bg-[#EA580C] text-white'
                  : 'text-slate-300 hover:bg-slate-700/70 hover:text-white'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      <div className="p-3 border-t border-slate-700/80">
        <button
          type="button"
          onClick={handleLogout}
          className="w-full h-10 px-3 rounded-lg flex items-center gap-2.5 text-sm font-semibold text-slate-300 hover:bg-slate-700/70 hover:text-white cursor-pointer"
        >
          <LogOut className="w-4 h-4" />
          Sign Out
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-[calc(100vh-2.5rem)] bg-[#F8FAFC] flex">
      {/* Desktop sidebar */}
      <aside className="print-hidden hidden lg:block w-60 shrink-0 sticky top-10 h-[calc(100vh-2.5rem)]">
        {sidebarContent}
      </aside>

      {/* Mobile slide-over sidebar */}
      {mobileNavOpen && (
        <div className="print-hidden fixed inset-0 z-[60] lg:hidden flex">
          <button
            type="button"
            onClick={() => setMobileNavOpen(false)}
            aria-label="Close navigation overlay"
            className="absolute inset-0 bg-slate-950/50 cursor-pointer"
          />
          <aside className="relative z-10 w-64 h-full shadow-2xl">{sidebarContent}</aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="print-hidden sticky top-10 z-20 h-14 bg-white border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open admin menu"
              className="lg:hidden min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg border border-slate-200 text-slate-700 cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="text-sm text-slate-500 truncate">
              <span>Admin</span>
              <span className="mx-2 text-slate-300">/</span>
              <span className="font-bold text-[#1E293B]">{activeNavLabel}</span>
            </div>
          </div>

          <span
            className={`text-xs font-semibold px-2.5 py-1 rounded-md whitespace-nowrap ${
              db.settings.isOpen
                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                : 'bg-red-50 text-red-700 border border-red-200'
            }`}
          >
            {db.settings.isOpen ? 'Canteen Open' : 'Canteen Closed'}
          </span>
        </header>

        <main className="flex-1 p-4 sm:p-6 max-w-7xl w-full mx-auto space-y-5">
          {needsSeed && (
            <div className="print-hidden rounded-xl border border-amber-200 bg-amber-50 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-bold text-amber-900">
                  Your Firestore database is empty
                </h2>
                <p className="text-xs text-amber-800 mt-0.5">
                  Load the starter OU Campus Canteen menu (10 items), 10 QR tables, settings, and
                  sample orders in one click.
                </p>
              </div>
              <button
                type="button"
                disabled={seeding}
                onClick={handleSeed}
                className="h-9 px-4 rounded-lg bg-[#EA580C] hover:bg-[#C2410C] disabled:opacity-60 text-white text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer"
              >
                {seeding ? 'Loading…' : 'Load Starter Data'}
              </button>
            </div>
          )}
          {section === 'analytics' && <AnalyticsTab />}
          {section === 'transactions' && <TransactionsTab />}
          {section === 'menu' && <MenuCrudTab />}
          {section === 'tables' && <TablesQrTab />}
          {section === 'settings' && <SiteSettingsTab />}
        </main>
      </div>
    </div>
  );
}
