import { useMemo, useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Search, SlidersHorizontal, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { computeDiscountPercent, formatTaka } from '../utils/format';
import { t } from '../utils/i18n';
import { ProductCard } from '../components/ProductCard';
import { ProductGridSkeleton } from '../components/Skeletons';

type SortOption = 'newest' | 'price-asc' | 'price-desc' | 'discount';

export function ShopPage() {
  const { products, categories, catalogLoading, lang } = useStore();
  const [searchParams, setSearchParams] = useSearchParams();

  const initialCategory = searchParams.get('category') || 'All';
  const initialFilter = searchParams.get('filter') || 'all';

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState(initialCategory);
  const [collectionFilter, setCollectionFilter] = useState<string>(initialFilter);
  const [sortBy, setSortBy] = useState<SortOption>('newest');
  const [maxPrice, setMaxPrice] = useState<number>(0);

  useEffect(() => {
    setSelectedCategory(searchParams.get('category') || 'All');
    setCollectionFilter(searchParams.get('filter') || 'all');
  }, [searchParams]);

  const highestPrice = useMemo(() => {
    if (products.length === 0) return 10000;
    return Math.max(...products.map((p) => p.price), 1000);
  }, [products]);

  const categoryNames = useMemo(() => {
    const fromCats = categories.map((c) => c.name);
    const fromProds = products.map((p) => p.category).filter(Boolean);
    return ['All', ...Array.from(new Set([...fromCats, ...fromProds]))];
  }, [categories, products]);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    let list = products.filter((p) => {
      if (
        selectedCategory !== 'All' &&
        p.category.toLowerCase() !== selectedCategory.toLowerCase()
      ) {
        return false;
      }
      if (collectionFilter === 'new' && !p.newArrival) return false;
      if (
        collectionFilter === 'sale' &&
        !p.onSale &&
        !(p.oldPrice && p.oldPrice > p.price)
      ) {
        return false;
      }
      if (collectionFilter === 'featured' && !p.featured) return false;
      if (maxPrice > 0 && p.price > maxPrice) return false;
      if (q) {
        const hay = `${p.name} ${p.category} ${p.description}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (sortBy === 'price-asc') {
      list = [...list].sort((a, b) => a.price - b.price);
    } else if (sortBy === 'price-desc') {
      list = [...list].sort((a, b) => b.price - a.price);
    } else if (sortBy === 'discount') {
      list = [...list].sort(
        (a, b) =>
          computeDiscountPercent(b.price, b.oldPrice, b.discount) -
          computeDiscountPercent(a.price, a.oldPrice, a.discount),
      );
    }

    return list;
  }, [
    products,
    selectedCategory,
    collectionFilter,
    maxPrice,
    searchQuery,
    sortBy,
  ]);

  const resetFilters = () => {
    setSearchQuery('');
    setSelectedCategory('All');
    setCollectionFilter('all');
    setMaxPrice(0);
    setSortBy('newest');
    setSearchParams({});
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 sm:py-12">
      {/* Page Title & Search */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-[var(--xh-border)]">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-[var(--xh-text)]">
            {collectionFilter === 'new'
              ? t(lang, 'newArrivals')
              : collectionFilter === 'sale'
                ? t(lang, 'saleItems')
                : t(lang, 'allProducts')}
          </h1>
          <p className="text-sm text-[var(--xh-muted)] mt-1 tabular-nums">
            {filteredProducts.length}{' '}
            {filteredProducts.length === 1 ? 'item' : 'items'}
          </p>
        </div>

        <div className="relative w-full md:w-80">
          <Search className="w-4 h-4 text-[var(--xh-muted)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={t(lang, 'searchPlaceholder')}
            className="w-full pl-10 pr-4 py-2.5 min-h-[44px] rounded-xl border border-[var(--xh-border)] bg-[var(--xh-surface)] text-sm text-[var(--xh-text)] placeholder:text-[var(--xh-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--xh-accent)]/35 focus:border-[var(--xh-accent)] transition-all"
          />
        </div>
      </div>

      {/* Filters Toolbar */}
      <div className="py-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        {/* Category Buttons */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {categoryNames.map((cat) => {
            const active = selectedCategory.toLowerCase() === cat.toLowerCase();
            return (
              <button
                key={cat}
                type="button"
                onClick={() => {
                  setSelectedCategory(cat);
                  const next = new URLSearchParams(searchParams);
                  if (cat === 'All') next.delete('category');
                  else next.set('category', cat);
                  setSearchParams(next);
                }}
                className={`px-4 py-2 min-h-[44px] rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 transition-all cursor-pointer border ${
                  active
                    ? 'bg-[var(--xh-accent)] text-[var(--xh-on-accent)] border-[var(--xh-accent)]'
                    : 'bg-[var(--xh-surface)] text-[var(--xh-text)] border-[var(--xh-border)] hover:border-[var(--xh-accent)]'
                }`}
              >
                {cat === 'All' ? t(lang, 'allCategories') : cat}
              </button>
            );
          })}
        </div>

        {/* Price & Sort Controls */}
        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[var(--xh-surface)] border border-[var(--xh-border)]">
            {[
              { id: 'all', label: 'All' },
              { id: 'new', label: 'New' },
              { id: 'sale', label: 'Sale' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setCollectionFilter(tab.id)}
                className={`px-3.5 py-2 min-h-[36px] rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                  collectionFilter === tab.id
                    ? 'bg-[var(--xh-accent)] text-[var(--xh-on-accent)] shadow-xs'
                    : 'text-[var(--xh-muted)] hover:text-[var(--xh-text)]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2 bg-[var(--xh-surface)] border border-[var(--xh-border)] rounded-xl px-3 py-1.5 min-h-[44px]">
            <SlidersHorizontal className="w-3.5 h-3.5 text-[var(--xh-muted)]" />
            <label className="text-xs text-[var(--xh-muted)] whitespace-nowrap">
              {t(lang, 'maxPrice')}:
            </label>
            <input
              type="range"
              min={0}
              max={highestPrice}
              step={100}
              value={maxPrice || highestPrice}
              onChange={(e) => {
                const val = Number(e.target.value);
                setMaxPrice(val >= highestPrice ? 0 : val);
              }}
              className="w-24 accent-pink-500"
            />
            <span className="text-xs font-semibold text-[var(--xh-text)] tabular-nums min-w-[54px]">
              {maxPrice > 0 ? formatTaka(maxPrice) : 'Any'}
            </span>
          </div>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortOption)}
            aria-label={t(lang, 'sortBy')}
            className="px-3.5 py-2 min-h-[44px] rounded-xl border border-[var(--xh-border)] bg-[var(--xh-surface)] text-xs font-semibold text-[var(--xh-text)] focus:outline-none focus:ring-2 focus:ring-[var(--xh-accent)]/35"
          >
            <option value="newest">{t(lang, 'newest')}</option>
            <option value="price-asc">{t(lang, 'priceLowHigh')}</option>
            <option value="price-desc">{t(lang, 'priceHighLow')}</option>
            <option value="discount">{t(lang, 'discountHigh')}</option>
          </select>
        </div>
      </div>

      {/* Product Grid */}
      {catalogLoading ? (
        <ProductGridSkeleton count={8} />
      ) : filteredProducts.length === 0 ? (
        <div className="py-16 text-center bg-[var(--xh-surface)] rounded-3xl border border-[var(--xh-border)] mt-4">
          <p className="text-base font-semibold text-[var(--xh-text)] mb-2">
            No matching products found
          </p>
          <p className="text-sm text-[var(--xh-muted)] mb-6">
            Try adjusting your search keywords, category, or price filter.
          </p>
          <button
            type="button"
            onClick={resetFilters}
            className="inline-flex items-center gap-2 px-5 py-2.5 min-h-[44px] rounded-xl text-sm font-semibold text-[var(--xh-on-accent)] bg-[var(--xh-accent)] hover:bg-[var(--xh-accent-hover)] transition-all cursor-pointer"
          >
            <X className="w-4 h-4" />
            <span>{t(lang, 'clearFilters')}</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3.5 sm:gap-6 pt-2">
          {filteredProducts.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      )}
    </div>
  );
}
