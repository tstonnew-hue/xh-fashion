import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  ShieldCheck,
  Truck,
  Wallet,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { HomeSectionId } from '../types';
import { t } from '../utils/i18n';
import { ProductCard } from '../components/ProductCard';
import { ProductGridSkeleton } from '../components/Skeletons';
import { ProductImage } from '../components/ProductImage';

export function HomePage() {
  const { products, categories, settings, catalogLoading, lang } = useStore();
  const [bannerIdx, setBannerIdx] = useState(0);

  const banners = settings.bannerImages.filter((url) => url.trim().length > 0);
  const safeBannerIdx = banners.length > 0 ? bannerIdx % banners.length : 0;

  const newArrivals = useMemo(
    () => products.filter((p) => p.newArrival).slice(0, 4),
    [products],
  );

  const saleItems = useMemo(
    () =>
      products
        .filter((p) => p.onSale || (p.oldPrice && p.oldPrice > p.price))
        .slice(0, 4),
    [products],
  );

  const featuredProducts = useMemo(() => {
    const featured = products.filter((p) => p.featured);
    return (featured.length > 0 ? featured : products).slice(0, 8);
  }, [products]);

  const fallbackShowcaseImage =
    featuredProducts[0]?.images[0] || products[0]?.images[0] || '';

  const sectionOrder: HomeSectionId[] =
    settings.sectionOrder && settings.sectionOrder.length > 0
      ? settings.sectionOrder
      : ['hero', 'categories', 'featured', 'promoPost', 'newArrivals', 'saleItems'];

  const isVisible = (id: HomeSectionId) =>
    settings.sectionVisibility?.[id] !== false;

  const heroCopyBlock = (
    <div
      className={`flex flex-col justify-center bg-[var(--xh-surface)] border border-[var(--xh-border)] rounded-3xl p-6 sm:p-10 lg:p-12 ${
        settings.heroLayout === 'centered'
          ? 'items-center text-center max-w-4xl mx-auto'
          : ''
      }`}
    >
      <p className="text-xs font-semibold tracking-wider uppercase text-[var(--xh-accent)] mb-3">
        {lang === 'bn' ? 'এক্সএইচ ফ্যাশন · বাংলাদেশ' : 'XH Fashion · Bangladesh'}
      </p>
      <h1 className="font-display text-3xl sm:text-5xl font-bold text-[var(--xh-text)] tracking-tight leading-[1.08] text-balance mb-4">
        {settings.heroTitle || 'Soft Silhouettes for Everyday Elegance'}
      </h1>
      <p
        className={`text-sm sm:text-base text-[var(--xh-muted)] leading-relaxed mb-7 ${
          settings.heroLayout === 'centered' ? 'max-w-2xl' : 'max-w-lg'
        }`}
      >
        {settings.heroSubtitle ||
          'Thoughtfully tailored apparel crafted for comfort across Bangladesh — Cash on Delivery & Dutch-Bangla Bank accepted.'}
      </p>
      <div
        className={`flex flex-wrap items-center gap-3 ${
          settings.heroLayout === 'centered' ? 'justify-center' : ''
        }`}
      >
        <Link
          to="/shop"
          className="inline-flex items-center justify-center gap-2 px-6 py-3.5 min-h-[48px] rounded-xl text-sm font-semibold text-[var(--xh-on-accent)] bg-[var(--xh-accent)] hover:bg-[var(--xh-accent-hover)] active:scale-[0.98] transition-all shadow-md whitespace-nowrap"
        >
          <span>{t(lang, 'shopNow')}</span>
          <ArrowRight className="w-4 h-4" />
        </Link>
        <Link
          to="/shop?filter=new"
          className="inline-flex items-center justify-center px-6 py-3.5 min-h-[48px] rounded-xl text-sm font-semibold text-[var(--xh-text)] bg-[var(--xh-surface-alt)] border border-[var(--xh-border)] hover:border-[var(--xh-accent)] transition-colors whitespace-nowrap"
        >
          {t(lang, 'exploreNew')}
        </Link>
      </div>

      <div className="grid grid-cols-3 gap-3 pt-7 mt-7 border-t border-[var(--xh-border)] w-full text-xs font-medium text-[var(--xh-muted)]">
        <div className="flex items-center gap-1.5 justify-center sm:justify-start">
          <Truck className="w-4 h-4 text-[var(--xh-accent)] shrink-0" />
          <span className="truncate">Fast Delivery</span>
        </div>
        <div className="flex items-center gap-1.5 justify-center sm:justify-start">
          <Wallet className="w-4 h-4 text-[var(--xh-accent)] shrink-0" />
          <span className="truncate">COD &amp; DBBL</span>
        </div>
        <div className="flex items-center gap-1.5 justify-center sm:justify-start">
          <ShieldCheck className="w-4 h-4 text-[var(--xh-accent)] shrink-0" />
          <span className="truncate">Quality Checked</span>
        </div>
      </div>
    </div>
  );

  const heroMediaBlock = (
    <div className="relative rounded-3xl overflow-hidden border border-[var(--xh-border)] bg-[var(--xh-surface)] min-h-[300px] sm:min-h-[400px] lg:min-h-[470px]">
      {banners.length > 0 ? (
        <>
          <ProductImage
            src={banners[safeBannerIdx]}
            alt="XH Fashion Showcase"
            className="w-full h-full object-cover"
          />
          {banners.length > 1 && (
            <>
              <button
                type="button"
                onClick={() =>
                  setBannerIdx(
                    (prev) => (prev - 1 + banners.length) % banners.length,
                  )
                }
                className="absolute left-3 top-1/2 -translate-y-1/2 w-11 h-11 rounded-full bg-black/55 backdrop-blur-md text-white flex items-center justify-center hover:bg-black/75 transition-colors cursor-pointer"
                aria-label="Previous banner"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
              <button
                type="button"
                onClick={() =>
                  setBannerIdx((prev) => (prev + 1) % banners.length)
                }
                className="absolute right-3 top-1/2 -translate-y-1/2 w-11 h-11 rounded-full bg-black/55 backdrop-blur-md text-white flex items-center justify-center hover:bg-black/75 transition-colors cursor-pointer"
                aria-label="Next banner"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
              <div className="absolute bottom-4 inset-x-0 flex justify-center gap-2">
                {banners.map((_, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setBannerIdx(idx)}
                    className={`h-2 rounded-full transition-all cursor-pointer ${
                      idx === safeBannerIdx
                        ? 'w-6 bg-[var(--xh-accent)]'
                        : 'w-2 bg-white/75'
                    }`}
                    aria-label={`Banner ${idx + 1}`}
                  />
                ))}
              </div>
            </>
          )}
        </>
      ) : fallbackShowcaseImage ? (
        <div className="relative w-full h-full min-h-[320px] sm:min-h-[420px] lg:min-h-[470px]">
          <ProductImage
            src={fallbackShowcaseImage}
            alt="XH Fashion Featured Edit"
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-transparent flex flex-col justify-end p-6 sm:p-8">
            <p className="text-xs font-semibold uppercase tracking-wider text-pink-300">
              Dhaka · Chattogram · Nationwide
            </p>
            <p className="font-display text-2xl sm:text-3xl font-bold text-white mt-1">
              {featuredProducts[0]?.name || 'Curated Season Edit'}
            </p>
            {featuredProducts[0] && (
              <Link
                to={`/product/${featuredProducts[0].id}`}
                className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-white hover:text-pink-300 transition-colors w-fit"
              >
                <span>View Featured Piece</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            )}
          </div>
        </div>
      ) : null}
    </div>
  );

  const renderSection = (id: HomeSectionId): React.ReactNode => {
    if (!isVisible(id)) return null;

    if (id === 'hero') {
      if (settings.heroLayout === 'centered') {
        return (
          <section
            key="hero"
            className="max-w-7xl mx-auto px-4 sm:px-6 pt-6 pb-10 sm:pt-10 sm:pb-14 space-y-6"
          >
            {heroCopyBlock}
            {banners.length > 0 && (
              <div className="max-w-5xl mx-auto">{heroMediaBlock}</div>
            )}
          </section>
        );
      }

      return (
        <section
          key="hero"
          className="max-w-7xl mx-auto px-4 sm:px-6 pt-6 pb-10 sm:pt-10 sm:pb-14"
        >
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-stretch">
            <div
              className={`lg:col-span-6 flex ${
                settings.heroLayout === 'split-left' ? 'lg:order-2' : 'lg:order-1'
              }`}
            >
              <div className="w-full flex">{heroCopyBlock}</div>
            </div>
            <div
              className={`lg:col-span-6 ${
                settings.heroLayout === 'split-left' ? 'lg:order-1' : 'lg:order-2'
              }`}
            >
              {heroMediaBlock}
            </div>
          </div>
        </section>
      );
    }

    if (id === 'categories') {
      if (categories.length === 0) return null;
      return (
        <section
          key="categories"
          className="max-w-7xl mx-auto px-4 sm:px-6 py-8 sm:py-10 border-t border-[var(--xh-border)]"
        >
          <div className="flex items-center justify-between mb-6 gap-4">
            <h2 className="font-display text-xl sm:text-2xl font-bold text-[var(--xh-text)]">
              {settings.sectionTitles?.categories || t(lang, 'categories')}
            </h2>
            <Link
              to="/shop"
              className="text-sm font-semibold text-[var(--xh-accent)] hover:opacity-80 inline-flex items-center gap-1 whitespace-nowrap shrink-0"
            >
              <span>{t(lang, 'viewAll')}</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-4">
            {categories.map((cat) => (
              <Link
                key={cat.id}
                to={`/shop?category=${encodeURIComponent(cat.name)}`}
                className="group rounded-2xl border border-[var(--xh-border)] bg-[var(--xh-surface)] hover:border-[var(--xh-accent)] p-4 flex flex-col items-center text-center transition-all min-h-[112px] justify-center"
              >
                {cat.imageUrl ? (
                  <div className="w-16 h-16 rounded-xl overflow-hidden mb-3 bg-[var(--xh-surface-alt)] border border-[var(--xh-border)]">
                    <ProductImage
                      src={cat.imageUrl}
                      alt={cat.name}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                    />
                  </div>
                ) : null}
                <span className="text-sm font-semibold text-[var(--xh-text)] group-hover:text-[var(--xh-accent)] transition-colors">
                  {cat.name}
                </span>
              </Link>
            ))}
          </div>
        </section>
      );
    }

    if (id === 'promoPost') {
      const posts = settings.editorialPosts || [];
      if (posts.length === 0) return null;
      return (
        <section
          key="promoPost"
          className="max-w-7xl mx-auto px-4 sm:px-6 py-10 border-t border-[var(--xh-border)]"
        >
          <div className="flex items-center justify-between mb-6 gap-4">
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[var(--xh-text)]">
              {settings.sectionTitles?.promoPost || 'Style Stories & Lookbook'}
            </h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {posts.map((post) => (
              <article
                key={post.id}
                className="rounded-3xl border border-[var(--xh-border)] bg-[var(--xh-surface)] overflow-hidden grid grid-cols-1 sm:grid-cols-12 items-stretch"
              >
                {post.imageUrl ? (
                  <div className="sm:col-span-5 aspect-[4/3] sm:aspect-auto min-h-[200px] bg-[var(--xh-surface-alt)]">
                    <ProductImage
                      src={post.imageUrl}
                      alt={post.title}
                      className="w-full h-full object-cover"
                    />
                  </div>
                ) : null}
                <div
                  className={`${
                    post.imageUrl ? 'sm:col-span-7' : 'sm:col-span-12'
                  } p-6 flex flex-col justify-between gap-4`}
                >
                  <div className="space-y-2">
                    <p className="text-xs font-semibold uppercase tracking-wider text-[var(--xh-accent)]">
                      {post.tag || 'Editorial'}
                    </p>
                    <h3 className="font-display text-lg sm:text-xl font-bold text-[var(--xh-text)] leading-snug">
                      {post.title}
                    </h3>
                    <p className="text-sm text-[var(--xh-muted)] leading-relaxed line-clamp-3">
                      {post.body}
                    </p>
                  </div>
                  <Link
                    to={post.ctaLink || '/shop'}
                    className="inline-flex items-center gap-2 text-sm font-semibold text-[var(--xh-accent)] hover:opacity-80 w-fit min-h-[40px]"
                  >
                    <span>{post.ctaLabel || 'Explore'}</span>
                    <ArrowRight className="w-4 h-4" />
                  </Link>
                </div>
              </article>
            ))}
          </div>
        </section>
      );
    }

    if (id === 'newArrivals') {
      if (catalogLoading) {
        return (
          <section
            key="newArrivals"
            className="max-w-7xl mx-auto px-4 sm:px-6 py-10"
          >
            <ProductGridSkeleton count={4} />
          </section>
        );
      }
      if (newArrivals.length === 0) return null;
      return (
        <section
          key="newArrivals"
          className="max-w-7xl mx-auto px-4 sm:px-6 py-10 border-t border-[var(--xh-border)]"
        >
          <div className="flex items-center justify-between mb-6 gap-4">
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[var(--xh-text)]">
              {settings.sectionTitles?.newArrivals || t(lang, 'newArrivals')}
            </h2>
            <Link
              to="/shop?filter=new"
              className="text-sm font-semibold text-[var(--xh-accent)] hover:opacity-80 inline-flex items-center gap-1 whitespace-nowrap shrink-0"
            >
              <span>{t(lang, 'viewAll')}</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3.5 sm:gap-6">
            {newArrivals.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        </section>
      );
    }

    if (id === 'featured') {
      if (catalogLoading) {
        return (
          <section
            key="featured"
            className="max-w-7xl mx-auto px-4 sm:px-6 py-10"
          >
            <ProductGridSkeleton count={4} />
          </section>
        );
      }
      if (featuredProducts.length === 0) return null;
      return (
        <section
          key="featured"
          className="max-w-7xl mx-auto px-4 sm:px-6 py-10 border-t border-[var(--xh-border)]"
        >
          <div className="flex items-center justify-between mb-6 gap-4">
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[var(--xh-text)]">
              {settings.sectionTitles?.featured || t(lang, 'featured')}
            </h2>
            <Link
              to="/shop"
              className="text-sm font-semibold text-[var(--xh-accent)] hover:opacity-80 inline-flex items-center gap-1 whitespace-nowrap shrink-0"
            >
              <span>{t(lang, 'viewAll')}</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3.5 sm:gap-6">
            {featuredProducts.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        </section>
      );
    }

    if (id === 'saleItems') {
      if (saleItems.length === 0) return null;
      return (
        <section
          key="saleItems"
          className="max-w-7xl mx-auto px-4 sm:px-6 py-10 border-t border-[var(--xh-border)]"
        >
          <div className="flex items-center justify-between mb-6 gap-4">
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[var(--xh-text)]">
              {settings.sectionTitles?.saleItems || t(lang, 'saleItems')}
            </h2>
            <Link
              to="/shop?filter=sale"
              className="text-sm font-semibold text-[var(--xh-accent)] hover:opacity-80 inline-flex items-center gap-1 whitespace-nowrap shrink-0"
            >
              <span>{t(lang, 'viewAll')}</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3.5 sm:gap-6">
            {saleItems.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        </section>
      );
    }

    return null;
  };

  return (
    <div className="bg-[var(--xh-bg)] text-[var(--xh-text)]">
      {sectionOrder.map((id) => renderSection(id))}

      {!catalogLoading && products.length === 0 && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 py-12">
          <div className="rounded-3xl border border-[var(--xh-border)] bg-[var(--xh-surface)] p-10 text-center max-w-2xl mx-auto">
            <h2 className="font-display text-2xl font-bold text-[var(--xh-text)] mb-2">
              XH Fashion Catalog
            </h2>
            <p className="text-sm text-[var(--xh-muted)] mb-6">
              {t(lang, 'noProductsYet')}
            </p>
            <Link
              to="/admin"
              className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl text-sm font-semibold text-[var(--xh-on-accent)] bg-[var(--xh-accent)] hover:bg-[var(--xh-accent-hover)] transition-all"
            >
              <span>{t(lang, 'goToAdmin')}</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </section>
      )}
    </div>
  );
}
