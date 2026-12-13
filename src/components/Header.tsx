import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { Menu, ShoppingBag, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { t } from '../utils/i18n';

export function Header() {
  const { cartCount, setIsCartOpen, lang, toggleLang, settings } = useStore();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const navigate = useNavigate();

  const navLinkClass = ({ isActive }: { isActive: boolean }) =>
    `text-sm font-medium transition-colors whitespace-nowrap shrink-0 pb-0.5 border-b-2 ${
      isActive
        ? 'text-[var(--xh-accent)] border-[var(--xh-accent)]'
        : 'text-[var(--xh-muted)] border-transparent hover:text-[var(--xh-text)] hover:border-[var(--xh-border)]'
    }`;

  return (
    <>
      {/* Non-sticky slim announcement bar */}
      <div className="bg-[var(--xh-surface)] text-[var(--xh-text)] border-b border-[var(--xh-border)] text-xs h-8 px-4 flex items-center justify-between">
        <div className="max-w-7xl mx-auto w-full flex items-center justify-between gap-4">
          <p className="truncate font-medium text-[var(--xh-muted)]">
            {settings.announcementText ||
              'Nationwide delivery across Bangladesh · Cash on Delivery available'}
          </p>
          <button
            type="button"
            onClick={toggleLang}
            className="shrink-0 whitespace-nowrap text-xs font-semibold text-[var(--xh-accent)] hover:opacity-80 transition-opacity cursor-pointer"
          >
            {lang === 'en' ? 'বাংলা' : 'English'}
          </button>
        </div>
      </div>

      {/* Sticky 3-zone header (compact 52px on mobile, 64px on desktop) */}
      <header className="sticky top-0 z-40 bg-[var(--xh-bg)]/95 backdrop-blur-md border-b border-[var(--xh-border)] text-[var(--xh-text)]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-13 sm:h-16 flex items-center justify-between gap-4 sm:gap-8">
          {/* Zone 1: Single-line Brand Wordmark */}
          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="md:hidden inline-flex items-center justify-center w-11 h-11 -ml-2 rounded-xl text-[var(--xh-text)] hover:bg-[var(--xh-surface)] transition-colors"
              aria-label="Open navigation menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <Link
              to="/"
              className="font-display text-xl sm:text-2xl font-bold tracking-tight text-[var(--xh-text)] whitespace-nowrap shrink-0"
            >
              <span>XH</span>{' '}
              <span className="text-[var(--xh-accent)] font-semibold">
                Fashion
              </span>
            </Link>
          </div>

          {/* Zone 2: Clean single-line navigation links */}
          <nav
            className="hidden md:flex items-center gap-7"
            aria-label="Primary navigation"
          >
            <NavLink to="/" end className={navLinkClass}>
              {t(lang, 'home')}
            </NavLink>
            <NavLink to="/shop" className={navLinkClass}>
              {t(lang, 'shop')}
            </NavLink>
            <NavLink to="/shop?filter=new" className={navLinkClass}>
              {t(lang, 'newArrivals')}
            </NavLink>
            <NavLink to="/shop?filter=sale" className={navLinkClass}>
              {t(lang, 'sale')}
            </NavLink>
            <NavLink to="/account" className={navLinkClass}>
              {t(lang, 'myOrders')}
            </NavLink>
          </nav>

          {/* Zone 3: Primary Bag CTA */}
          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={() => setIsCartOpen(true)}
              className="inline-flex items-center gap-2 px-4 py-2 min-h-[40px] rounded-xl text-sm font-semibold text-[var(--xh-on-accent)] bg-[var(--xh-accent)] hover:bg-[var(--xh-accent-hover)] active:scale-[0.98] transition-all shadow-sm whitespace-nowrap shrink-0 cursor-pointer"
              aria-label="Open shopping bag"
            >
              <ShoppingBag className="w-4 h-4" />
              <span>{t(lang, 'cart')}</span>
              <span className="tabular-nums font-bold">({cartCount})</span>
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 md:hidden">
          <div
            className="fixed inset-0 bg-black/55 backdrop-blur-xs"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="fixed inset-y-0 left-0 w-72 max-w-[85vw] bg-[var(--xh-surface)] text-[var(--xh-text)] border-r border-[var(--xh-border)] shadow-2xl flex flex-col p-6">
            <div className="flex items-center justify-between pb-4 border-b border-[var(--xh-border)]">
              <span className="font-display text-xl font-bold text-[var(--xh-text)]">
                XH <span className="text-[var(--xh-accent)]">Fashion</span>
              </span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="w-11 h-11 inline-flex items-center justify-center rounded-xl text-[var(--xh-muted)] hover:bg-[var(--xh-surface-alt)]"
                aria-label="Close menu"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex flex-col gap-1 py-4 flex-1">
              {[
                { to: '/', label: t(lang, 'home') },
                { to: '/shop', label: t(lang, 'shop') },
                { to: '/shop?filter=new', label: t(lang, 'newArrivals') },
                { to: '/shop?filter=sale', label: t(lang, 'sale') },
                { to: '/wishlist', label: t(lang, 'wishlist') },
                { to: '/account', label: t(lang, 'myOrders') },
                { to: '/checkout', label: t(lang, 'checkout') },
                { to: '/admin', label: t(lang, 'adminPortal') },
              ].map((item) => (
                <button
                  key={item.to}
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    navigate(item.to);
                  }}
                  className="text-left px-3 py-3 min-h-[44px] rounded-xl text-base font-medium text-[var(--xh-text)] hover:bg-[var(--xh-accent-soft)] hover:text-[var(--xh-accent)] transition-colors"
                >
                  {item.label}
                </button>
              ))}
            </nav>
            <div className="pt-4 border-t border-[var(--xh-border)]">
              <button
                type="button"
                onClick={toggleLang}
                className="w-full py-3 min-h-[44px] rounded-xl border border-[var(--xh-border)] bg-[var(--xh-surface-alt)] text-sm font-semibold text-[var(--xh-text)]"
              >
                {lang === 'en' ? 'বাংলায় দেখুন' : 'Switch to English'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
