import { CanteenProvider, useCanteen } from './context/CanteenContext';
import { DemoSwitcherBar } from './components/shared/DemoSwitcherBar';
import { ToastContainer } from './components/shared/ToastBanner';
import { CustomerView } from './components/customer/CustomerView';
import { StaffDashboard } from './components/staff/StaffDashboard';
import { AdminDashboard } from './components/admin/AdminDashboard';

function CanteenShell() {
  const { view, isStaff, isAdmin } = useCanteen();
  const showSwitcherBar = import.meta.env.DEV || view !== 'customer' || isStaff || isAdmin;

  return (
    <div className="min-h-screen flex flex-col">
      {showSwitcherBar && <DemoSwitcherBar />}
      <div className="flex-1">
        {view === 'customer' && <CustomerView showTopSwitcher={showSwitcherBar} />}
        {view === 'staff' && <StaffDashboard />}
        {view === 'admin' && <AdminDashboard />}
      </div>
      <ToastContainer />
    </div>
  );
}

export default function App() {
  return (
    <CanteenProvider>
      <CanteenShell />
    </CanteenProvider>
  );
}
