import { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useCanteen } from '../../context/CanteenContext';
import type { AnalyticsTimeframe } from '../../types';
import { calculateAnalytics, formatINR } from '../../utils/canteenLogic';

const TIMEFRAMES: { id: AnalyticsTimeframe; label: string }[] = [
  { id: 'today', label: 'Today' },
  { id: 'week', label: 'This Week' },
  { id: 'all', label: 'All-Time' },
];

const PAYMENT_COLORS = {
  UPI: '#EA580C',
  CASH: '#1E293B',
};

export function AnalyticsTab() {
  const { db } = useCanteen();
  const [timeframe, setTimeframe] = useState<AnalyticsTimeframe>('today');

  const analytics = useMemo(
    () => calculateAnalytics(db.orders, timeframe),
    [db.orders, timeframe],
  );

  const pieData = analytics.paymentSplit.filter((item) => item.revenue > 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-extrabold text-[#1E293B] tracking-tight">
            Sales &amp; Analytics
          </h2>
          <p className="text-sm text-slate-500 mt-0.5">
            Live revenue, order volume, payment split, and top canteen items.
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Analytics timeframe"
          className="inline-flex items-center p-1 bg-slate-200/70 rounded-lg self-start"
        >
          {TIMEFRAMES.map((tf) => (
            <button
              key={tf.id}
              type="button"
              role="tab"
              aria-selected={timeframe === tf.id}
              onClick={() => setTimeframe(tf.id)}
              className={`h-8 px-3 rounded-md text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                timeframe === tf.id
                  ? 'bg-white text-[#1E293B] shadow-xs'
                  : 'text-slate-600 hover:text-[#1E293B]'
              }`}
            >
              {tf.label}
            </button>
          ))}
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-semibold text-slate-500">Total Revenue</p>
          <p className="mt-2 text-2xl sm:text-3xl font-extrabold font-mono text-[#1E293B] tabular-nums">
            {formatINR(analytics.totalRevenue)}
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            {analytics.completedOrders} completed · {analytics.activeOrders} active
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-semibold text-slate-500">Total Orders</p>
          <p className="mt-2 text-2xl sm:text-3xl font-extrabold font-mono text-[#1E293B] tabular-nums">
            {analytics.totalOrders}
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            {analytics.cancelledOrders} cancelled excluded
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-semibold text-slate-500">Average Order Value</p>
          <p className="mt-2 text-2xl sm:text-3xl font-extrabold font-mono text-[#1E293B] tabular-nums">
            {formatINR(analytics.averageOrderValue)}
          </p>
          <p className="mt-1 text-xs text-slate-500">Per non-cancelled order</p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-semibold text-slate-500">Pending Payments</p>
          <p className="mt-2 text-2xl sm:text-3xl font-extrabold font-mono text-[#B45309] tabular-nums">
            {analytics.pendingPaymentsCount}
          </p>
          <p className="mt-1 text-xs text-slate-500 font-mono tabular-nums">
            {formatINR(analytics.pendingPaymentsAmount)} unpaid
          </p>
        </div>
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 bg-white border border-slate-200 rounded-xl p-5 flex flex-col">
          <div className="mb-4">
            <h3 className="text-base font-bold text-[#1E293B]">Hourly Sales</h3>
            <p className="text-xs text-slate-500">Revenue distribution by hour of day (₹)</p>
          </div>
          {analytics.hourlySales.length === 0 ? (
            <div className="h-[260px] flex items-center justify-center text-sm text-slate-400">
              No sales recorded for this timeframe yet.
            </div>
          ) : (
            <div className="h-[260px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={analytics.hourlySales} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis
                    dataKey="hour"
                    tick={{ fontSize: 12, fill: '#64748B' }}
                    axisLine={{ stroke: '#CBD5E1' }}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fontSize: 12, fill: '#64748B' }}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(v) => `₹${v}`}
                  />
                  <Tooltip
                    cursor={{ fill: 'rgba(234, 88, 12, 0.08)' }}
                    formatter={(value: unknown) => [formatINR(Number(value)), 'Revenue']}
                    contentStyle={{
                      borderRadius: '10px',
                      border: '1px solid #E2E8F0',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="revenue" fill="#EA580C" radius={[6, 6, 0, 0]} maxBarSize={52} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col">
          <div className="mb-4">
            <h3 className="text-base font-bold text-[#1E293B]">Payment Mode Split</h3>
            <p className="text-xs text-slate-500">UPI vs Cash revenue share</p>
          </div>

          {pieData.length === 0 ? (
            <div className="h-[200px] flex items-center justify-center text-sm text-slate-400">
              No payments yet.
            </div>
          ) : (
            <div className="h-[200px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={pieData}
                    dataKey="revenue"
                    nameKey="label"
                    cx="50%"
                    cy="50%"
                    innerRadius={52}
                    outerRadius={80}
                    paddingAngle={3}
                  >
                    {pieData.map((entry) => (
                      <Cell key={entry.method} fill={PAYMENT_COLORS[entry.method]} />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(value: unknown) => [formatINR(Number(value)), 'Revenue']}
                    contentStyle={{
                      borderRadius: '10px',
                      border: '1px solid #E2E8F0',
                      fontSize: '12px',
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}

          <div className="mt-4 pt-3 border-t border-slate-100 space-y-2 text-sm">
            {analytics.paymentSplit.map((entry) => (
              <div key={entry.method} className="flex items-center justify-between">
                <span className="flex items-center gap-2 text-slate-700 font-medium">
                  <span
                    className="w-2.5 h-2.5 rounded-sm"
                    style={{ backgroundColor: PAYMENT_COLORS[entry.method] }}
                  />
                  {entry.label}
                  <span className="text-xs text-slate-400 tabular-nums">({entry.orders})</span>
                </span>
                <span className="font-mono font-bold text-[#1E293B] tabular-nums">
                  {formatINR(entry.revenue)}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Top Selling Items */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200">
          <h3 className="text-base font-bold text-[#1E293B]">Top Selling Items</h3>
          <p className="text-xs text-slate-500 mt-0.5">Ranked by units sold during selected timeframe</p>
        </div>

        {analytics.topItems.length === 0 ? (
          <p className="p-8 text-center text-sm text-slate-400">No item sales recorded yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-xs font-semibold text-slate-600 border-b border-slate-200">
                <tr>
                  <th className="text-left px-5 py-2.5 w-14">Rank</th>
                  <th className="text-left px-5 py-2.5">Item</th>
                  <th className="text-right px-5 py-2.5">Qty Sold</th>
                  <th className="text-right px-5 py-2.5">Revenue</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {analytics.topItems.slice(0, 8).map((item, idx) => (
                  <tr key={item.menuItemId} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3 font-mono text-xs font-bold text-slate-500 tabular-nums">
                      #{idx + 1}
                    </td>
                    <td className="px-5 py-3 font-semibold text-[#1E293B]">{item.name}</td>
                    <td className="px-5 py-3 text-right font-mono tabular-nums text-slate-700">
                      {item.quantity}
                    </td>
                    <td className="px-5 py-3 text-right font-mono font-bold tabular-nums text-[#1E293B]">
                      {formatINR(item.revenue)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
