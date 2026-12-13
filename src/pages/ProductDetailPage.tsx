import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Heart,
  Minus,
  Plus,
  ShieldCheck,
  ShoppingBag,
  Truck,
  Wallet,
  X,
  ZoomIn,
} from 'lucide-react';
import { doc, getDoc } from 'firebase/firestore';
import { db } from '../firebase';
import { Product } from '../types';
import { useStore } from '../context/StoreContext';
import {
  computeDiscountPercent,
  formatTaka,
  parseColorOption,
} from '../utils/format';
import { t } from '../utils/i18n';
import { ProductImage } from '../components/ProductImage';
import { ProductCard } from '../components/ProductCard';
import { ProductDetailSkeleton } from '../components/Skeletons';

export function ProductDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const {
    products,
    addToCart,
    setIsCartOpen,
    isWishlisted,
    toggleWishlist,
    settings,
    lang,
    showToast,
  } = useStore();

  const [fetchedProduct, setFetchedProduct] = useState<Product | null>(null);
  const [loadingSingle, setLoadingSingle] = useState(false);

  const product = useMemo(
    () => products.find((p) => p.id === id) || fetchedProduct,
    [products, id, fetchedProduct],
  );

  const [selectedImageIdx, setSelectedImageIdx] = useState(0);
  const [selectedSize, setSelectedSize] = useState('');
  const [selectedColor, setSelectedColor] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [activeTab, setActiveTab] = useState<'details' | 'care' | 'delivery'>(
    'details',
  );
  const [zoomOpen, setZoomOpen] = useState(false);

  useEffect(() => {
    if (!id) return;
    const found = products.find((p) => p.id === id);
    if (found) {
      setFetchedProduct(null);
      return;
    }
    let active = true;
    setLoadingSingle(true);
    getDoc(doc(db, 'products', id))
      .then((snap) => {
        if (!active) return;
        if (snap.exists()) {
          const d = snap.data();
          setFetchedProduct({
            id: snap.id,
            name: String(d.name ?? ''),
            category: String(d.category ?? ''),
            price: Number(d.price ?? 0),
            oldPrice:
              d.oldPrice !== undefined && d.oldPrice !== null
                ? Number(d.oldPrice)
                : null,
            discount: d.discount !== undefined ? Number(d.discount) : 0,
            description: String(d.description ?? ''),
            sizes: Array.isArray(d.sizes) ? d.sizes.map(String) : [],
            colors: Array.isArray(d.colors) ? d.colors.map(String) : [],
            images: Array.isArray(d.images) ? d.images.map(String) : [],
            stock: Number(d.stock ?? 0),
            featured: Boolean(d.featured),
            newArrival: Boolean(d.newArrival),
            onSale: Boolean(d.onSale),
          });
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoadingSingle(false);
      });
    return () => {
      active = false;
    };
  }, [id, products]);

  useEffect(() => {
    setSelectedImageIdx(0);
    setQuantity(1);
    if (product) {
      setSelectedSize(product.sizes[0] || '');
      setSelectedColor(
        product.colors[0] ? parseColorOption(product.colors[0]).label : '',
      );
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [product?.id]);

  const relatedProducts = useMemo(() => {
    if (!product) return [];
    const sameCategory = products.filter(
      (p) =>
        p.id !== product.id &&
        p.category.toLowerCase() === product.category.toLowerCase(),
    );
    const others = products.filter(
      (p) =>
        p.id !== product.id &&
        p.category.toLowerCase() !== product.category.toLowerCase(),
    );
    return [...sameCategory, ...others].slice(0, 4);
  }, [products, product]);

  if (loadingSingle && !product) {
    return <ProductDetailSkeleton />;
  }

  if (!product) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-20 text-center">
        <h1 className="font-display text-2xl font-bold text-[var(--xh-text)] mb-3">
          Product Not Found
        </h1>
        <p className="text-sm text-[var(--xh-muted)] mb-6">
          This item may have been removed or is no longer available.
        </p>
        <Link
          to="/shop"
          className="inline-flex items-center gap-2 px-6 py-3 rounded-xl text-sm font-semibold text-[var(--xh-on-accent)] bg-[var(--xh-accent)]"
        >
          {t(lang, 'continueShopping')}
        </Link>
      </div>
    );
  }

  const images = product.images.length > 0 ? product.images : [''];
  const activeImg = images[selectedImageIdx] || images[0];
  const discountPct = computeDiscountPercent(
    product.price,
    product.oldPrice,
    product.discount,
  );
  const wishlisted = isWishlisted(product.id);
  const parsedColors = product.colors.map(parseColorOption);

  const handleAddToCart = (goToCheckout = false) => {
    if (product.stock <= 0) {
      showToast('This item is currently out of stock.', 'error');
      return;
    }
    if (product.sizes.length > 0 && !selectedSize) {
      showToast('Please select a size.', 'error');
      return;
    }
    addToCart({
      productId: product.id,
      name: product.name,
      price: product.price,
      oldPrice: product.oldPrice,
      image: product.images[0] || '',
      size: selectedSize || 'Standard',
      color: selectedColor || 'Default',
      quantity,
      stock: product.stock,
    });
    if (goToCheckout) {
      navigate('/checkout');
    } else {
      setIsCartOpen(true);
    }
  };

  return (
    <div className="bg-[var(--xh-bg)] text-[var(--xh-text)] pb-24 md:pb-12">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-6 sm:pt-8">
        {/* Breadcrumb */}
        <nav
          className="flex items-center gap-2 text-xs text-[var(--xh-muted)] mb-6 overflow-x-auto whitespace-nowrap"
          aria-label="Breadcrumb"
        >
          <Link to="/" className="hover:text-[var(--xh-accent)] transition-colors">
            {t(lang, 'home')}
          </Link>
          <span>/</span>
          <Link to="/shop" className="hover:text-[var(--xh-accent)] transition-colors">
            {t(lang, 'shop')}
          </Link>
          {product.category ? (
            <>
              <span>/</span>
              <Link
                to={`/shop?category=${encodeURIComponent(product.category)}`}
                className="hover:text-[var(--xh-accent)] transition-colors"
              >
                {product.category}
              </Link>
            </>
          ) : null}
          <span>/</span>
          <span className="text-[var(--xh-text)] font-medium truncate">
            {product.name}
          </span>
        </nav>

        {/* Main 2-column PDP module */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
          {/* Gallery Left */}
          <div className="lg:col-span-7 flex flex-col-reverse sm:flex-row gap-4 lg:sticky lg:top-24">
            {images.length > 1 && (
              <div className="flex sm:flex-col gap-3 overflow-x-auto sm:overflow-y-auto sm:w-20 shrink-0 pb-1 sm:pb-0">
                {images.map((imgUrl, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setSelectedImageIdx(idx)}
                    className={`w-16 sm:w-20 aspect-[3/4] rounded-xl overflow-hidden border-2 transition-all shrink-0 cursor-pointer ${
                      idx === selectedImageIdx
                        ? 'border-[var(--xh-accent)] shadow-sm'
                        : 'border-[var(--xh-border)]'
                    }`}
                  >
                    <ProductImage
                      src={imgUrl}
                      alt={`${product.name} view ${idx + 1}`}
                      className="w-full h-full object-cover"
                    />
                  </button>
                ))}
              </div>
            )}

            {/* Main Image Frame */}
            <div className="flex-1 relative aspect-[3/4] rounded-3xl overflow-hidden bg-[var(--xh-surface)] border border-[var(--xh-border)]">
              <ProductImage
                src={activeImg}
                alt={product.name}
                fallbackLabel={product.name}
                className="w-full h-full object-cover"
              />

              {images.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={() =>
                      setSelectedImageIdx(
                        (prev) => (prev - 1 + images.length) % images.length,
                      )
                    }
                    className="sm:hidden absolute left-3 top-1/2 -translate-y-1/2 w-11 h-11 rounded-full bg-black/55 text-white flex items-center justify-center shadow"
                    aria-label="Previous photo"
                  >
                    <ChevronLeft className="w-5 h-5" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setSelectedImageIdx((prev) => (prev + 1) % images.length)
                    }
                    className="sm:hidden absolute right-3 top-1/2 -translate-y-1/2 w-11 h-11 rounded-full bg-black/55 text-white flex items-center justify-center shadow"
                    aria-label="Next photo"
                  >
                    <ChevronRight className="w-5 h-5" />
                  </button>
                </>
              )}

              <button
                type="button"
                onClick={() => setZoomOpen(true)}
                className="absolute bottom-4 right-4 w-11 h-11 rounded-full bg-black/55 backdrop-blur-md text-white hover:bg-[var(--xh-accent)] flex items-center justify-center shadow-md transition-colors cursor-pointer"
                aria-label="Zoom product image"
              >
                <ZoomIn className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Purchase Module Right */}
          <div className="lg:col-span-5 space-y-6 lg:sticky lg:top-24">
            <div className="space-y-3">
              <div className="flex items-center gap-2 text-xs font-semibold text-[var(--xh-accent)]">
                <span>{product.category}</span>
                {product.newArrival ? (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>New Arrival</span>
                  </>
                ) : null}
                <span aria-hidden="true">·</span>
                <span
                  className={
                    product.stock > 0 ? 'text-emerald-400' : 'text-rose-400'
                  }
                >
                  {product.stock > 0
                    ? `${t(lang, 'inStock')} (${product.stock})`
                    : t(lang, 'outOfStock')}
                </span>
              </div>

              <h1 className="font-display text-3xl sm:text-4xl font-bold text-[var(--xh-text)] tracking-tight text-balance">
                {product.name}
              </h1>

              {/* Price Row */}
              <div className="flex items-center gap-3 flex-wrap tabular-nums pt-1">
                <span className="text-2xl sm:text-3xl font-bold text-[var(--xh-text)]">
                  {formatTaka(product.price)}
                </span>
                {product.oldPrice && product.oldPrice > product.price ? (
                  <span className="text-lg text-[var(--xh-muted)] line-through">
                    {formatTaka(product.oldPrice)}
                  </span>
                ) : null}
                {discountPct > 0 && (
                  <span className="px-2.5 py-1 rounded-lg bg-[var(--xh-accent)] text-[var(--xh-on-accent)] text-xs font-bold tracking-wide">
                    {discountPct}% OFF
                  </span>
                )}
              </div>

              <p className="text-sm sm:text-base text-[var(--xh-muted)] leading-relaxed pt-1">
                {product.description || 'Crafted for modern everyday style.'}
              </p>
            </div>

            {/* Color Selector */}
            {parsedColors.length > 0 && (
              <div className="space-y-2.5 pt-3 border-t border-[var(--xh-border)]">
                <div className="text-sm font-medium text-[var(--xh-muted)]">
                  {t(lang, 'selectColor')}:{' '}
                  <span className="font-semibold text-[var(--xh-text)]">
                    {selectedColor}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  {parsedColors.map((c) => {
                    const active = selectedColor === c.label;
                    return (
                      <button
                        key={c.label}
                        type="button"
                        onClick={() => setSelectedColor(c.label)}
                        title={c.label}
                        aria-label={`Color ${c.label}`}
                        className={`w-10 h-10 rounded-full border transition-all cursor-pointer flex items-center justify-center ${
                          active
                            ? 'ring-2 ring-[var(--xh-accent)] ring-offset-2 border-white/60 scale-105'
                            : 'border-[var(--xh-border)] hover:scale-105'
                        }`}
                        style={{ backgroundColor: c.hex }}
                      />
                    );
                  })}
                </div>
              </div>
            )}

            {/* Size Selector */}
            {product.sizes.length > 0 && (
              <div className="space-y-2.5 pt-3 border-t border-[var(--xh-border)]">
                <div className="text-sm font-medium text-[var(--xh-muted)]">
                  {t(lang, 'selectSize')}:{' '}
                  <span className="font-semibold text-[var(--xh-text)]">
                    {selectedSize}
                  </span>
                </div>
                <div className="flex flex-wrap gap-2.5">
                  {product.sizes.map((size) => {
                    const active = selectedSize === size;
                    return (
                      <button
                        key={size}
                        type="button"
                        onClick={() => setSelectedSize(size)}
                        className={`min-w-[52px] min-h-[44px] px-4 rounded-xl text-sm font-semibold border transition-all cursor-pointer ${
                          active
                            ? 'bg-[var(--xh-accent)] text-[var(--xh-on-accent)] border-[var(--xh-accent)] shadow-xs'
                            : 'bg-[var(--xh-surface)] text-[var(--xh-text)] border-[var(--xh-border)] hover:border-[var(--xh-accent)]'
                        }`}
                      >
                        {size}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Quantity & Primary Actions */}
            <div className="space-y-3 pt-3 border-t border-[var(--xh-border)]">
              <div className="flex items-center gap-4">
                <span className="text-sm font-medium text-[var(--xh-muted)]">
                  {t(lang, 'quantity')}
                </span>
                <div className="inline-flex items-center border border-[var(--xh-border)] rounded-xl bg-[var(--xh-surface)] overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                    className="w-11 h-11 flex items-center justify-center text-[var(--xh-text)] hover:bg-[var(--xh-surface-alt)] transition-colors cursor-pointer"
                    aria-label="Decrease quantity"
                  >
                    <Minus className="w-4 h-4" />
                  </button>
                  <span className="w-10 text-center text-sm font-bold tabular-nums text-[var(--xh-text)]">
                    {quantity}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setQuantity((q) =>
                        Math.min(Math.max(1, product.stock || 99), q + 1),
                      )
                    }
                    className="w-11 h-11 flex items-center justify-center text-[var(--xh-text)] hover:bg-[var(--xh-surface-alt)] transition-colors cursor-pointer"
                    aria-label="Increase quantity"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="flex items-center gap-3 pt-2">
                <button
                  type="button"
                  disabled={product.stock <= 0}
                  onClick={() => handleAddToCart(false)}
                  className="flex-1 min-h-[50px] px-6 py-3.5 rounded-xl text-sm font-semibold text-[var(--xh-on-accent)] bg-[var(--xh-accent)] hover:bg-[var(--xh-accent-hover)] active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed transition-all shadow-md inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <ShoppingBag className="w-4 h-4" />
                  <span>
                    {product.stock > 0
                      ? t(lang, 'addToCart')
                      : t(lang, 'outOfStock')}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => toggleWishlist(product.id)}
                  className={`w-12 h-[50px] rounded-xl border flex items-center justify-center transition-all cursor-pointer ${
                    wishlisted
                      ? 'border-[var(--xh-accent)] bg-[var(--xh-accent-soft)] text-[var(--xh-accent)]'
                      : 'border-[var(--xh-border)] bg-[var(--xh-surface)] text-[var(--xh-text)] hover:border-[var(--xh-accent)]'
                  }`}
                  aria-label="Toggle wishlist"
                >
                  <Heart
                    className={`w-5 h-5 ${wishlisted ? 'fill-current' : ''}`}
                  />
                </button>
              </div>

              {product.stock > 0 && (
                <button
                  type="button"
                  onClick={() => handleAddToCart(true)}
                  className="w-full min-h-[48px] px-6 py-3 rounded-xl text-sm font-semibold text-[var(--xh-text)] bg-[var(--xh-surface)] border border-[var(--xh-border)] hover:border-[var(--xh-accent)] active:scale-[0.98] transition-all cursor-pointer"
                >
                  {t(lang, 'buyNow')}
                </button>
              )}
            </div>

            {/* Trust Grid */}
            <div className="grid grid-cols-3 gap-3 pt-4 border-t border-[var(--xh-border)] text-xs text-[var(--xh-muted)]">
              <div className="flex flex-col gap-1">
                <Truck className="w-4 h-4 text-[var(--xh-accent)]" />
                <span className="font-semibold text-[var(--xh-text)]">
                  {formatTaka(settings.deliveryCharge)} Delivery
                </span>
                <span>All over Bangladesh</span>
              </div>
              <div className="flex flex-col gap-1">
                <Wallet className="w-4 h-4 text-[var(--xh-accent)]" />
                <span className="font-semibold text-[var(--xh-text)]">
                  COD &amp; DBBL
                </span>
                <span>Flexible payment</span>
              </div>
              <div className="flex flex-col gap-1">
                <ShieldCheck className="w-4 h-4 text-[var(--xh-accent)]" />
                <span className="font-semibold text-[var(--xh-text)]">
                  Easy Exchange
                </span>
                <span>7-day size swap</span>
              </div>
            </div>
          </div>
        </div>

        {/* Details Tabs */}
        <section className="mt-14 pt-8 border-t border-[var(--xh-border)]">
          <div className="flex items-center gap-6 border-b border-[var(--xh-border)] mb-6 overflow-x-auto">
            {[
              { id: 'details', label: 'Details' },
              { id: 'care', label: 'Fabric & Care' },
              { id: 'delivery', label: 'Delivery & Returns' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() =>
                  setActiveTab(tab.id as 'details' | 'care' | 'delivery')
                }
                className={`pb-3 min-h-[44px] text-sm font-semibold border-b-2 whitespace-nowrap transition-colors cursor-pointer ${
                  activeTab === tab.id
                    ? 'border-[var(--xh-accent)] text-[var(--xh-accent)]'
                    : 'border-transparent text-[var(--xh-muted)] hover:text-[var(--xh-text)]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="max-w-3xl text-sm sm:text-base text-[var(--xh-muted)] leading-relaxed">
            {activeTab === 'details' && (
              <p>{product.description || 'Designed for modern comfort and durability.'}</p>
            )}
            {activeTab === 'care' && (
              <ul className="space-y-2 list-disc list-inside">
                <li>Machine wash cold on gentle cycle with similar colors.</li>
                <li>Do not bleach. Dry in shade to preserve color vibrancy.</li>
                <li>Warm iron on reverse if needed.</li>
              </ul>
            )}
            {activeTab === 'delivery' && (
              <ul className="space-y-2 list-disc list-inside">
                <li>
                  Standard nationwide delivery charge:{' '}
                  {formatTaka(settings.deliveryCharge)}.
                  {settings.freeShippingThreshold > 0
                    ? ` Free delivery on orders over ${formatTaka(settings.freeShippingThreshold)}.`
                    : ''}
                </li>
                <li>Dhaka City: 1–2 business days · Outside Dhaka: 2–4 business days.</li>
                <li>Pay with Cash on Delivery or Dutch-Bangla Bank transfer.</li>
              </ul>
            )}
          </div>
        </section>

        {/* You May Also Like */}
        {relatedProducts.length > 0 && (
          <section className="mt-16 pt-10 border-t border-[var(--xh-border)]">
            <div className="flex items-center justify-between mb-6">
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-[var(--xh-text)]">
                {t(lang, 'youMayAlsoLike')}
              </h2>
              <Link
                to="/shop"
                className="text-sm font-semibold text-[var(--xh-accent)] hover:opacity-80 inline-flex items-center gap-1"
              >
                <span>{t(lang, 'viewAll')}</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3.5 sm:gap-6">
              {relatedProducts.map((rel) => (
                <ProductCard key={rel.id} product={rel} />
              ))}
            </div>
          </section>
        )}
      </div>

      {/* Mobile Sticky Quick-Add Bar */}
      <div className="fixed bottom-0 inset-x-0 z-30 md:hidden bg-[var(--xh-surface)]/95 backdrop-blur-md border-t border-[var(--xh-border)] px-4 py-2.5 pb-safe flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs text-[var(--xh-muted)] truncate">{product.name}</p>
          <p className="text-base font-bold text-[var(--xh-text)] tabular-nums">
            {formatTaka(product.price)}
          </p>
        </div>
        <button
          type="button"
          disabled={product.stock <= 0}
          onClick={() => handleAddToCart(false)}
          className="px-5 py-2.5 min-h-[44px] rounded-xl text-sm font-semibold text-[var(--xh-on-accent)] bg-[var(--xh-accent)] shrink-0 disabled:opacity-50"
        >
          {product.stock > 0 ? t(lang, 'addToCart') : t(lang, 'outOfStock')}
        </button>
      </div>

      {/* Lightbox Zoom Modal */}
      {zoomOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/90 flex items-center justify-center p-4"
          onClick={() => setZoomOpen(false)}
        >
          <button
            type="button"
            onClick={() => setZoomOpen(false)}
            className="absolute top-4 right-4 w-11 h-11 rounded-full bg-white/15 text-white hover:bg-white/25 flex items-center justify-center"
            aria-label="Close zoom"
          >
            <X className="w-6 h-6" />
          </button>
          <div
            className="max-w-3xl max-h-[88vh] w-full aspect-[3/4] rounded-2xl overflow-hidden bg-zinc-900"
            onClick={(e) => e.stopPropagation()}
          >
            <ProductImage
              src={activeImg}
              alt={product.name}
              className="w-full h-full object-contain"
            />
          </div>
        </div>
      )}
    </div>
  );
}
