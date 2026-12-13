import { Link } from 'react-router-dom';
import { Minus, Plus, ShoppingBag, Trash2, X, ArrowRight } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatTaka } from '../utils/format';
import { t } from '../utils/i18n';
import { ProductImage } from './ProductImage';

export function CartDrawer() {
  const {
    cart,
    cartCount,
    cartSubtotal,
    isCartOpen,
    setIsCartOpen,
    updateCartQuantity,
    removeFromCart,
    settings,
    lang,
  } = useStore();

  if (!isCartOpen) return null;

  const isFreeDelivery =
    settings.freeShippingThreshold > 0 &&
    cartSubtotal >= settings.freeShippingThreshold;
  const deliveryFee =
    cart.length === 0 ? 0 : isFreeDelivery ? 0 : settings.deliveryCharge;
  const grandTotal = cartSubtotal + deliveryFee;

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        className="fixed inset-0 bg-black/60 backdrop-blur-xs transition-opacity"
        onClick={() => setIsCartOpen(false)}
      />
      <aside
        className="relative z-10 w-full max-w-md bg-[var(--xh-surface)] text-[var(--xh-text)] border-l border-[var(--xh-border)] h-full shadow-2xl flex flex-col"
        aria-label="Shopping bag"
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-[var(--xh-border)] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <ShoppingBag className="w-5 h-5 text-[var(--xh-accent)]" />
            <h2 className="font-display text-lg font-bold text-[var(--xh-text)]">
              {t(lang, 'cart')} ({cartCount})
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setIsCartOpen(false)}
            className="w-11 h-11 inline-flex items-center justify-center rounded-xl text-[var(--xh-muted)] hover:text-[var(--xh-text)] hover:bg-[var(--xh-surface-alt)] transition-colors"
            aria-label="Close bag"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Cart Items */}
        <div className="flex-1 overflow-y-auto px-5 py-4 divide-y divide-[var(--xh-border)]">
          {cart.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center py-16">
              <div className="w-16 h-16 rounded-2xl bg-[var(--xh-accent-soft)] text-[var(--xh-accent)] flex items-center justify-center mb-4">
                <ShoppingBag className="w-8 h-8" strokeWidth={1.5} />
              </div>
              <p className="text-base font-semibold text-[var(--xh-text)] mb-1">
                {t(lang, 'emptyCart')}
              </p>
              <p className="text-sm text-[var(--xh-muted)] mb-6 max-w-xs">
                {lang === 'bn'
                  ? 'আমাদের কালেকশন থেকে আপনার পছন্দের পোশাক বেছে নিন।'
                  : 'Explore our latest styles and add your favorites here.'}
              </p>
              <Link
                to="/shop"
                onClick={() => setIsCartOpen(false)}
                className="px-5 py-3 min-h-[44px] inline-flex items-center rounded-xl text-sm font-semibold text-[var(--xh-on-accent)] bg-[var(--xh-accent)] hover:bg-[var(--xh-accent-hover)] transition-all"
              >
                {t(lang, 'continueShopping')}
              </Link>
            </div>
          ) : (
            cart.map((item) => (
              <div key={item.key} className="py-4 flex gap-4">
                <Link
                  to={`/product/${item.productId}`}
                  onClick={() => setIsCartOpen(false)}
                  className="w-20 h-24 rounded-xl overflow-hidden bg-[var(--xh-surface-alt)] shrink-0 border border-[var(--xh-border)]"
                >
                  <ProductImage
                    src={item.image}
                    alt={item.name}
                    className="w-full h-full object-cover"
                  />
                </Link>
                <div className="flex-1 min-w-0 flex flex-col justify-between">
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <Link
                        to={`/product/${item.productId}`}
                        onClick={() => setIsCartOpen(false)}
                        className="text-sm font-semibold text-[var(--xh-text)] hover:text-[var(--xh-accent)] transition-colors line-clamp-1"
                      >
                        {item.name}
                      </Link>
                      <button
                        type="button"
                        onClick={() => removeFromCart(item.key)}
                        className="text-[var(--xh-muted)] hover:text-rose-400 p-1.5 -mr-1.5 transition-colors"
                        aria-label={`Remove ${item.name}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                    <p className="text-xs text-[var(--xh-muted)] mt-0.5">
                      {[item.size, item.color].filter(Boolean).join(' · ')}
                    </p>
                  </div>

                  <div className="flex items-center justify-between mt-3">
                    <div className="inline-flex items-center border border-[var(--xh-border)] rounded-xl overflow-hidden bg-[var(--xh-surface-alt)]">
                      <button
                        type="button"
                        onClick={() =>
                          updateCartQuantity(item.key, item.quantity - 1)
                        }
                        className="w-9 h-9 flex items-center justify-center text-[var(--xh-text)] hover:bg-[var(--xh-accent-soft)] transition-colors"
                        aria-label="Decrease quantity"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="w-8 text-center text-xs font-semibold tabular-nums text-[var(--xh-text)]">
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          updateCartQuantity(item.key, item.quantity + 1)
                        }
                        className="w-9 h-9 flex items-center justify-center text-[var(--xh-text)] hover:bg-[var(--xh-accent-soft)] transition-colors"
                        aria-label="Increase quantity"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <span className="text-sm font-bold text-[var(--xh-text)] tabular-nums">
                      {formatTaka(item.price * item.quantity)}
                    </span>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Footer Summary */}
        {cart.length > 0 && (
          <div className="p-5 border-t border-[var(--xh-border)] bg-[var(--xh-bg)] space-y-3">
            <div className="space-y-1.5 text-sm">
              <div className="flex justify-between text-[var(--xh-muted)]">
                <span>{t(lang, 'subtotal')}</span>
                <span className="font-semibold text-[var(--xh-text)] tabular-nums">
                  {formatTaka(cartSubtotal)}
                </span>
              </div>
              <div className="flex justify-between text-[var(--xh-muted)]">
                <span>{t(lang, 'deliveryCharge')}</span>
                <span className="font-semibold text-[var(--xh-text)] tabular-nums">
                  {isFreeDelivery
                    ? t(lang, 'freeDelivery')
                    : formatTaka(deliveryFee)}
                </span>
              </div>
              <div className="flex justify-between text-base font-bold text-[var(--xh-text)] pt-2 border-t border-[var(--xh-border)]">
                <span>{t(lang, 'total')}</span>
                <span className="tabular-nums text-[var(--xh-accent)]">
                  {formatTaka(grandTotal)}
                </span>
              </div>
            </div>

            <Link
              to="/checkout"
              onClick={() => setIsCartOpen(false)}
              className="w-full py-3.5 px-6 min-h-[48px] rounded-xl text-sm font-semibold text-[var(--xh-on-accent)] bg-[var(--xh-accent)] hover:bg-[var(--xh-accent-hover)] active:scale-[0.98] transition-all flex items-center justify-center gap-2 shadow-md"
            >
              <span>{t(lang, 'checkout')}</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        )}
      </aside>
    </div>
  );
}
