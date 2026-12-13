import { Link } from 'react-router-dom';
import { Mail, MapPin, Phone } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { t } from '../utils/i18n';

export function Footer() {
  const { lang, toggleLang, settings } = useStore();

  return (
    <footer className="bg-[var(--xh-surface)] border-t border-[var(--xh-border)] text-[var(--xh-text)] mt-16">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 sm:py-16">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-10">
          {/* About */}
          <div className="md:col-span-5 space-y-4">
            <Link
              to="/"
              className="font-display text-2xl font-bold tracking-tight text-[var(--xh-text)] inline-block"
            >
              XH <span className="text-[var(--xh-accent)]">Fashion</span>
            </Link>
            <h3 className="text-sm font-semibold text-[var(--xh-text)]">
              {t(lang, 'aboutTitle')}
            </h3>
            <p className="text-sm text-[var(--xh-muted)] leading-relaxed max-w-md">
              {t(lang, 'aboutText')}
            </p>
            <div className="pt-1">
              <button
                type="button"
                onClick={toggleLang}
                className="px-3.5 py-2 min-h-[40px] rounded-xl border border-[var(--xh-border)] bg-[var(--xh-surface-alt)] text-xs font-semibold text-[var(--xh-text)] hover:border-[var(--xh-accent)] transition-colors cursor-pointer"
              >
                {lang === 'en' ? 'Language: English · বাংলা' : 'ভাষা: বাংলা · English'}
              </button>
            </div>
          </div>

          {/* Quick Links */}
          <div className="md:col-span-3 space-y-3">
            <h3 className="text-sm font-semibold text-[var(--xh-text)]">
              {t(lang, 'quickLinks')}
            </h3>
            <ul className="space-y-2.5 text-sm">
              <li>
                <Link
                  to="/shop"
                  className="text-[var(--xh-muted)] hover:text-[var(--xh-accent)] transition-colors"
                >
                  {t(lang, 'shop')}
                </Link>
              </li>
              <li>
                <Link
                  to="/shop?filter=new"
                  className="text-[var(--xh-muted)] hover:text-[var(--xh-accent)] transition-colors"
                >
                  {t(lang, 'newArrivals')}
                </Link>
              </li>
              <li>
                <Link
                  to="/shop?filter=sale"
                  className="text-[var(--xh-muted)] hover:text-[var(--xh-accent)] transition-colors"
                >
                  {t(lang, 'sale')}
                </Link>
              </li>
              <li>
                <Link
                  to="/wishlist"
                  className="text-[var(--xh-muted)] hover:text-[var(--xh-accent)] transition-colors"
                >
                  {t(lang, 'wishlist')}
                </Link>
              </li>
              <li>
                <Link
                  to="/account"
                  className="text-[var(--xh-muted)] hover:text-[var(--xh-accent)] transition-colors"
                >
                  {t(lang, 'myOrders')}
                </Link>
              </li>
              <li>
                <Link
                  to="/admin"
                  className="text-[var(--xh-muted)] hover:text-[var(--xh-accent)] transition-colors"
                >
                  {t(lang, 'adminPortal')}
                </Link>
              </li>
            </ul>
          </div>

          {/* Contact */}
          <div className="md:col-span-4 space-y-3">
            <h3 className="text-sm font-semibold text-[var(--xh-text)]">
              {t(lang, 'contactTitle')}
            </h3>
            <ul className="space-y-3 text-sm text-[var(--xh-muted)]">
              <li className="flex items-start gap-2.5">
                <Phone className="w-4 h-4 text-[var(--xh-accent)] mt-0.5 shrink-0" />
                <span>{settings.contactPhone || '+880 1700-000000'}</span>
              </li>
              <li className="flex items-start gap-2.5">
                <Mail className="w-4 h-4 text-[var(--xh-accent)] mt-0.5 shrink-0" />
                <span>{settings.contactEmail || 'support@xhfashion.com'}</span>
              </li>
              <li className="flex items-start gap-2.5">
                <MapPin className="w-4 h-4 text-[var(--xh-accent)] mt-0.5 shrink-0" />
                <span>
                  {settings.contactAddress || 'Banani, Dhaka 1213, Bangladesh'}
                </span>
              </li>
            </ul>
            <p className="text-xs text-[var(--xh-muted)] pt-2">
              Cash on Delivery · Dutch-Bangla Bank (DBBL)
            </p>
          </div>
        </div>

        {/* Bottom Copyright + Powered by Sumon */}
        <div className="mt-12 pt-6 border-t border-[var(--xh-border)] flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[var(--xh-muted)]">
          <p>© {new Date().getFullYear()} XH Fashion. All rights reserved.</p>
          <p className="font-medium text-[var(--xh-text)]">Powered by Sumon</p>
        </div>
      </div>
    </footer>
  );
}
