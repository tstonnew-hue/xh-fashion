import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Check,
  CheckCircle2,
  Copy,
  CreditCard,
  Lock,
  ShoppingBag,
  Truck,
} from 'lucide-react';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { db } from '../firebase';
import { useStore } from '../context/StoreContext';
import { PaymentMethod } from '../types';
import {
  formatTaka,
  generateOrderNumber,
  generateSafeId,
  validateBdPhone,
  validateEmailOptional,
} from '../utils/format';
import { t } from '../utils/i18n';
import { ProductImage } from '../components/ProductImage';

interface OrderConfirmation {
  orderId: string;
  orderNumber: string;
  total: number;
  paymentMethod: PaymentMethod;
}

export function CheckoutPage() {
  const {
    cart,
    cartSubtotal,
    clearCart,
    settings,
    lang,
    customer,
    customerToken,
    showToast,
    trackEvent,
  } = useStore();

  const [fullName, setFullName] = useState(customer?.name || '');
  const [phone, setPhone] = useState(customer?.phone || '');
  const [address, setAddress] = useState('');
  const [email, setEmail] = useState(customer?.email || '');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('COD');
  const [transactionId, setTransactionId] = useState('');

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [copiedDbbl, setCopiedDbbl] = useState(false);
  const [confirmedOrder, setConfirmedOrder] =
    useState<OrderConfirmation | null>(null);

  useEffect(() => {
    if (customer) {
      setFullName((prev) => prev || customer.name);
      setPhone((prev) => prev || customer.phone);
      setEmail((prev) => prev || customer.email);
    }
  }, [customer]);

  const isFreeDelivery =
    settings.freeShippingThreshold > 0 &&
    cartSubtotal >= settings.freeShippingThreshold;
  const deliveryFee =
    cart.length === 0 ? 0 : isFreeDelivery ? 0 : settings.deliveryCharge;
  const grandTotal = cartSubtotal + deliveryFee;

  const handleCopyDbbl = async () => {
    const acc = settings.dbblAccountNumber?.trim();
    if (!acc) return;
    try {
      await navigator.clipboard.writeText(acc);
      setCopiedDbbl(true);
      showToast('DBBL Account Number copied', 'success');
      window.setTimeout(() => setCopiedDbbl(false), 2500);
    } catch {
      showToast('Unable to copy automatically. Please select and copy.', 'info');
    }
  };

  const validateForm = (): boolean => {
    const nextErrors: Record<string, string> = {};
    if (fullName.trim().length < 2 || fullName.trim().length > 120) {
      nextErrors.fullName = 'Please enter your full name (2–120 characters).';
    }
    const cleanPhone = phone.replace(/[\s-]/g, '');
    if (!validateBdPhone(cleanPhone)) {
      nextErrors.phone =
        'Enter a valid 11-digit Bangladeshi mobile number (01XXXXXXXXX).';
    }
    if (address.trim().length < 5 || address.trim().length > 500) {
      nextErrors.address =
        'Please enter your full delivery address (at least 5 characters).';
    }
    if (!validateEmailOptional(email)) {
      nextErrors.email = 'Please enter a valid email address or leave it blank.';
    }
    if (paymentMethod === 'DBBL') {
      if (transactionId.trim().length < 3 || transactionId.trim().length > 120) {
        nextErrors.transactionId =
          'Please enter the DBBL Transaction ID or Sender Account Number.';
      }
    }
    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (cart.length === 0) {
      showToast('Your shopping bag is empty.', 'error');
      return;
    }
    if (!validateForm()) return;

    setSubmitting(true);
    const orderId = generateSafeId('ord');
    const orderNumber = generateOrderNumber();
    const cleanPhone = phone.replace(/[\s-]/g, '').trim();

    const itemsPayload = cart.slice(0, 50).map((item) => ({
      productId: item.productId,
      name: item.name,
      price: Math.round(item.price),
      quantity: item.quantity,
      size: item.size,
      color: item.color,
      image: item.image,
    }));

    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    if (customerToken) {
      headers.Authorization = `Bearer ${customerToken}`;
    }

    try {
      const res = await fetch('/api/orders', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          id: orderId,
          orderNumber,
          customerName: fullName.trim().slice(0, 120),
          phone: cleanPhone,
          address: address.trim().slice(0, 500),
          email: email.trim().slice(0, 160),
          paymentMethod,
          transactionId:
            paymentMethod === 'DBBL' ? transactionId.trim().slice(0, 120) : '',
          items: itemsPayload,
        }),
      });

      const resData = (await res.json()) as {
        order?: { id: string; orderNumber: string; total: number };
        error?: string;
      };

      if (!res.ok || !resData.order) {
        throw new Error(resData.error || 'Could not place your order.');
      }

      setDoc(doc(db, 'orders', orderId), {
        orderNumber,
        customerName: fullName.trim().slice(0, 120),
        phone: cleanPhone,
        address: address.trim().slice(0, 500),
        email: email.trim().slice(0, 160),
        paymentMethod,
        transactionId:
          paymentMethod === 'DBBL' ? transactionId.trim().slice(0, 120) : '',
        items: itemsPayload,
        subtotal: Math.round(cartSubtotal),
        deliveryCharge: Math.round(deliveryFee),
        total: Math.round(grandTotal),
        status: 'Pending',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      }).catch(() => {});

      trackEvent('purchase', {
        transaction_id: orderNumber,
        value: resData.order.total,
        currency: 'BDT',
      });
      clearCart();
      setConfirmedOrder({
        orderId: resData.order.id,
        orderNumber: resData.order.orderNumber,
        total: resData.order.total,
        paymentMethod,
      });
    } catch (err) {
      showToast(
        err instanceof Error
          ? err.message
          : 'Could not place your order. Please try again.',
        'error',
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (cart.length === 0 && !confirmedOrder) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-20 text-center">
        <div className="w-16 h-16 rounded-2xl bg-[var(--xh-accent-soft)] text-[var(--xh-accent)] flex items-center justify-center mx-auto mb-4">
          <ShoppingBag className="w-8 h-8" />
        </div>
        <h1 className="font-display text-2xl font-bold text-[var(--xh-text)] mb-2">
          {t(lang, 'emptyCart')}
        </h1>
        <p className="text-sm text-[var(--xh-muted)] mb-6">
          Add items to your bag before checking out.
        </p>
        <Link
          to="/shop"
          className="inline-flex items-center justify-center px-6 py-3 min-h-[44px] rounded-xl text-sm font-semibold text-[var(--xh-on-accent)] bg-[var(--xh-accent)] hover:bg-[var(--xh-accent-hover)]"
        >
          {t(lang, 'continueShopping')}
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-12">
      <div className="pb-6 border-b border-[var(--xh-border)] mb-8 flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-[var(--xh-text)]">
            {t(lang, 'checkoutTitle')}
          </h1>
          <p className="text-sm text-[var(--xh-muted)] mt-1">
            Fast nationwide delivery across Bangladesh · Cash on Delivery &amp; DBBL
          </p>
        </div>
        {!customer && (
          <Link
            to="/account"
            className="text-xs font-semibold text-[var(--xh-accent)] hover:underline"
          >
            Sign in or create an account to track your order →
          </Link>
        )}
      </div>

      <form
        onSubmit={handleSubmit}
        noValidate
        className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start"
      >
        {/* Customer & Payment Form */}
        <div className="lg:col-span-7 space-y-6">
          <div className="bg-[var(--xh-surface)] border border-[var(--xh-border)] rounded-2xl p-6 space-y-5">
            <h2 className="font-display text-lg font-bold text-[var(--xh-text)]">
              Delivery Information
            </h2>

            <div>
              <label
                htmlFor="fullName"
                className="block text-sm font-medium text-[var(--xh-text)] mb-1.5"
              >
                {t(lang, 'fullName')}{' '}
                <span className="text-[var(--xh-accent)]">*</span>
              </label>
              <input
                id="fullName"
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="e.g. Nadia Rahman"
                className={`w-full px-4 py-3 min-h-[46px] rounded-xl border text-sm text-[var(--xh-text)] bg-[var(--xh-surface-alt)] placeholder:text-[var(--xh-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--xh-accent)]/35 transition-all ${
                  errors.fullName
                    ? 'border-rose-500'
                    : 'border-[var(--xh-border)] focus:border-[var(--xh-accent)]'
                }`}
              />
              {errors.fullName && (
                <p className="text-xs text-rose-400 mt-1.5">{errors.fullName}</p>
              )}
            </div>

            <div>
              <label
                htmlFor="phone"
                className="block text-sm font-medium text-[var(--xh-text)] mb-1.5"
              >
                {t(lang, 'phone')}{' '}
                <span className="text-[var(--xh-accent)]">*</span>
              </label>
              <input
                id="phone"
                type="tel"
                required
                inputMode="numeric"
                maxLength={11}
                value={phone}
                onChange={(e) => setPhone(e.target.value.replace(/[^0-9]/g, ''))}
                placeholder="01XXXXXXXXX"
                className={`w-full px-4 py-3 min-h-[46px] rounded-xl border text-sm text-[var(--xh-text)] bg-[var(--xh-surface-alt)] placeholder:text-[var(--xh-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--xh-accent)]/35 tabular-nums transition-all ${
                  errors.phone
                    ? 'border-rose-500'
                    : 'border-[var(--xh-border)] focus:border-[var(--xh-accent)]'
                }`}
              />
              <p className="text-xs text-[var(--xh-muted)] mt-1">
                {t(lang, 'phoneHint')}
              </p>
              {errors.phone && (
                <p className="text-xs text-rose-400 mt-1">{errors.phone}</p>
              )}
            </div>

            <div>
              <label
                htmlFor="address"
                className="block text-sm font-medium text-[var(--xh-text)] mb-1.5"
              >
                {t(lang, 'address')}{' '}
                <span className="text-[var(--xh-accent)]">*</span>
              </label>
              <textarea
                id="address"
                rows={3}
                required
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="House, Road, Area / Thana, District (e.g. House 18, Road 7, Dhanmondi, Dhaka)"
                className={`w-full px-4 py-3 rounded-xl border text-sm text-[var(--xh-text)] bg-[var(--xh-surface-alt)] placeholder:text-[var(--xh-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--xh-accent)]/35 transition-all ${
                  errors.address
                    ? 'border-rose-500'
                    : 'border-[var(--xh-border)] focus:border-[var(--xh-accent)]'
                }`}
              />
              {errors.address && (
                <p className="text-xs text-rose-400 mt-1.5">{errors.address}</p>
              )}
            </div>

            <div>
              <label
                htmlFor="email"
                className="block text-sm font-medium text-[var(--xh-text)] mb-1.5"
              >
                {t(lang, 'emailOptional')}
              </label>
              <input
                id="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com (optional)"
                className={`w-full px-4 py-3 min-h-[46px] rounded-xl border text-sm text-[var(--xh-text)] bg-[var(--xh-surface-alt)] placeholder:text-[var(--xh-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--xh-accent)]/35 transition-all ${
                  errors.email
                    ? 'border-rose-500'
                    : 'border-[var(--xh-border)] focus:border-[var(--xh-accent)]'
                }`}
              />
              {errors.email && (
                <p className="text-xs text-rose-400 mt-1.5">{errors.email}</p>
              )}
            </div>
          </div>

          {/* Payment Method */}
          <div className="bg-[var(--xh-surface)] border border-[var(--xh-border)] rounded-2xl p-6 space-y-4">
            <h2 className="font-display text-lg font-bold text-[var(--xh-text)]">
              {t(lang, 'paymentMethod')}{' '}
              <span className="text-[var(--xh-accent)]">*</span>
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setPaymentMethod('COD')}
                className={`text-left p-4 rounded-2xl border-2 transition-all cursor-pointer flex items-start gap-3 min-h-[76px] ${
                  paymentMethod === 'COD'
                    ? 'border-[var(--xh-accent)] bg-[var(--xh-accent-soft)]'
                    : 'border-[var(--xh-border)] bg-[var(--xh-surface-alt)] hover:border-[var(--xh-accent)]'
                }`}
              >
                <div
                  className={`w-5 h-5 rounded-full border-2 mt-0.5 flex items-center justify-center shrink-0 ${
                    paymentMethod === 'COD'
                      ? 'border-[var(--xh-accent)]'
                      : 'border-[var(--xh-muted)]'
                  }`}
                >
                  {paymentMethod === 'COD' && (
                    <span className="w-2.5 h-2.5 rounded-full bg-[var(--xh-accent)]" />
                  )}
                </div>
                <div>
                  <div className="flex items-center gap-1.5 font-semibold text-sm text-[var(--xh-text)]">
                    <Truck className="w-4 h-4 text-[var(--xh-accent)]" />
                    <span>{t(lang, 'cod')}</span>
                  </div>
                  <p className="text-xs text-[var(--xh-muted)] mt-1">
                    {t(lang, 'codDesc')}
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setPaymentMethod('DBBL')}
                className={`text-left p-4 rounded-2xl border-2 transition-all cursor-pointer flex items-start gap-3 min-h-[76px] ${
                  paymentMethod === 'DBBL'
                    ? 'border-[var(--xh-accent)] bg-[var(--xh-accent-soft)]'
                    : 'border-[var(--xh-border)] bg-[var(--xh-surface-alt)] hover:border-[var(--xh-accent)]'
                }`}
              >
                <div
                  className={`w-5 h-5 rounded-full border-2 mt-0.5 flex items-center justify-center shrink-0 ${
                    paymentMethod === 'DBBL'
                      ? 'border-[var(--xh-accent)]'
                      : 'border-[var(--xh-muted)]'
                  }`}
                >
                  {paymentMethod === 'DBBL' && (
                    <span className="w-2.5 h-2.5 rounded-full bg-[var(--xh-accent)]" />
                  )}
                </div>
                <div>
                  <div className="flex items-center gap-1.5 font-semibold text-sm text-[var(--xh-text)]">
                    <CreditCard className="w-4 h-4 text-[var(--xh-accent)]" />
                    <span>{t(lang, 'dbbl')}</span>
                  </div>
                  <p className="text-xs text-[var(--xh-muted)] mt-1">
                    {t(lang, 'dbblDesc')}
                  </p>
                </div>
              </button>
            </div>

            {paymentMethod === 'DBBL' && (
              <div className="rounded-2xl border border-[var(--xh-accent)]/40 bg-[var(--xh-accent-soft)] p-5 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wide text-[var(--xh-accent)]">
                      {t(lang, 'dbblAccountLabel')}
                    </p>
                    <p className="font-mono text-lg font-bold text-[var(--xh-text)] mt-0.5 tabular-nums">
                      {settings.dbblAccountNumber?.trim() || '1477348995633'}
                    </p>
                    {settings.dbblAccountName ? (
                      <p className="text-xs text-[var(--xh-muted)] mt-0.5">
                        Account Name: {settings.dbblAccountName}
                      </p>
                    ) : null}
                  </div>
                  <button
                    type="button"
                    onClick={handleCopyDbbl}
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 min-h-[44px] rounded-xl bg-[var(--xh-surface)] border border-[var(--xh-border)] text-xs font-semibold text-[var(--xh-text)] hover:border-[var(--xh-accent)] transition-colors shrink-0 cursor-pointer"
                  >
                    {copiedDbbl ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                        <span>{t(lang, 'copied')}</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5 text-[var(--xh-accent)]" />
                        <span>{t(lang, 'copyAccount')}</span>
                      </>
                    )}
                  </button>
                </div>

                <div>
                  <label
                    htmlFor="transactionId"
                    className="block text-sm font-medium text-[var(--xh-text)] mb-1.5"
                  >
                    {t(lang, 'transactionId')}{' '}
                    <span className="text-[var(--xh-accent)]">*</span>
                  </label>
                  <input
                    id="transactionId"
                    type="text"
                    required
                    value={transactionId}
                    onChange={(e) => setTransactionId(e.target.value)}
                    placeholder="Enter DBBL Transaction ID or Sender Number"
                    className={`w-full px-4 py-3 min-h-[46px] rounded-xl border text-sm text-[var(--xh-text)] bg-[var(--xh-surface)] focus:outline-none focus:ring-2 focus:ring-[var(--xh-accent)]/35 transition-all ${
                      errors.transactionId
                        ? 'border-rose-500'
                        : 'border-[var(--xh-border)] focus:border-[var(--xh-accent)]'
                    }`}
                  />
                  {errors.transactionId && (
                    <p className="text-xs text-rose-400 mt-1.5">
                      {errors.transactionId}
                    </p>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Order Summary */}
        <div className="lg:col-span-5 bg-[var(--xh-surface)] border border-[var(--xh-border)] rounded-2xl p-6 space-y-5 lg:sticky lg:top-24">
          <h2 className="font-display text-lg font-bold text-[var(--xh-text)]">
            Order Summary
          </h2>

          <div className="divide-y divide-[var(--xh-border)] max-h-80 overflow-y-auto pr-1">
            {cart.map((item) => (
              <div key={item.key} className="py-3 flex items-center gap-3">
                <div className="w-14 h-16 rounded-xl overflow-hidden bg-[var(--xh-surface-alt)] border border-[var(--xh-border)] shrink-0">
                  <ProductImage
                    src={item.image}
                    alt={item.name}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-[var(--xh-text)] truncate">
                    {item.name}
                  </p>
                  <p className="text-xs text-[var(--xh-muted)]">
                    {[item.size, item.color, `Qty ${item.quantity}`]
                      .filter(Boolean)
                      .join(' · ')}
                  </p>
                </div>
                <span className="text-sm font-bold text-[var(--xh-text)] tabular-nums shrink-0">
                  {formatTaka(item.price * item.quantity)}
                </span>
              </div>
            ))}
          </div>

          <div className="pt-3 border-t border-[var(--xh-border)] space-y-2 text-sm">
            <div className="flex justify-between text-[var(--xh-muted)]">
              <span>{t(lang, 'subtotal')}</span>
              <span className="font-semibold text-[var(--xh-text)] tabular-nums">
                {formatTaka(cartSubtotal)}
              </span>
            </div>
            <div className="flex justify-between text-[var(--xh-muted)]">
              <span>{t(lang, 'deliveryCharge')}</span>
              <span className="font-semibold text-[var(--xh-text)] tabular-nums">
                {isFreeDelivery ? (
                  <span className="text-emerald-400">
                    {t(lang, 'freeDelivery')}
                  </span>
                ) : (
                  formatTaka(deliveryFee)
                )}
              </span>
            </div>
            <div className="flex justify-between text-lg font-bold text-[var(--xh-text)] pt-3 border-t border-[var(--xh-border)]">
              <span>{t(lang, 'total')}</span>
              <span className="tabular-nums text-[var(--xh-accent)]">
                {formatTaka(grandTotal)}
              </span>
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full min-h-[50px] px-6 py-3.5 rounded-xl text-sm font-semibold text-[var(--xh-on-accent)] bg-[var(--xh-accent)] hover:bg-[var(--xh-accent-hover)] active:scale-[0.98] disabled:opacity-60 transition-all shadow-md flex items-center justify-center gap-2 cursor-pointer"
          >
            <Lock className="w-4 h-4" />
            <span>
              {submitting ? t(lang, 'placingOrder') : t(lang, 'placeOrder')}
            </span>
          </button>
        </div>
      </form>

      {/* Confirmation Modal */}
      {confirmedOrder && (
        <div className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-[var(--xh-surface)] text-[var(--xh-text)] rounded-3xl max-w-md w-full p-8 text-center shadow-2xl border border-[var(--xh-border)]">
            <div className="w-16 h-16 rounded-full bg-emerald-500/15 text-emerald-400 flex items-center justify-center mx-auto mb-5">
              <CheckCircle2 className="w-9 h-9" />
            </div>
            <h2 className="font-display text-2xl font-bold text-[var(--xh-text)] mb-2">
              {t(lang, 'orderThankYou')}
            </h2>
            <p className="text-sm text-[var(--xh-muted)] mb-6">
              Create or sign in to an account using your phone number to track
              live processing and delivery updates.
            </p>
            <div className="rounded-2xl bg-[var(--xh-surface-alt)] border border-[var(--xh-border)] p-4 text-left space-y-2 text-sm mb-6">
              <div className="flex justify-between">
                <span className="text-[var(--xh-muted)]">
                  {t(lang, 'orderIdLabel')}
                </span>
                <span className="font-mono font-bold text-[var(--xh-text)]">
                  {confirmedOrder.orderNumber}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[var(--xh-muted)]">Payment</span>
                <span className="font-semibold text-[var(--xh-text)]">
                  {confirmedOrder.paymentMethod === 'DBBL'
                    ? 'Dutch-Bangla Bank'
                    : 'Cash on Delivery'}
                </span>
              </div>
              <div className="flex justify-between pt-2 border-t border-[var(--xh-border)]">
                <span className="font-semibold text-[var(--xh-text)]">Total</span>
                <span className="font-bold text-[var(--xh-accent)] tabular-nums">
                  {formatTaka(confirmedOrder.total)}
                </span>
              </div>
            </div>
            <div className="space-y-2.5">
              <Link
                to="/account"
                className="w-full inline-flex items-center justify-center py-3.5 px-6 min-h-[46px] rounded-xl text-sm font-semibold text-[var(--xh-on-accent)] bg-[var(--xh-accent)] hover:bg-[var(--xh-accent-hover)] transition-all"
              >
                Track Order Status
              </Link>
              <Link
                to="/"
                className="w-full inline-flex items-center justify-center py-3 px-6 min-h-[44px] rounded-xl text-sm font-semibold text-[var(--xh-text)] bg-[var(--xh-surface-alt)] border border-[var(--xh-border)] transition-all"
              >
                {t(lang, 'backHome')}
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
