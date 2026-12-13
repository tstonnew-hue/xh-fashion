import { useMemo, useState } from 'react';
import { RefreshCw, Search, Trash2 } from 'lucide-react';
import { Order, OrderStatus } from '../../types';
import { useStore } from '../../context/StoreContext';
import { formatFirestoreDate, formatTaka } from '../../utils/format';

const ORDER_STATUSES: OrderStatus[] = [
  'Pending',
  'Processing',
  'Shipped',
  'Delivered',
  'Cancelled',
];

const STATUS_STYLE: Record<OrderStatus, string> = {
  Pending: 'bg-amber-50 text-amber-800 border-amber-200',
  Processing: 'bg-sky-50 text-sky-800 border-sky-200',
  Shipped: 'bg-indigo-50 text-indigo-800 border-indigo-200',
  Delivered: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  Cancelled: 'bg-rose-50 text-rose-800 border-rose-200',
};

interface AdminOrdersTabProps {
  adminToken: string;
  orders: Order[];
  loading: boolean;
  onRefresh: () => Promise<void>;
}

export function AdminOrdersTab({
  adminToken,
  orders,
  loading,
  onRefresh,
}: AdminOrdersTabProps) {
  const { showToast } = useStore();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('All');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return orders.filter((o) => {
      if (statusFilter !== 'All' && o.status !== statusFilter) return false;
      if (q) {
        const hay =
          `${o.orderNumber} ${o.id} ${o.customerName} ${o.phone} ${o.transactionId || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [orders, search, statusFilter]);

  const handleStatusChange = async (orderId: string, nextStatus: OrderStatus) => {
    try {
      const res = await fetch(`/api/admin/orders/${orderId}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({ status: nextStatus }),
      });
      if (!res.ok) {
        const data = (await res.json()) as { error?: string };
        throw new Error(data.error || 'Failed to update status.');
      }
      showToast(`Order marked as ${nextStatus}`, 'success');
      await onRefresh();
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Failed to update status',
        'error',
      );
    }
  };

  const handleDeleteOrder = async (orderId: string) => {
    try {
      const res = await fetch(`/api/admin/orders/${orderId}`, {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${adminToken}`,
        },
      });
      if (!res.ok) {
        const data = (await res.json()) as { error?: string };
        throw new Error(data.error || 'Failed to delete order.');
      }
      setConfirmDeleteId(null);
      showToast('Order removed', 'info');
      await onRefresh();
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Failed to delete order',
        'error',
      );
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-center gap-2 flex-1 max-w-md">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by Order ID, customer name, phone, or TrxID..."
              className="w-full pl-10 pr-4 py-2.5 min-h-[42px] rounded-xl border border-zinc-200 bg-white text-sm"
            />
          </div>
          <button
            type="button"
            onClick={onRefresh}
            className="p-2.5 rounded-xl border border-zinc-200 bg-white text-zinc-600 hover:text-pink-600 cursor-pointer"
            aria-label="Refresh orders"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {['All', ...ORDER_STATUSES].map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                statusFilter === st
                  ? 'bg-zinc-900 text-white'
                  : 'bg-white border border-zinc-200 text-zinc-700 hover:border-pink-300'
              }`}
            >
              {st}
            </button>
          ))}
        </div>
      </div>

      {loading && orders.length === 0 ? (
        <div className="bg-white border border-zinc-200 rounded-2xl p-8 text-center text-sm text-zinc-500">
          Loading orders...
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-white border border-zinc-200 rounded-2xl p-10 text-center text-sm text-zinc-500">
          No orders match your filter.
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((order) => (
            <div
              key={order.id}
              className="bg-white border border-zinc-200 rounded-2xl p-5 space-y-4"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-zinc-100">
                <div className="flex flex-wrap items-center gap-3">
                  <span className="font-mono font-bold text-sm text-zinc-900">
                    {order.orderNumber}
                  </span>
                  <span className="text-xs text-zinc-500">
                    {formatFirestoreDate(order.createdAt)}
                  </span>
                  <span
                    className={`px-2.5 py-0.5 rounded-lg border text-xs font-semibold ${
                      STATUS_STYLE[order.status]
                    }`}
                  >
                    {order.status}
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <select
                    value={order.status}
                    onChange={(e) =>
                      handleStatusChange(order.id, e.target.value as OrderStatus)
                    }
                    className="px-3 py-1.5 rounded-xl border border-zinc-200 bg-zinc-50 text-xs font-semibold text-zinc-800"
                    aria-label={`Change status for ${order.orderNumber}`}
                  >
                    {ORDER_STATUSES.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>

                  {confirmDeleteId === order.id ? (
                    <button
                      type="button"
                      onClick={() => handleDeleteOrder(order.id)}
                      className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-rose-600 text-white hover:bg-rose-700 cursor-pointer"
                    >
                      Confirm Delete
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(order.id)}
                      className="p-2 rounded-xl text-zinc-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                      aria-label="Delete order"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-12 gap-4 text-sm">
                <div className="md:col-span-5 space-y-1">
                  <p className="font-semibold text-zinc-900">
                    {order.customerName}
                  </p>
                  <p className="text-zinc-700 tabular-nums">{order.phone}</p>
                  <p className="text-zinc-600 text-xs leading-relaxed">
                    {order.address}
                  </p>
                  {order.email ? (
                    <p className="text-zinc-500 text-xs">{order.email}</p>
                  ) : null}
                  <div className="pt-2 text-xs">
                    <span className="font-semibold text-zinc-700">Payment: </span>
                    <span className="text-zinc-900">
                      {order.paymentMethod === 'DBBL'
                        ? 'Dutch-Bangla Bank'
                        : 'Cash on Delivery'}
                    </span>
                    {order.transactionId ? (
                      <p className="text-pink-700 font-mono mt-0.5">
                        TrxID / Sender: {order.transactionId}
                      </p>
                    ) : null}
                  </div>
                </div>

                <div className="md:col-span-7 bg-zinc-50 rounded-xl p-3.5 border border-zinc-100 space-y-2">
                  {order.items.map((item, idx) => (
                    <div
                      key={idx}
                      className="flex justify-between gap-2 text-xs text-zinc-700"
                    >
                      <span>
                        <strong className="text-zinc-900">{item.name}</strong> ×{' '}
                        {item.quantity} ({item.size}, {item.color})
                      </span>
                      <span className="font-semibold tabular-nums text-zinc-900 shrink-0">
                        {formatTaka(item.price * item.quantity)}
                      </span>
                    </div>
                  ))}
                  <div className="pt-2 border-t border-zinc-200 flex justify-between text-xs text-zinc-600">
                    <span>
                      Subtotal {formatTaka(order.subtotal)} + Delivery{' '}
                      {formatTaka(order.deliveryCharge)}
                    </span>
                    <span className="text-sm font-bold text-pink-600 tabular-nums">
                      {formatTaka(order.total)}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
