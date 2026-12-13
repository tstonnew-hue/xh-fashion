import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Clock,
  Flame,
  FolderTree,
  KeyRound,
  LayoutDashboard,
  LogOut,
  Package,
  RefreshCw,
  Settings,
  ShoppingBag,
  TrendingUp,
  Wand2,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { Order } from '../types';
import { formatFirestoreDate, formatTaka } from '../utils/format';
import { AdminProductsTab } from '../components/admin/AdminProductsTab';
import { AdminOrdersTab } from '../components/admin/AdminOrdersTab';
import { AdminCategoriesTab } from '../components/admin/AdminCategoriesTab';
import { AdminSettingsTab } from '../components/admin/AdminSettingsTab';
import { AdminPopupTab } from '../components/admin/AdminPopupTab';
import { AdminBuilderTab } from '../components/admin/AdminBuilderTab';
import {
  AdminSession,
  claimAdminPinInFirestore,
  fetchAdminOrdersFromFirestore,
  getAdminGateStatus,
  verifyAdminPinInFirestore,
} from '../utils/firestoreStore';

type AdminTab =
  | 'overview'
  | 'builder'
  | 'products'
  | 'orders'
  | 'categories'
  | 'popup'
  | 'settings';
type PinMode = 'loading' | 'unset' | 'ready';

export function AdminPage() {
  const { products, showToast } = useStore();

  // In-memory PIN gate session (never persisted in localStorage/sessionStorage)
  const [pinMode, setPinMode] = useState<PinMode>('loading');
  const [adminSession, setAdminSession] = useState<AdminSession | null>(null);
  const [pinInput, setPinInput] = useState('');
  const [confirmPinInput, setConfirmPinInput] = useState('');
  const [pinError, setPinError] = useState<string | null>(null);
  const [verifyingPin, setVerifyingPin] = useState(false);

  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [orders, setOrders] = useState<Order[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(false);

  useEffect(() => {
    let active = true;
    getAdminGateStatus()
      .then((res) => {
        if (!active) return;
        setPinMode(res.configured ? 'ready' : 'unset');
      })
      .catch(() => {
        if (!active) return;
        setPinMode('ready');
      });
    return () => {
      active = false;
    };
  }, []);

  const fetchOrders = useCallback(async () => {
    if (!adminSession) return;
    setOrdersLoading(true);
    try {
      const loaded = await fetchAdminOrdersFromFirestore(adminSession);
      setOrders(loaded);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Unable to fetch orders.',
        'error',
      );
    } finally {
      setOrdersLoading(false);
    }
  }, [adminSession, showToast]);

  useEffect(() => {
    if (!adminSession) {
      setOrders([]);
      return;
    }
    fetchOrders();
    const timer = window.setInterval(() => {
      fetchOrders();
    }, 15000);
    return () => {
      window.clearInterval(timer);
    };
  }, [adminSession, fetchOrders]);

  const metrics = useMemo(() => {
    const totalOrders = orders.length;
    const pendingOrders = orders.filter((o) => o.status === 'Pending').length;
    const totalRevenue = orders
      .filter((o) => o.status !== 'Cancelled')
      .reduce((acc, o) => acc + o.total, 0);
    const totalProducts = products.length;
    return { totalOrders, pendingOrders, totalRevenue, totalProducts };
  }, [orders, products]);

  const handlePinSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setPinError(null);
    if (!pinInput.trim()) {
      setPinError('Please enter your access code.');
      return;
    }

    if (pinMode === 'unset') {
      if (pinInput.trim() !== confirmPinInput.trim()) {
        setPinError('Access codes do not match.');
        return;
      }
      setVerifyingPin(true);
      try {
        const session = await claimAdminPinInFirestore(pinInput);
        setAdminSession(session);
        setPinMode('ready');
        setPinInput('');
        setConfirmPinInput('');
        showToast('Admin control panel unlocked', 'success');
      } catch (err) {
        setPinError(
          err instanceof Error
            ? err.message
            : 'Could not initialize access code.',
        );
      } finally {
        setVerifyingPin(false);
      }
      return;
    }

    setVerifyingPin(true);
    try {
      const session = await verifyAdminPinInFirestore(pinInput);
      setAdminSession(session);
      setPinInput('');
      showToast('Admin control panel unlocked', 'success');
    } catch (err) {
      setPinError(
        err instanceof Error ? err.message : 'Unable to verify access code.',
      );
    } finally {
      setVerifyingPin(false);
    }
  };

  const handleLock = () => {
    setAdminSession(null);
    setOrders([]);
    showToast('Admin panel locked', 'info');
  };

  // Single-Step Secret Numeric Access Code Gate (never displays or hints at digits)
  if (!adminSession) {
    return (
      <div className="min-h-[75vh] bg-zinc-50 flex items-center justify-center px-4 py-12">
        <div className="max-w-sm w-full bg-white border border-zinc-200 rounded-3xl p-8 shadow-sm space-y-6">
          <div className="text-center space-y-2">
            <div className="w-12 h-12 rounded-2xl bg-pink-50 text-pink-600 flex items-center justify-center mx-auto">
              <KeyRound className="w-6 h-6" />
            </div>
            <h1 className="font-display text-2xl font-bold text-zinc-900">
              {pinMode === 'unset' ? 'Set Access Code' : 'Admin Access'}
            </h1>
            <p className="text-sm text-zinc-500">
              {pinMode === 'loading'
                ? 'Checking security status...'
                : pinMode === 'unset'
                  ? 'Set your private numeric passcode to initialize the control panel.'
                  : 'Enter your private passcode to open the control panel.'}
            </p>
          </div>

          {pinError && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 text-center">
              {pinError}
            </div>
          )}

          {pinMode !== 'loading' && (
            <form onSubmit={handlePinSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-zinc-700 mb-1.5">
                  Passcode
                </label>
                <input
                  type="password"
                  inputMode="numeric"
                  autoComplete="off"
                  required
                  value={pinInput}
                  onChange={(e) => setPinInput(e.target.value)}
                  placeholder="•••••"
                  className="w-full px-4 py-3 rounded-xl border border-zinc-200 bg-zinc-50 focus:bg-white text-center text-lg tracking-[0.3em] focus:outline-none focus:ring-2 focus:ring-pink-500/30 focus:border-pink-500"
                />
              </div>

              {pinMode === 'unset' && (
                <div>
                  <label className="block text-xs font-semibold text-zinc-700 mb-1.5">
                    Confirm Passcode
                  </label>
                  <input
                    type="password"
                    inputMode="numeric"
                    autoComplete="off"
                    required
                    value={confirmPinInput}
                    onChange={(e) => setConfirmPinInput(e.target.value)}
                    placeholder="•••••"
                    className="w-full px-4 py-3 rounded-xl border border-zinc-200 bg-zinc-50 focus:bg-white text-center text-lg tracking-[0.3em] focus:outline-none focus:ring-2 focus:ring-pink-500/30 focus:border-pink-500"
                  />
                </div>
              )}

              <button
                type="submit"
                disabled={verifyingPin}
                className="w-full py-3.5 rounded-xl text-sm font-semibold text-white bg-gradient-to-r from-pink-500 to-rose-500 hover:from-pink-600 hover:to-rose-600 disabled:opacity-50 cursor-pointer"
              >
                {verifyingPin
                  ? 'Verifying...'
                  : pinMode === 'unset'
                    ? 'Save & Open Control Panel'
                    : 'Enter Control Panel'}
              </button>
            </form>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="bg-zinc-50 min-h-[85vh]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6">
        {/* Admin Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-zinc-900">
              XH Fashion Control Panel
            </h1>
            <p className="text-xs text-zinc-500 mt-0.5 tabular-nums">
              Storefront, Orders, Site Builder &amp; Spotlight Pop-up
            </p>
          </div>

          <div className="flex items-center gap-2 self-start sm:self-auto">
            <button
              type="button"
              onClick={fetchOrders}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-zinc-200 bg-white text-xs font-semibold text-zinc-700 hover:text-pink-600 hover:border-pink-200 transition-colors cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${ordersLoading ? 'animate-spin' : ''}`} />
              <span>Sync</span>
            </button>
            <button
              type="button"
              onClick={handleLock}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-zinc-200 bg-white text-xs font-semibold text-zinc-700 hover:text-rose-600 hover:border-rose-200 transition-colors cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              <span>Lock Panel</span>
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1 border-b border-zinc-200">
          {[
            { id: 'overview', label: 'Dashboard', icon: LayoutDashboard },
            { id: 'builder', label: 'Site Builder', icon: Wand2 },
            { id: 'products', label: 'Products', icon: Package },
            { id: 'orders', label: 'Orders', icon: ShoppingBag },
            { id: 'categories', label: 'Categories', icon: FolderTree },
            { id: 'popup', label: 'Spotlight Popup', icon: Flame },
            { id: 'settings', label: 'Website Settings', icon: Settings },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id as AdminTab)}
                className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-t-xl text-sm font-semibold whitespace-nowrap border-b-2 transition-colors cursor-pointer ${
                  active
                    ? 'border-pink-500 text-pink-600 bg-white'
                    : 'border-transparent text-zinc-600 hover:text-zinc-900'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Dashboard Overview */}
        {activeTab === 'overview' && (
          <div className="space-y-6">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-white border border-zinc-200 rounded-2xl p-5">
                <div className="flex items-center justify-between text-zinc-500 text-xs font-medium mb-2">
                  <span>Total Orders</span>
                  <ShoppingBag className="w-4 h-4 text-pink-500" />
                </div>
                <p className="font-display text-2xl sm:text-3xl font-bold text-zinc-900 tabular-nums">
                  {metrics.totalOrders}
                </p>
              </div>

              <div className="bg-white border border-zinc-200 rounded-2xl p-5">
                <div className="flex items-center justify-between text-zinc-500 text-xs font-medium mb-2">
                  <span>Pending Orders</span>
                  <Clock className="w-4 h-4 text-amber-500" />
                </div>
                <p className="font-display text-2xl sm:text-3xl font-bold text-zinc-900 tabular-nums">
                  {metrics.pendingOrders}
                </p>
              </div>

              <div className="bg-white border border-zinc-200 rounded-2xl p-5">
                <div className="flex items-center justify-between text-zinc-500 text-xs font-medium mb-2">
                  <span>Total Revenue</span>
                  <TrendingUp className="w-4 h-4 text-emerald-500" />
                </div>
                <p className="font-display text-2xl sm:text-3xl font-bold text-pink-600 tabular-nums">
                  {formatTaka(metrics.totalRevenue)}
                </p>
              </div>

              <div className="bg-white border border-zinc-200 rounded-2xl p-5">
                <div className="flex items-center justify-between text-zinc-500 text-xs font-medium mb-2">
                  <span>Total Products</span>
                  <Package className="w-4 h-4 text-zinc-500" />
                </div>
                <p className="font-display text-2xl sm:text-3xl font-bold text-zinc-900 tabular-nums">
                  {metrics.totalProducts}
                </p>
              </div>
            </div>

            {/* Recent Orders Summary */}
            <div className="bg-white border border-zinc-200 rounded-2xl p-6">
              <div className="flex items-center justify-between mb-4">
                <h2 className="font-display text-lg font-bold text-zinc-900">
                  Recent Orders
                </h2>
                <button
                  type="button"
                  onClick={() => setActiveTab('orders')}
                  className="text-xs font-semibold text-pink-600 hover:underline cursor-pointer"
                >
                  Manage All Orders
                </button>
              </div>
              {orders.length === 0 ? (
                <p className="text-sm text-zinc-500 py-6 text-center">
                  No orders yet. Orders placed at checkout will appear here automatically.
                </p>
              ) : (
                <div className="divide-y divide-zinc-100 text-sm">
                  {orders.slice(0, 8).map((o) => (
                    <div
                      key={o.id}
                      className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                    >
                      <div>
                        <span className="font-mono font-bold text-zinc-900 mr-2">
                          {o.orderNumber}
                        </span>
                        <span className="text-zinc-700">{o.customerName}</span>
                        <span className="text-zinc-400 mx-1.5">·</span>
                        <span className="text-zinc-500 tabular-nums">
                          {o.phone}
                        </span>
                      </div>
                      <div className="flex items-center gap-4 text-xs">
                        <span className="text-zinc-500">
                          {formatFirestoreDate(o.createdAt)}
                        </span>
                        <span className="font-semibold text-zinc-800">
                          {o.status}
                        </span>
                        <span className="font-bold text-pink-600 tabular-nums text-sm">
                          {formatTaka(o.total)}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {activeTab === 'builder' && (
          <AdminBuilderTab adminSession={adminSession} />
        )}
        {activeTab === 'products' && (
          <AdminProductsTab adminSession={adminSession} />
        )}
        {activeTab === 'orders' && (
          <AdminOrdersTab
            adminSession={adminSession}
            orders={orders}
            loading={ordersLoading}
            onRefresh={fetchOrders}
          />
        )}
        {activeTab === 'categories' && (
          <AdminCategoriesTab adminSession={adminSession} />
        )}
        {activeTab === 'popup' && <AdminPopupTab adminSession={adminSession} />}
        {activeTab === 'settings' && (
          <AdminSettingsTab adminSession={adminSession} />
        )}
      </div>
    </div>
  );
}
