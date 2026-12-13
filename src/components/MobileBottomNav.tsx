import { Link, useLocation } from 'react-router-dom';
import { Home, PackageCheck, ShoppingBag, Store } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { t } from '../utils/i18n';

export function MobileBottomNav() {
  const { cartCount, setIsCartOpen, lang } = useStore();
  const location = useLocation();

  const hidden =
    location.pathname.startsWith('/admin') ||
    location.pathname.startsWith('/checkout') ||
    location.pathname.startsWith('/product/');

  if (hidden) return null;

  const isHome = location.pathname === '/';
  const isShop = location.pathname.startsWith('/shop');
  const isAccount = location.pathname.startsWith('/account');

  return (
    <nav
      aria-label="Mobile navigation"
      className="fixed bottom-0 inset-x-0 z-40 md:hidden bg-[var(--xh-surface)]/95 backdrop-blur-md border-t border-[var(--xh-border)] pb-safe"
    >
      <div className="grid grid-cols-4 h-14 items-center">
        <Link
          to="/"
          className={`flex flex-col items-center justify-center min-h-[44px] gap-0.5 text-[11px] font-medium transition-colors ${
            isHome
              ? 'text-[var(--xh-accent)] font-semibold'
              : 'text-[var(--xh-muted)]'
          }`}
        >
          <Home className="w-5 h-5" />
          <span>{t(lang, 'home')}</span>
        </Link>

        <Link
          to="/shop"
          className={`flex flex-col items-center justify-center min-h-[44px] gap-0.5 text-[11px] font-medium transition-colors ${
            isShop
              ? 'text-[var(--xh-accent)] font-semibold'
              : 'text-[var(--xh-muted)]'
          }`}
        >
          <Store className="w-5 h-5" />
          <span>{t(lang, 'shop')}</span>
        </Link>

        <Link
          to="/account"
          className={`flex flex-col items-center justify-center min-h-[44px] gap-0.5 text-[11px] font-medium transition-colors ${
            isAccount
              ? 'text-[var(--xh-accent)] font-semibold'
              : 'text-[var(--xh-muted)]'
          }`}
        >
          <PackageCheck className="w-5 h-5" />
          <span className="truncate max-w-[72px]">{t(lang, 'myOrders')}</span>
        </Link>

        <button
          type="button"
          onClick={() => setIsCartOpen(true)}
          className="flex flex-col items-center justify-center min-h-[44px] gap-0.5 text-[11px] font-medium text-[var(--xh-text)] cursor-pointer"
          aria-label="Open shopping bag"
        >
          <ShoppingBag className="w-5 h-5 text-[var(--xh-accent)]" />
          <span className="tabular-nums">
            {t(lang, 'cart')} ({cartCount})
          </span>
        </button>
      </div>
    </nav>
  );
}
