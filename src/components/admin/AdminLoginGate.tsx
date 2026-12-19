import { useState } from 'react';
import { LayoutDashboard, Lock, Mail } from 'lucide-react';

interface AdminLoginGateProps {
  onLogin: () => void;
}

const DEMO_EMAIL = 'admin@oriental.edu';
const DEMO_PASS = 'admin123';

export function AdminLoginGate({ onLogin }: AdminLoginGateProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (email.trim().toLowerCase() === DEMO_EMAIL && password === DEMO_PASS) {
      setError('');
      onLogin();
    } else {
      setError('Invalid admin credentials. Please check the demo details below.');
    }
  };

  return (
    <div className="min-h-[calc(100vh-2.5rem)] bg-[#F8FAFC] flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 shadow-sm">
        <div className="flex flex-col items-center text-center mb-6">
          <div className="w-12 h-12 rounded-xl bg-[#1E293B] text-white flex items-center justify-center mb-3">
            <LayoutDashboard className="w-6 h-6" />
          </div>
          <h1 className="text-xl font-extrabold text-[#1E293B] tracking-tight">
            Admin Console Sign In
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Manage sales analytics, menu items, table QRs, and site settings.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="admin-email" className="block text-xs font-semibold text-slate-700 mb-1.5">
              Admin Email
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                id="admin-email"
                type="email"
                required
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  setError('');
                }}
                placeholder="admin@oriental.edu"
                className="w-full h-11 pl-10 pr-4 rounded-lg border border-slate-300 text-sm text-[#1E293B] focus:outline-none focus:ring-2 focus:ring-[#EA580C]/30 focus:border-[#EA580C]"
              />
            </div>
          </div>

          <div>
            <label htmlFor="admin-password" className="block text-xs font-semibold text-slate-700 mb-1.5">
              Password
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                id="admin-password"
                type="password"
                required
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  setError('');
                }}
                placeholder="Enter password"
                className="w-full h-11 pl-10 pr-4 rounded-lg border border-slate-300 text-sm text-[#1E293B] focus:outline-none focus:ring-2 focus:ring-[#EA580C]/30 focus:border-[#EA580C]"
              />
            </div>
          </div>

          {error && (
            <p role="alert" className="text-xs font-medium text-red-600">
              {error}
            </p>
          )}

          <button
            type="submit"
            className="w-full h-11 rounded-lg bg-[#1E293B] hover:bg-slate-800 text-white text-sm font-bold transition-colors cursor-pointer"
          >
            Sign In to Admin Dashboard
          </button>
        </form>

        <div className="mt-5 pt-4 border-t border-slate-100 text-xs text-slate-600 flex items-center justify-between gap-3">
          <div>
            <p className="font-semibold text-slate-700">Demo Credentials</p>
            <p className="font-mono text-[11px] text-slate-500 mt-0.5">
              {DEMO_EMAIL} / {DEMO_PASS}
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setEmail(DEMO_EMAIL);
              setPassword(DEMO_PASS);
              setError('');
            }}
            className="px-3 py-1.5 rounded-md border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-[#EA580C] whitespace-nowrap cursor-pointer"
          >
            Auto-fill
          </button>
        </div>
      </div>
    </div>
  );
}
