import { useState } from 'react';
import { ChefHat, Delete, Lock } from 'lucide-react';
import { useCanteen } from '../../context/CanteenContext';

interface StaffPinGateProps {
  onUnlock: () => void;
}

export function StaffPinGate({ onUnlock }: StaffPinGateProps) {
  const { db } = useCanteen();
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = (value: string) => {
    if (value === db.settings.staffPin) {
      setError('');
      onUnlock();
    } else {
      setError('Incorrect staff PIN. Please try again.');
      setPin('');
    }
  };

  const handleDigit = (digit: string) => {
    if (pin.length >= 6) return;
    const next = `${pin}${digit}`;
    setPin(next);
    setError('');
    if (next.length === db.settings.staffPin.length) {
      window.setTimeout(() => handleSubmit(next), 90);
    }
  };

  return (
    <div className="min-h-[calc(100vh-2.5rem)] bg-[#0F172A] text-white flex items-center justify-center p-4">
      <div className="w-full max-w-sm bg-[#1E293B] border border-slate-700 rounded-2xl p-6 shadow-2xl">
        <div className="flex flex-col items-center text-center mb-6">
          <div className="w-12 h-12 rounded-xl bg-[#EA580C]/20 border border-[#EA580C]/40 flex items-center justify-center text-[#FB923C] mb-3">
            <ChefHat className="w-6 h-6" />
          </div>
          <h1 className="text-xl font-bold tracking-tight">Kitchen Display Access</h1>
          <p className="text-xs text-slate-400 mt-1">
            Enter staff PIN to manage live canteen orders.
          </p>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSubmit(pin);
          }}
          className="space-y-4"
        >
          <div>
            <label htmlFor="staff-pin-input" className="sr-only">
              Staff PIN
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                id="staff-pin-input"
                type="password"
                inputMode="numeric"
                value={pin}
                onChange={(e) => {
                  setPin(e.target.value.replace(/\D/g, '').slice(0, 6));
                  setError('');
                }}
                placeholder="Enter PIN"
                autoComplete="off"
                className="w-full h-12 pl-10 pr-4 rounded-xl bg-[#0F172A] border border-slate-600 text-center text-lg font-mono tracking-[0.35em] text-white placeholder:tracking-normal placeholder:text-sm placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#EA580C] focus:border-[#EA580C]"
              />
            </div>
            {error && (
              <p role="alert" className="text-xs text-red-400 text-center mt-2 font-medium">
                {error}
              </p>
            )}
          </div>

          {/* Touch keypad */}
          <div className="grid grid-cols-3 gap-2">
            {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((digit) => (
              <button
                key={digit}
                type="button"
                onClick={() => handleDigit(digit)}
                className="h-12 rounded-xl bg-[#0F172A] hover:bg-slate-800 border border-slate-700 text-lg font-mono font-semibold text-white transition-colors cursor-pointer"
              >
                {digit}
              </button>
            ))}
            <button
              type="button"
              onClick={() => {
                setPin('');
                setError('');
              }}
              className="h-12 rounded-xl bg-[#0F172A] hover:bg-slate-800 border border-slate-700 text-xs font-semibold text-slate-300 cursor-pointer"
            >
              Clear
            </button>
            <button
              type="button"
              onClick={() => handleDigit('0')}
              className="h-12 rounded-xl bg-[#0F172A] hover:bg-slate-800 border border-slate-700 text-lg font-mono font-semibold text-white transition-colors cursor-pointer"
            >
              0
            </button>
            <button
              type="button"
              onClick={() => setPin((prev) => prev.slice(0, -1))}
              aria-label="Backspace digit"
              className="h-12 rounded-xl bg-[#0F172A] hover:bg-slate-800 border border-slate-700 flex items-center justify-center text-slate-300 cursor-pointer"
            >
              <Delete className="w-5 h-5" />
            </button>
          </div>

          <button
            type="submit"
            className="w-full h-11 rounded-xl bg-[#EA580C] hover:bg-[#C2410C] text-white font-bold text-sm transition-colors cursor-pointer"
          >
            Unlock Staff Dashboard
          </button>
        </form>

        <p className="mt-4 pt-3 border-t border-slate-700 text-center text-xs text-slate-400">
          Demo PIN: <span className="font-mono font-semibold text-slate-200">{db.settings.staffPin}</span>
          <span className="block text-[11px] text-slate-500 mt-0.5">
            Configurable inside Admin Site Settings
          </span>
        </p>
      </div>
    </div>
  );
}
