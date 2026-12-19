import { useMemo, useState } from 'react';
import { Search, X } from 'lucide-react';
import { useCanteen } from '../../context/CanteenContext';
import { filterMenuItems, formatINR } from '../../utils/canteenLogic';
import { VegIndicator } from '../shared/VegIndicator';

interface StockToggleDrawerProps {
  open: boolean;
  onClose: () => void;
}

export function StockToggleDrawer({ open, onClose }: StockToggleDrawerProps) {
  const { db, toggleMenuItemAvailability, pushToast } = useCanteen();
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('ALL');

  const items = useMemo(
    () => filterMenuItems(db.menuItems, { search, category }),
    [category, db.menuItems, search],
  );

  const soldOutCount = useMemo(
    () => db.menuItems.filter((item) => !item.isAvailable).length,
    [db.menuItems],
  );

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[60] flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label="Quick stock availability drawer"
    >
      <button
        type="button"
        onClick={onClose}
        aria-label="Close stock overlay"
        className="absolute inset-0 bg-slate-950/60 backdrop-blur-[2px] cursor-pointer"
      />

      <aside className="relative z-10 w-full max-w-md bg-[#1E293B] text-white h-full flex flex-col border-l border-slate-700 shadow-2xl animate-slide-right">
        <div className="px-5 py-4 border-b border-slate-700 flex items-center justify-between gap-3 shrink-0">
          <div>
            <h2 className="text-lg font-bold">Kitchen Stock Control</h2>
            <p className="text-xs text-slate-400 mt-0.5 tabular-nums">
              {db.menuItems.length - soldOutCount} available · {soldOutCount} sold out
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close stock drawer"
            className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-slate-300 hover:text-white hover:bg-slate-700 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 border-b border-slate-700 space-y-2.5 shrink-0">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search dish..."
              aria-label="Search dish for stock toggle"
              className="w-full h-10 pl-9 pr-3 rounded-lg bg-[#0F172A] border border-slate-600 text-sm text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#EA580C]"
            />
          </div>
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            <button
              type="button"
              onClick={() => setCategory('ALL')}
              className={`h-8 px-3 rounded-md text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                category === 'ALL'
                  ? 'bg-[#EA580C] text-white'
                  : 'bg-[#0F172A] text-slate-300 hover:text-white'
              }`}
            >
              All
            </button>
            {db.categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`h-8 px-3 rounded-md text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                  category === cat
                    ? 'bg-[#EA580C] text-white'
                    : 'bg-[#0F172A] text-slate-300 hover:text-white'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto divide-y divide-slate-700/70">
          {items.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-400">
              No menu items match your filter.
            </div>
          ) : (
            items.map((item) => (
              <div
                key={item.id}
                className="px-5 py-3.5 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <VegIndicator isVeg={item.isVeg} />
                    <span
                      className={`text-sm font-semibold truncate ${
                        item.isAvailable ? 'text-white' : 'text-slate-400 line-through'
                      }`}
                    >
                      {item.name}
                    </span>
                  </div>
                  <p className="text-xs text-slate-400 mt-0.5 tabular-nums">
                    {item.category} · {formatINR(item.price)}
                  </p>
                </div>

                <button
                  type="button"
                  role="switch"
                  aria-checked={item.isAvailable}
                  aria-label={`Toggle availability for ${item.name}`}
                  onClick={() => {
                    toggleMenuItemAvailability(item.id);
                    pushToast(
                      `${item.name} marked ${item.isAvailable ? 'Sold Out' : 'Available'}.`,
                      item.isAvailable ? 'warning' : 'success',
                    );
                  }}
                  className={`h-9 px-3 rounded-lg text-xs font-bold whitespace-nowrap shrink-0 border transition-colors cursor-pointer ${
                    item.isAvailable
                      ? 'bg-[#10B981]/20 border-[#10B981]/50 text-[#6EE7B7] hover:bg-[#10B981]/30'
                      : 'bg-[#EF4444]/20 border-[#EF4444]/50 text-[#FCA5A5] hover:bg-[#EF4444]/30'
                  }`}
                >
                  {item.isAvailable ? 'Available' : 'Sold Out'}
                </button>
              </div>
            ))
          )}
        </div>
      </aside>
    </div>
  );
}
