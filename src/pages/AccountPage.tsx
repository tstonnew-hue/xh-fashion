import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CheckCircle2,
  Clock,
  LogOut,
  Package,
  RefreshCw,
  ShoppingBag,
  Truck,
  UserCheck,
  XCircle,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { Order, OrderStatus } from '../types';
import {
  formatFirestoreDate,
  formatTaka,
  validateBdPhone,
  validateEmailOptional,
} from '../utils/format';
import { ProductImage } from '../components/ProductImage';

const PROGRESS_STEPS: OrderStatus[] = [
  'Pending',
  'Processing',
  'Shipped',
  'Delivered',
];

const STATUS_STYLE: Record<OrderStatus, string> = {
  Pending: 'bg-amber-500/15 text-amber-300 border-amber-400/30',
  Processing: 'bg-sky-500/15 text-sky-300 border-sky-400/30',
  Shipped: 'bg-indigo-500/15 text-indigo-300 border-indigo-400/30',
  Delivered: 'bg-emerald-500/15 text-emerald-300 border-emerald-400/30',
  Cancelled: 'bg-rose-500/15 text-rose-300 border-rose-400/30',
};

const STATUS_LABEL_BN: Record<OrderStatus, string> = {
  Pending: 'অপেক্ষমান (Pending)',
  Processing: 'প্রস্তুত হচ্ছে (Processing)',
  Shipped: 'পাঠানো হয়েছে (Shipped)',
  Delivered: 'ডেলিভারি সম্পন্ন (Delivered)',
  Cancelled: 'বাতিল হয়েছে (Cancelled)',
};

export function AccountPage() {
  const {
    customer,
    customerToken,
    setCustomerSession,
    logoutCustomer,
    lang,
    showToast,
  } = useStore();

  const [authTab, setAuthTab] = useState<'login' | 'register'>('login');
  const [identifier, setIdentifier] = useState('');
  const [loginPassword, setLoginPassword] = useState('');

  const [regName, setRegName] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');

  const [authError, setAuthError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [orders, setOrders] = useState<Order[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(false);

  const fetchMyOrders = useCallback(async () => {
    if (!customerToken) return;
    setOrdersLoading(true);
    try {
      const res = await fetch('/api/customer/orders', {
        headers: {
          Authorization: `Bearer ${customerToken}`,
        },
      });
      if (res.status === 401) {
        logoutCustomer();
        return;
      }
      if (!res.ok) {
        throw new Error('Could not load your orders.');
      }
      const data = (await res.json()) as { orders?: Order[] };
      if (Array.isArray(data.orders)) {
        setOrders(data.orders);
      }
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Failed to load orders.',
        'error',
      );
    } finally {
      setOrdersLoading(false);
    }
  }, [customerToken, logoutCustomer, showToast]);

  useEffect(() => {
    if (!customerToken) {
      setOrders([]);
      return;
    }
    fetchMyOrders();
    const timer = window.setInterval(() => {
      fetchMyOrders();
    }, 12000);
    return () => {
      window.clearInterval(timer);
    };
  }, [customerToken, fetchMyOrders]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    if (!identifier.trim() || !loginPassword) {
      setAuthError(
        lang === 'bn'
          ? 'মোবাইল নম্বর বা ইমেইল এবং পাসওয়ার্ড দিন।'
          : 'Please enter your phone/email and password.',
      );
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/customer/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          identifier: identifier.trim(),
          password: loginPassword,
        }),
      });
      const data = (await res.json()) as {
        customer?: {
          id: string;
          name: string;
          phone: string;
          email: string;
          createdAt: string;
        };
        token?: string;
        error?: string;
      };
      if (!res.ok || !data.customer || !data.token) {
        setAuthError(data.error || 'Invalid credentials.');
        return;
      }
      setCustomerSession(data.customer, data.token);
      setLoginPassword('');
      showToast(
        lang === 'bn' ? 'সফলভাবে লগইন হয়েছে' : 'Welcome back!',
        'success',
      );
    } catch {
      setAuthError('Unable to reach server. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);

    const cleanPhone = regPhone.replace(/[\s-]/g, '').trim();
    if (regName.trim().length < 2) {
      setAuthError(
        lang === 'bn'
          ? 'আপনার পূর্ণ নাম লিখুন।'
          : 'Please enter your full name.',
      );
      return;
    }
    if (!validateBdPhone(cleanPhone)) {
      setAuthError(
        lang === 'bn'
          ? 'সঠিক ১১ ডিজিটের মোবাইল নম্বর দিন (01XXXXXXXXX)।'
          : 'Enter a valid 11-digit Bangladeshi phone number (01XXXXXXXXX).',
      );
      return;
    }
    if (!validateEmailOptional(regEmail)) {
      setAuthError('Please enter a valid email address or leave it blank.');
      return;
    }
    if (regPassword.length < 6) {
      setAuthError(
        lang === 'bn'
          ? 'পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।'
          : 'Password must be at least 6 characters long.',
      );
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/customer/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: regName.trim(),
          phone: cleanPhone,
          email: regEmail.trim(),
          password: regPassword,
        }),
      });
      const data = (await res.json()) as {
        customer?: {
          id: string;
          name: string;
          phone: string;
          email: string;
          createdAt: string;
        };
        token?: string;
        error?: string;
      };
      if (!res.ok || !data.customer || !data.token) {
        setAuthError(data.error || 'Could not create account.');
        return;
      }
      setCustomerSession(data.customer, data.token);
      setRegPassword('');
      showToast(
        lang === 'bn'
          ? 'অ্যাকাউন্ট তৈরি হয়েছে!'
          : 'Account created! You can now track all your orders.',
        'success',
      );
    } catch {
      setAuthError('Unable to reach server. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  // Unauthenticated view: Login / Create Account
  if (!customer || !customerToken) {
    return (
      <div className="min-h-[75vh] bg-[var(--xh-bg)] flex items-center justify-center px-4 py-12">
        <div className="max-w-md w-full bg-[var(--xh-surface)] border border-[var(--xh-border)] rounded-3xl p-7 sm:p-8 shadow-lg space-y-6">
          <div className="text-center space-y-2">
            <div className="w-12 h-12 rounded-2xl bg-[var(--xh-accent-soft)] text-[var(--xh-accent)] flex items-center justify-center mx-auto">
              <UserCheck className="w-6 h-6" />
            </div>
            <h1 className="font-display text-2xl font-bold text-[var(--xh-text)]">
              {lang === 'bn'
                ? 'কাস্টমার অ্যাকাউন্ট ও অর্ডার ট্র্যাক'
                : 'My Account & Order Tracking'}
            </h1>
            <p className="text-sm text-[var(--xh-muted)]">
              {lang === 'bn'
                ? 'আপনার অর্ডার প্রসেসিং, ডেলিভারি বা বাতিলের লাইভ অবস্থা দেখতে লগইন বা নতুন অ্যাকাউন্ট খুলুন।'
                : 'Sign in or create an account with your phone number to track live order status.'}
            </p>
          </div>

          <div className="grid grid-cols-2 p-1 rounded-xl bg-[var(--xh-surface-alt)] border border-[var(--xh-border)]">
            <button
              type="button"
              onClick={() => {
                setAuthTab('login');
                setAuthError(null);
              }}
              className={`py-2.5 min-h-[40px] rounded-lg text-sm font-semibold transition-colors cursor-pointer ${
                authTab === 'login'
                  ? 'bg-[var(--xh-accent)] text-[var(--xh-on-accent)] shadow-xs'
                  : 'text-[var(--xh-muted)] hover:text-[var(--xh-text)]'
              }`}
            >
              {lang === 'bn' ? 'লগইন' : 'Sign In'}
            </button>
            <button
              type="button"
              onClick={() => {
                setAuthTab('register');
                setAuthError(null);
              }}
              className={`py-2.5 min-h-[40px] rounded-lg text-sm font-semibold transition-colors cursor-pointer ${
                authTab === 'register'
                  ? 'bg-[var(--xh-accent)] text-[var(--xh-on-accent)] shadow-xs'
                  : 'text-[var(--xh-muted)] hover:text-[var(--xh-text)]'
              }`}
            >
              {lang === 'bn' ? 'নতুন অ্যাকাউন্ট' : 'Create Account'}
            </button>
          </div>

          {authError && (
            <div className="p-3.5 rounded-xl bg-rose-500/15 border border-rose-400/30 text-xs text-rose-300">
              {authError}
            </div>
          )}

          {authTab === 'login' ? (
            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[var(--xh-text)] mb-1.5">
                  {lang === 'bn'
                    ? 'মোবাইল নম্বর অথবা ইমেইল *'
                    : 'Phone Number or Email *'}
                </label>
                <input
                  type="text"
                  required
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder="01XXXXXXXXX or email"
                  className="w-full px-4 py-3 min-h-[46px] rounded-xl border border-[var(--xh-border)] bg-[var(--xh-surface-alt)] text-[var(--xh-text)] placeholder:text-[var(--xh-muted)] text-sm focus:outline-none focus:ring-2 focus:ring-[var(--xh-accent)]/35 focus:border-[var(--xh-accent)]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[var(--xh-text)] mb-1.5">
                  {lang === 'bn' ? 'পাসওয়ার্ড *' : 'Password *'}
                </label>
                <input
                  type="password"
                  required
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full px-4 py-3 min-h-[46px] rounded-xl border border-[var(--xh-border)] bg-[var(--xh-surface-alt)] text-[var(--xh-text)] placeholder:text-[var(--xh-muted)] text-sm focus:outline-none focus:ring-2 focus:ring-[var(--xh-accent)]/35 focus:border-[var(--xh-accent)]"
                />
              </div>
              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3.5 min-h-[48px] rounded-xl text-sm font-semibold text-[var(--xh-on-accent)] bg-[var(--xh-accent)] hover:bg-[var(--xh-accent-hover)] disabled:opacity-50 cursor-pointer"
              >
                {submitting
                  ? lang === 'bn'
                    ? 'অপেক্ষা করুন...'
                    : 'Signing in...'
                  : lang === 'bn'
                    ? 'লগইন করুন'
                    : 'Sign In'}
              </button>
            </form>
          ) : (
            <form onSubmit={handleRegister} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[var(--xh-text)] mb-1.5">
                  {lang === 'bn' ? 'পূর্ণ নাম *' : 'Full Name *'}
                </label>
                <input
                  type="text"
                  required
                  value={regName}
                  onChange={(e) => setRegName(e.target.value)}
                  placeholder="e.g. Nadia Rahman"
                  className="w-full px-4 py-3 min-h-[46px] rounded-xl border border-[var(--xh-border)] bg-[var(--xh-surface-alt)] text-[var(--xh-text)] placeholder:text-[var(--xh-muted)] text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[var(--xh-text)] mb-1.5">
                  {lang === 'bn'
                    ? 'মোবাইল নম্বর (বাংলাদেশ) *'
                    : 'Phone Number (Bangladesh) *'}
                </label>
                <input
                  type="tel"
                  required
                  inputMode="numeric"
                  maxLength={11}
                  value={regPhone}
                  onChange={(e) => setRegPhone(e.target.value.replace(/[^0-9]/g, ''))}
                  placeholder="01XXXXXXXXX"
                  className="w-full px-4 py-3 min-h-[46px] rounded-xl border border-[var(--xh-border)] bg-[var(--xh-surface-alt)] text-[var(--xh-text)] placeholder:text-[var(--xh-muted)] text-sm tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[var(--xh-text)] mb-1.5">
                  {lang === 'bn' ? 'ইমেইল (ঐচ্ছিক)' : 'Email (Optional)'}
                </label>
                <input
                  type="email"
                  value={regEmail}
                  onChange={(e) => setRegEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full px-4 py-3 min-h-[46px] rounded-xl border border-[var(--xh-border)] bg-[var(--xh-surface-alt)] text-[var(--xh-text)] placeholder:text-[var(--xh-muted)] text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[var(--xh-text)] mb-1.5">
                  {lang === 'bn'
                    ? 'পাসওয়ার্ড (কমপক্ষে ৬ অক্ষর) *'
                    : 'Password (min 6 chars) *'}
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={regPassword}
                  onChange={(e) => setRegPassword(e.target.value)}
                  placeholder="Create a password"
                  className="w-full px-4 py-3 min-h-[46px] rounded-xl border border-[var(--xh-border)] bg-[var(--xh-surface-alt)] text-[var(--xh-text)] placeholder:text-[var(--xh-muted)] text-sm"
                />
              </div>
              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3.5 min-h-[48px] rounded-xl text-sm font-semibold text-[var(--xh-on-accent)] bg-[var(--xh-accent)] hover:bg-[var(--xh-accent-hover)] disabled:opacity-50 cursor-pointer"
              >
                {submitting
                  ? lang === 'bn'
                    ? 'তৈরি হচ্ছে...'
                    : 'Creating Account...'
                  : lang === 'bn'
                    ? 'অ্যাকাউন্ট তৈরি করুন'
                    : 'Create Account'}
              </button>
            </form>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="bg-[var(--xh-bg)] min-h-[80vh]">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-6">
        {/* Customer Profile Banner */}
        <div className="bg-[var(--xh-surface)] border border-[var(--xh-border)] rounded-3xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-[var(--xh-text)]">
              {customer.name}
            </h1>
            <p className="text-sm text-[var(--xh-muted)] tabular-nums">
              {customer.phone}
              {customer.email ? ` · ${customer.email}` : ''}
            </p>
          </div>

          <div className="flex items-center gap-2.5 self-start sm:self-auto">
            <button
              type="button"
              onClick={fetchMyOrders}
              className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[42px] rounded-xl border border-[var(--xh-border)] bg-[var(--xh-surface-alt)] text-xs font-semibold text-[var(--xh-text)] hover:border-[var(--xh-accent)] transition-colors cursor-pointer"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${ordersLoading ? 'animate-spin' : ''}`}
              />
              <span>{lang === 'bn' ? 'রিফ্রেশ' : 'Refresh'}</span>
            </button>
            <button
              type="button"
              onClick={logoutCustomer}
              className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[42px] rounded-xl border border-[var(--xh-border)] bg-[var(--xh-surface-alt)] text-xs font-semibold text-[var(--xh-text)] hover:text-rose-400 transition-colors cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>{lang === 'bn' ? 'লগআউট' : 'Sign Out'}</span>
            </button>
          </div>
        </div>

        {/* Orders List */}
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-xl font-bold text-[var(--xh-text)]">
              {lang === 'bn' ? 'আমার অর্ডারসমূহ' : 'My Orders'}{' '}
              <span className="text-sm font-normal text-[var(--xh-muted)] tabular-nums">
                ({orders.length})
              </span>
            </h2>
            <Link
              to="/shop"
              className="text-xs font-semibold text-[var(--xh-accent)] hover:underline"
            >
              {lang === 'bn' ? 'শপিং চালিয়ে যান →' : 'Continue Shopping →'}
            </Link>
          </div>

          {ordersLoading && orders.length === 0 ? (
            <div className="bg-[var(--xh-surface)] border border-[var(--xh-border)] rounded-2xl p-10 text-center text-sm text-[var(--xh-muted)]">
              Loading your orders...
            </div>
          ) : orders.length === 0 ? (
            <div className="bg-[var(--xh-surface)] border border-[var(--xh-border)] rounded-3xl p-12 text-center space-y-4">
              <div className="w-14 h-14 rounded-2xl bg-[var(--xh-accent-soft)] text-[var(--xh-accent)] flex items-center justify-center mx-auto">
                <ShoppingBag className="w-7 h-7" />
              </div>
              <div className="space-y-1">
                <p className="font-display text-lg font-bold text-[var(--xh-text)]">
                  {lang === 'bn' ? 'এখনও কোনো অর্ডার নেই' : 'No orders found yet'}
                </p>
                <p className="text-sm text-[var(--xh-muted)] max-w-md mx-auto">
                  {lang === 'bn'
                    ? `আপনার ${customer.phone} নম্বর দিয়ে অর্ডার করলে এখানে লাইভ স্ট্যাটাস দেখতে পাবেন।`
                    : `Orders placed using your account or phone number (${customer.phone}) will appear here automatically.`}
                </p>
              </div>
              <Link
                to="/shop"
                className="inline-flex items-center justify-center px-6 py-3 min-h-[44px] rounded-xl text-sm font-semibold text-[var(--xh-on-accent)] bg-[var(--xh-accent)]"
              >
                {lang === 'bn' ? 'কালেকশন দেখুন' : 'Explore Collection'}
              </Link>
            </div>
          ) : (
            <div className="space-y-4">
              {orders.map((order) => {
                const activeStepIndex = PROGRESS_STEPS.indexOf(order.status);
                const isCancelled = order.status === 'Cancelled';

                return (
                  <div
                    key={order.id}
                    className="bg-[var(--xh-surface)] border border-[var(--xh-border)] rounded-2xl p-5 sm:p-6 space-y-5"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[var(--xh-border)]">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2.5 flex-wrap">
                          <span className="font-mono font-bold text-base text-[var(--xh-text)]">
                            {order.orderNumber}
                          </span>
                          <span
                            className={`px-2.5 py-0.5 rounded-lg border text-xs font-semibold ${
                              STATUS_STYLE[order.status]
                            }`}
                          >
                            {lang === 'bn'
                              ? STATUS_LABEL_BN[order.status]
                              : order.status}
                          </span>
                        </div>
                        <p className="text-xs text-[var(--xh-muted)]">
                          Placed on {formatFirestoreDate(order.createdAt)}
                        </p>
                      </div>

                      <div className="text-left sm:text-right">
                        <p className="text-xs text-[var(--xh-muted)]">
                          {order.paymentMethod === 'DBBL'
                            ? 'Dutch-Bangla Bank'
                            : 'Cash on Delivery'}
                        </p>
                        <p className="font-display text-lg font-bold text-[var(--xh-accent)] tabular-nums">
                          {formatTaka(order.total)}
                        </p>
                      </div>
                    </div>

                    {/* Visual Order Status Progress */}
                    {isCancelled ? (
                      <div className="flex items-center gap-2.5 p-3.5 rounded-xl bg-rose-500/15 border border-rose-400/30 text-xs font-semibold text-rose-300">
                        <XCircle className="w-4 h-4 shrink-0" />
                        <span>
                          {lang === 'bn'
                            ? 'এই অর্ডারটি অ্যাডমিন কর্তৃক বাতিল করা হয়েছে।'
                            : 'This order has been cancelled.'}
                        </span>
                      </div>
                    ) : (
                      <div className="grid grid-cols-4 gap-2">
                        {PROGRESS_STEPS.map((step, idx) => {
                          const completed = activeStepIndex >= idx;
                          const Icon =
                            idx === 0
                              ? Clock
                              : idx === 1
                                ? Package
                                : idx === 2
                                  ? Truck
                                  : CheckCircle2;
                          return (
                            <div
                              key={step}
                              className={`p-2.5 rounded-xl border text-center transition-colors ${
                                completed
                                  ? 'border-[var(--xh-accent)] bg-[var(--xh-accent-soft)] text-[var(--xh-accent)]'
                                  : 'border-[var(--xh-border)] bg-[var(--xh-surface-alt)] text-[var(--xh-muted)]'
                              }`}
                            >
                              <Icon className="w-4 h-4 mx-auto mb-1" />
                              <span className="block text-[11px] font-semibold truncate">
                                {step}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {/* Items & Delivery Details */}
                    <div className="grid grid-cols-1 md:grid-cols-12 gap-4 text-sm">
                      <div className="md:col-span-7 space-y-2.5">
                        {order.items.map((item, idx) => (
                          <div
                            key={`${item.productId}-${idx}`}
                            className="flex items-center gap-3 p-2.5 rounded-xl bg-[var(--xh-surface-alt)] border border-[var(--xh-border)]"
                          >
                            <div className="w-12 h-14 rounded-lg overflow-hidden bg-[var(--xh-surface)] border border-[var(--xh-border)] shrink-0">
                              <ProductImage
                                src={item.image}
                                alt={item.name}
                                className="w-full h-full object-cover"
                              />
                            </div>
                            <div className="flex-1 min-w-0">
                              <p className="font-semibold text-[var(--xh-text)] truncate text-xs sm:text-sm">
                                {item.name}
                              </p>
                              <p className="text-xs text-[var(--xh-muted)]">
                                {item.size} · {item.color} · Qty {item.quantity}
                              </p>
                            </div>
                            <span className="font-semibold text-[var(--xh-text)] tabular-nums text-xs sm:text-sm shrink-0">
                              {formatTaka(item.price * item.quantity)}
                            </span>
                          </div>
                        ))}
                      </div>

                      <div className="md:col-span-5 bg-[var(--xh-surface-alt)] border border-[var(--xh-border)] rounded-xl p-4 space-y-2 text-xs text-[var(--xh-muted)]">
                        <p className="font-semibold text-[var(--xh-text)] text-sm">
                          Delivery Details
                        </p>
                        <p>{order.address}</p>
                        {order.transactionId && (
                          <p className="font-mono text-[var(--xh-accent)]">
                            DBBL TrxID: {order.transactionId}
                          </p>
                        )}
                        <div className="pt-2 border-t border-[var(--xh-border)] space-y-1">
                          <div className="flex justify-between">
                            <span>Subtotal</span>
                            <span className="tabular-nums font-medium text-[var(--xh-text)]">
                              {formatTaka(order.subtotal)}
                            </span>
                          </div>
                          <div className="flex justify-between">
                            <span>Delivery</span>
                            <span className="tabular-nums font-medium text-[var(--xh-text)]">
                              {order.deliveryCharge === 0
                                ? 'Free'
                                : formatTaka(order.deliveryCharge)}
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
