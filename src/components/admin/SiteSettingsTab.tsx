import { useEffect, useState } from 'react';
import { RotateCcw, Save, Trash2, UserPlus } from 'lucide-react';
import { useCanteen } from '../../context/CanteenContext';

export function SiteSettingsTab() {
  const {
    db,
    updateSettings,
    resetDemoData,
    staffInvites,
    addStaffInvite,
    removeStaffInvite,
  } = useCanteen();

  const [canteenName, setCanteenName] = useState(db.settings.canteenName);
  const [campusLocation, setCampusLocation] = useState(db.settings.campusLocation);
  const [announcementBanner, setAnnouncementBanner] = useState(db.settings.announcementBanner);
  const [openHours, setOpenHours] = useState(db.settings.openHours);
  const [isOpen, setIsOpen] = useState(db.settings.isOpen);
  const [upiId, setUpiId] = useState(db.settings.upiId);
  const [staffPin, setStaffPin] = useState(db.settings.staffPin);
  const [error, setError] = useState('');
  const [confirmReset, setConfirmReset] = useState(false);
  const [newStaffEmail, setNewStaffEmail] = useState('');
  const [addingStaff, setAddingStaff] = useState(false);

  useEffect(() => {
    setCanteenName(db.settings.canteenName);
    setCampusLocation(db.settings.campusLocation);
    setAnnouncementBanner(db.settings.announcementBanner);
    setOpenHours(db.settings.openHours);
    setIsOpen(db.settings.isOpen);
    setUpiId(db.settings.upiId);
    setStaffPin(db.settings.staffPin);
  }, [db.settings]);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canteenName.trim()) {
      setError('Canteen name cannot be empty.');
      return;
    }
    if (!upiId.trim()) {
      setError('UPI ID is required for digital payment display.');
      return;
    }
    if (!/^\d{4,6}$/.test(staffPin.trim())) {
      setError('Staff PIN must be 4 to 6 numeric digits.');
      return;
    }
    setError('');
    updateSettings({
      canteenName: canteenName.trim(),
      campusLocation: campusLocation.trim(),
      announcementBanner: announcementBanner.trim(),
      openHours: openHours.trim(),
      isOpen,
      upiId: upiId.trim(),
      staffPin: staffPin.trim(),
    });
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h2 className="text-xl font-extrabold text-[#1E293B] tracking-tight">
          Site Settings &amp; CMS
        </h2>
        <p className="text-sm text-slate-500 mt-0.5">
          All changes update the Customer QR Menu and Staff Dashboard immediately.
        </p>
      </div>

      {/* Emergency Open / Closed Switch */}
      <div
        className={`rounded-xl border p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
          isOpen
            ? 'bg-emerald-50/70 border-emerald-200'
            : 'bg-red-50/80 border-red-200'
        }`}
      >
        <div>
          <h3 className={`text-base font-bold ${isOpen ? 'text-emerald-900' : 'text-red-900'}`}>
            {isOpen ? 'Canteen is Open for Orders' : 'Canteen is Closed (Emergency Pause)'}
          </h3>
          <p className={`text-xs mt-0.5 ${isOpen ? 'text-emerald-700' : 'text-red-700'}`}>
            {isOpen
              ? 'Students scanning table QRs can browse and place orders normally.'
              : 'Checkout is disabled on the Customer View until you reopen.'}
          </p>
        </div>

        <button
          type="button"
          role="switch"
          aria-checked={isOpen}
          onClick={() => {
            const next = !isOpen;
            setIsOpen(next);
            updateSettings({ isOpen: next });
          }}
          className={`h-10 px-4 rounded-lg text-sm font-bold whitespace-nowrap shrink-0 cursor-pointer ${
            isOpen
              ? 'bg-red-600 hover:bg-red-700 text-white'
              : 'bg-emerald-600 hover:bg-emerald-700 text-white'
          }`}
        >
          {isOpen ? 'Close Canteen Now' : 'Reopen Canteen'}
        </button>
      </div>

      {/* CMS Form */}
      <form
        onSubmit={handleSave}
        className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-4"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="cms-name" className="block text-xs font-semibold text-slate-700 mb-1.5">
              Canteen Name
            </label>
            <input
              id="cms-name"
              type="text"
              value={canteenName}
              onChange={(e) => setCanteenName(e.target.value)}
              className="w-full h-10 px-3 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#EA580C]/30"
            />
          </div>

          <div>
            <label htmlFor="cms-hours" className="block text-xs font-semibold text-slate-700 mb-1.5">
              Opening / Closing Hours
            </label>
            <input
              id="cms-hours"
              type="text"
              value={openHours}
              onChange={(e) => setOpenHours(e.target.value)}
              placeholder="8:00 AM – 6:30 PM (Mon – Sat)"
              className="w-full h-10 px-3 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#EA580C]/30"
            />
          </div>
        </div>

        <div>
          <label htmlFor="cms-location" className="block text-xs font-semibold text-slate-700 mb-1.5">
            Campus Location
          </label>
          <input
            id="cms-location"
            type="text"
            value={campusLocation}
            onChange={(e) => setCampusLocation(e.target.value)}
            className="w-full h-10 px-3 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#EA580C]/30"
          />
        </div>

        <div>
          <label htmlFor="cms-banner" className="block text-xs font-semibold text-slate-700 mb-1.5">
            Announcement Banner Text
          </label>
          <input
            id="cms-banner"
            type="text"
            value={announcementBanner}
            onChange={(e) => setAnnouncementBanner(e.target.value)}
            placeholder="e.g., Exam Special: Fast Delivery Active"
            className="w-full h-10 px-3 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#EA580C]/30"
          />
          <p className="text-[11px] text-slate-400 mt-1">
            Leave blank to hide the announcement bar on the Customer View.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-100">
          <div>
            <label htmlFor="cms-upi" className="block text-xs font-semibold text-slate-700 mb-1.5">
              UPI ID for Payments
            </label>
            <input
              id="cms-upi"
              type="text"
              value={upiId}
              onChange={(e) => setUpiId(e.target.value)}
              placeholder="oucanteen.indore@upi"
              className="w-full h-10 px-3 rounded-lg border border-slate-300 font-mono text-sm focus:outline-none focus:ring-2 focus:ring-[#EA580C]/30"
            />
          </div>

          <div>
            <label htmlFor="cms-pin" className="block text-xs font-semibold text-slate-700 mb-1.5">
              Staff Kitchen PIN (4–6 digits)
            </label>
            <input
              id="cms-pin"
              type="text"
              inputMode="numeric"
              value={staffPin}
              onChange={(e) => setStaffPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
              className="w-full h-10 px-3 rounded-lg border border-slate-300 font-mono text-sm focus:outline-none focus:ring-2 focus:ring-[#EA580C]/30"
            />
          </div>
        </div>

        {error && (
          <p role="alert" className="text-xs font-semibold text-red-600">
            {error}
          </p>
        )}

        <div className="pt-2 flex justify-end">
          <button
            type="submit"
            className="h-10 px-5 rounded-lg bg-[#EA580C] hover:bg-[#C2410C] text-white text-sm font-bold inline-flex items-center gap-2 cursor-pointer"
          >
            <Save className="w-4 h-4" />
            Save Settings
          </button>
        </div>
      </form>

      {/* Staff Access (Google Sign-In Allowlist) */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-4">
        <div>
          <h3 className="text-base font-bold text-[#1E293B]">Staff Access</h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Authorize kitchen staff by adding their Google email address. They can sign in to the
            Staff Dashboard to manage live orders and toggle stock.
          </p>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!newStaffEmail.trim()) return;
            setAddingStaff(true);
            void addStaffInvite(newStaffEmail)
              .then((ok) => {
                if (ok) setNewStaffEmail('');
              })
              .finally(() => setAddingStaff(false));
          }}
          className="flex flex-col sm:flex-row gap-2"
        >
          <input
            type="email"
            required
            value={newStaffEmail}
            onChange={(e) => setNewStaffEmail(e.target.value)}
            placeholder="staff.member@gmail.com"
            aria-label="Staff Google email address"
            className="flex-1 h-10 px-3 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#EA580C]/30"
          />
          <button
            type="submit"
            disabled={addingStaff}
            className="h-10 px-4 rounded-lg bg-[#1E293B] hover:bg-slate-800 disabled:opacity-60 text-white text-sm font-bold inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <UserPlus className="w-4 h-4" />
            {addingStaff ? 'Adding…' : 'Add Staff'}
          </button>
        </form>

        {staffInvites.length === 0 ? (
          <p className="text-xs text-slate-500">
            No extra staff emails added yet. Admins already have full Staff Dashboard access.
          </p>
        ) : (
          <ul className="divide-y divide-slate-100 border border-slate-200 rounded-lg overflow-hidden">
            {staffInvites.map((invite) => (
              <li
                key={invite.id}
                className="px-3.5 py-2.5 flex items-center justify-between gap-3 bg-slate-50/60"
              >
                <div className="min-w-0">
                  <p className="text-sm font-medium text-slate-800 truncate">{invite.email}</p>
                  <p className="text-[11px] text-slate-500 truncate">Added by {invite.addedBy}</p>
                </div>
                <button
                  type="button"
                  onClick={() => void removeStaffInvite(invite.id)}
                  aria-label={`Remove ${invite.email}`}
                  className="p-1.5 rounded-md text-slate-500 hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Reset Demo Data */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-bold text-[#1E293B]">Load / Reset Starter Data</h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Restore seeded menu items, tables, settings, and sample orders.
          </p>
        </div>
        {confirmReset ? (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setConfirmReset(false)}
              className="h-9 px-3 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => {
                resetDemoData();
                setConfirmReset(false);
              }}
              className="h-9 px-3 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-bold cursor-pointer"
            >
              Confirm Reset
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setConfirmReset(true)}
            className="h-9 px-3.5 rounded-lg border border-slate-300 hover:bg-slate-50 text-xs font-semibold text-slate-700 inline-flex items-center gap-1.5 self-start sm:self-auto cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset Data
          </button>
        )}
      </div>
    </div>
  );
}
