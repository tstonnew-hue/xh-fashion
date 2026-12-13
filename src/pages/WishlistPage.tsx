import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Heart } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { t } from '../utils/i18n';
import { ProductCard } from '../components/ProductCard';

export function WishlistPage() {
  const { products, wishlistIds, lang } = useStore();

  const savedProducts = useMemo(
    () => products.filter((p) => wishlistIds.includes(p.id)),
    [products, wishlistIds],
  );

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 sm:py-12">
      <div className="pb-6 border-b border-[var(--xh-border)] mb-8">
        <h1 className="font-display text-3xl sm:text-4xl font-bold text-[var(--xh-text)]">
          {t(lang, 'wishlist')}
        </h1>
        <p className="text-sm text-[var(--xh-muted)] mt-1 tabular-nums">
          {savedProducts.length}{' '}
          {savedProducts.length === 1 ? 'saved item' : 'saved items'}
        </p>
      </div>

      {savedProducts.length === 0 ? (
        <div className="py-16 text-center rounded-3xl border border-[var(--xh-border)] bg-[var(--xh-surface)]">
          <div className="w-14 h-14 rounded-2xl bg-[var(--xh-accent-soft)] text-[var(--xh-accent)] flex items-center justify-center mx-auto mb-4">
            <Heart className="w-7 h-7" />
          </div>
          <p className="text-base font-semibold text-[var(--xh-text)] mb-1">
            Your wishlist is empty
          </p>
          <p className="text-sm text-[var(--xh-muted)] mb-6">
            Tap the heart icon on any product to save it for later.
          </p>
          <Link
            to="/shop"
            className="inline-flex items-center justify-center px-6 py-3 min-h-[44px] rounded-xl text-sm font-semibold text-[var(--xh-on-accent)] bg-[var(--xh-accent)] hover:bg-[var(--xh-accent-hover)] transition-all"
          >
            {t(lang, 'shopNow')}
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3.5 sm:gap-6">
          {savedProducts.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      )}
    </div>
  );
}
