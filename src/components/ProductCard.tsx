import { Link } from 'react-router-dom';
import { Heart } from 'lucide-react';
import { Product } from '../types';
import { useStore } from '../context/StoreContext';
import { computeDiscountPercent, formatTaka } from '../utils/format';
import { ProductImage } from './ProductImage';

interface ProductCardProps {
  product: Product;
}

export function ProductCard({ product }: ProductCardProps) {
  const { isWishlisted, toggleWishlist } = useStore();
  const wishlisted = isWishlisted(product.id);
  const discountPct = computeDiscountPercent(
    product.price,
    product.oldPrice,
    product.discount,
  );
  const primaryImage = product.images[0];
  const kickerText =
    discountPct > 0
      ? `${discountPct}% OFF`
      : product.newArrival
        ? 'New Arrival'
        : product.category;

  return (
    <article className="group flex flex-col">
      <div className="relative aspect-[3/4] w-full rounded-2xl overflow-hidden bg-[var(--xh-surface)] border border-[var(--xh-border)] transition-all duration-200 group-hover:-translate-y-0.5 group-hover:shadow-lg">
        <Link to={`/product/${product.id}`} className="block w-full h-full">
          <ProductImage
            src={primaryImage}
            alt={product.name}
            fallbackLabel={product.name}
            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
          />
        </Link>

        {/* Wishlist button (44x44px touch target) */}
        <button
          type="button"
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            toggleWishlist(product.id);
          }}
          className={`absolute top-2.5 right-2.5 w-11 h-11 rounded-full flex items-center justify-center backdrop-blur-md transition-all cursor-pointer ${
            wishlisted
              ? 'bg-[var(--xh-accent)] text-[var(--xh-on-accent)] shadow-sm'
              : 'bg-black/45 text-white hover:bg-[var(--xh-accent)]'
          }`}
          aria-label={wishlisted ? 'Remove from wishlist' : 'Save to wishlist'}
        >
          <Heart className={`w-4 h-4 ${wishlisted ? 'fill-current' : ''}`} />
        </button>

        {product.stock <= 0 && (
          <div className="absolute inset-x-3 bottom-3 bg-black/80 backdrop-blur-xs text-white text-xs font-medium text-center py-1.5 rounded-xl">
            Out of Stock
          </div>
        )}
      </div>

      <div className="pt-3 space-y-1">
        <p className="text-xs font-medium text-[var(--xh-accent)] truncate">
          {kickerText}
        </p>
        <Link
          to={`/product/${product.id}`}
          className="block text-sm sm:text-base font-semibold text-[var(--xh-text)] group-hover:text-[var(--xh-accent)] transition-colors line-clamp-1"
        >
          {product.name}
        </Link>
        <div className="flex items-baseline gap-2 tabular-nums">
          <span className="text-sm sm:text-base font-bold text-[var(--xh-text)]">
            {formatTaka(product.price)}
          </span>
          {product.oldPrice && product.oldPrice > product.price ? (
            <span className="text-xs text-[var(--xh-muted)] line-through">
              {formatTaka(product.oldPrice)}
            </span>
          ) : null}
        </div>
      </div>
    </article>
  );
}
