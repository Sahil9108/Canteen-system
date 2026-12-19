import { useMemo, useState } from 'react';
import { Download, Eye, Search, X } from 'lucide-react';
import { useCanteen } from '../../context/CanteenContext';
import type { Order, OrderStatus, PaymentMethod } from '../../types';
import { COUNTER_PICKUP_ID } from '../../data/seedData';
import {
  filterOrders,
  formatINR,
  formatOrdersCsv,
  getTableDisplayLabel,
  getTableShortBadge,
} from '../../utils/canteenLogic';
import { OrderStatusBadge, PaymentStatusBadge } from '../shared/StatusBadge';

export function TransactionsTab() {
  const { db, updatePaymentStatus, pushToast } = useCanteen();

  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<OrderStatus | 'ALL'>('ALL');
  const [tableId, setTableId] = useState<string>('ALL');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod | 'ALL'>('ALL');
  const [dateFilter, setDateFilter] = useState('');
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);

  const filteredOrders = useMemo(
    () =>
      filterOrders(
        [...db.orders].sort(
          (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
        ),
        {
          search,
          status,
          tableId,
          paymentMethod,
          date: dateFilter || undefined,
        },
      ),
    [dateFilter, db.orders, paymentMethod, search, status, tableId],
  );

  const filteredTotal = useMemo(
    () =>
      filteredOrders
        .filter((o) => o.status !== 'CANCELLED')
        .reduce((acc, o) => acc + o.total, 0),
    [filteredOrders],
  );

  const handleExportCsv = () => {
    if (filteredOrders.length === 0) {
      pushToast('No orders to export with current filters.', 'warning');
      return;
    }
    const csv = formatOrdersCsv(filteredOrders);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ou-canteen-orders-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    pushToast(`Exported ${filteredOrders.length} orders to CSV.`, 'success');
  };

  const resetFilters = () => {
    setSearch('');
    setStatus('ALL');
    setTableId('ALL');
    setPaymentMethod('ALL');
    setDateFilter('');
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-extrabold text-[#1E293B] tracking-tight">
            Transactions Ledger
          </h2>
          <p className="text-sm text-slate-500 mt-0.5 tabular-nums">
            Showing {filteredOrders.length} orders · Net {formatINR(filteredTotal)}
          </p>
        </div>

        <button
          type="button"
          onClick={handleExportCsv}
          className="h-10 px-4 rounded-lg bg-[#1E293B] hover:bg-slate-800 text-white text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 whitespace-nowrap self-start sm:self-auto cursor-pointer"
        >
          <Download className="w-4 h-4" />
          Export CSV
        </button>
      </div>

      {/* Filters */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
        <div className="lg:col-span-2 relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search token, item, name..."
            aria-label="Search transactions"
            className="w-full h-10 pl-9 pr-3 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#EA580C]/30 focus:border-[#EA580C]"
          />
        </div>

        <select
          value={status}
          onChange={(e) => setStatus(e.target.value as OrderStatus | 'ALL')}
          aria-label="Filter by order status"
          className="h-10 px-3 rounded-lg border border-slate-200 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#EA580C]/30"
        >
          <option value="ALL">All Statuses</option>
          <option value="PENDING">Pending</option>
          <option value="PROCESSING">Processing</option>
          <option value="COMPLETED">Completed</option>
          <option value="CANCELLED">Cancelled</option>
        </select>

        <select
          value={tableId}
          onChange={(e) => setTableId(e.target.value)}
          aria-label="Filter by table"
          className="h-10 px-3 rounded-lg border border-slate-200 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#EA580C]/30"
        >
          <option value="ALL">All Tables</option>
          {db.tables.map((t) => (
            <option key={t.id} value={t.id}>
              {t.id}
            </option>
          ))}
          <option value={COUNTER_PICKUP_ID}>Counter</option>
        </select>

        <select
          value={paymentMethod}
          onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod | 'ALL')}
          aria-label="Filter by payment method"
          className="h-10 px-3 rounded-lg border border-slate-200 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#EA580C]/30"
        >
          <option value="ALL">All Payments</option>
          <option value="UPI">UPI</option>
          <option value="CASH">Cash</option>
        </select>

        <input
          type="date"
          value={dateFilter}
          onChange={(e) => setDateFilter(e.target.value)}
          aria-label="Filter by date"
          className="h-10 px-3 rounded-lg border border-slate-200 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#EA580C]/30"
        />
      </div>

      {/* Data table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {filteredOrders.length === 0 ? (
          <div className="py-14 text-center space-y-3">
            <p className="text-sm font-medium text-slate-500">
              No transactions match your current filters.
            </p>
            <button
              type="button"
              onClick={resetFilters}
              className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              Reset Filters
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm whitespace-nowrap">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                <tr>
                  <th className="text-left px-4 py-3">Token</th>
                  <th className="text-left px-4 py-3">Time</th>
                  <th className="text-left px-4 py-3">Table</th>
                  <th className="text-left px-4 py-3">Items</th>
                  <th className="text-right px-4 py-3">Amount</th>
                  <th className="text-left px-4 py-3">Payment</th>
                  <th className="text-left px-4 py-3">Status</th>
                  <th className="text-right px-4 py-3">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredOrders.map((order) => (
                  <tr key={order.id} className="hover:bg-slate-50/80">
                    <td className="px-4 py-3 font-mono font-bold text-[#1E293B] tabular-nums">
                      {order.tokenNumber}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-500 font-mono tabular-nums">
                      {new Date(order.createdAt).toLocaleString('en-IN', {
                        day: '2-digit',
                        month: 'short',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </td>
                    <td className="px-4 py-3 font-medium text-slate-700">
                      {getTableShortBadge(order.tableId)}
                    </td>
                    <td className="px-4 py-3 text-slate-600 max-w-[220px] truncate">
                      {order.items.map((i) => `${i.quantity}× ${i.name}`).join(', ')}
                    </td>
                    <td className="px-4 py-3 text-right font-mono font-bold text-[#1E293B] tabular-nums">
                      {formatINR(order.total)}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-semibold text-slate-700">
                          {order.paymentMethod}
                        </span>
                        <PaymentStatusBadge status={order.paymentStatus} />
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <OrderStatusBadge status={order.status} />
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        {order.status !== 'CANCELLED' && (
                          <button
                            type="button"
                            onClick={() =>
                              updatePaymentStatus(
                                order.id,
                                order.paymentStatus === 'PAID' ? 'UNPAID' : 'PAID',
                              )
                            }
                            className="h-8 px-2.5 rounded-md border border-slate-200 hover:bg-slate-100 text-xs font-semibold text-slate-700 cursor-pointer"
                          >
                            {order.paymentStatus === 'PAID' ? 'Set Unpaid' : 'Mark Paid'}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setSelectedOrder(order)}
                          aria-label={`View details for ${order.tokenNumber}`}
                          className="h-8 w-8 rounded-md border border-slate-200 hover:bg-slate-100 flex items-center justify-center text-slate-600 cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Order detail modal */}
      {selectedOrder && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label={`Details for ${selectedOrder.tokenNumber}`}
        >
          <button
            type="button"
            onClick={() => setSelectedOrder(null)}
            aria-label="Close detail dialog"
            className="absolute inset-0 bg-slate-950/50 cursor-pointer"
          />
          <div className="relative z-10 w-full max-w-md bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h3 className="text-lg font-extrabold font-mono text-[#1E293B] tabular-nums">
                  {selectedOrder.tokenNumber}
                </h3>
                <p className="text-xs text-slate-500">
                  {getTableDisplayLabel(selectedOrder.tableId, db.tables)} ·{' '}
                  {new Date(selectedOrder.createdAt).toLocaleString('en-IN')}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedOrder(null)}
                aria-label="Close"
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-4">
              <div className="flex items-center justify-between">
                <OrderStatusBadge status={selectedOrder.status} />
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold text-slate-600">
                    {selectedOrder.paymentMethod}
                  </span>
                  <PaymentStatusBadge status={selectedOrder.paymentStatus} />
                </div>
              </div>
              <div className="divide-y divide-slate-100 border-t border-b border-slate-100">
                {selectedOrder.items.map((item, idx) => (
                  <div key={`${item.menuItemId}-${idx}`} className="py-2.5 flex justify-between text-sm">
                    <div>
                      <p className="font-medium text-[#1E293B]">
                        {item.quantity} × {item.name}
                      </p>
                      {item.note && <p className="text-xs text-slate-500">Note: {item.note}</p>}
                    </div>
                    <span className="font-mono font-semibold tabular-nums">
                      {formatINR(item.price * item.quantity)}
                    </span>
                  </div>
                ))}
              </div>
              {(selectedOrder.customerName || selectedOrder.customerNote || selectedOrder.cancelReason) && (
                <div className="text-xs text-slate-600 space-y-1">
                  {selectedOrder.customerName && <p>Customer: {selectedOrder.customerName}</p>}
                  {selectedOrder.customerNote && <p>Note: {selectedOrder.customerNote}</p>}
                  {selectedOrder.cancelReason && (
                    <p className="text-red-600 font-medium">Cancel reason: {selectedOrder.cancelReason}</p>
                  )}
                </div>
              )}
              <div className="flex items-center justify-between text-base font-bold text-[#1E293B]">
                <span>Total</span>
                <span className="font-mono tabular-nums">{formatINR(selectedOrder.total)}</span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
