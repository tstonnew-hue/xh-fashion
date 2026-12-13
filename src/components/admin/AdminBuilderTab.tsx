import React, { useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  Eye,
  EyeOff,
  Flame,
  Layout,
  Palette,
  Plus,
  Save,
  Trash2,
  Upload,
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import {
  EditorialPost,
  HeroLayout,
  HomeSectionId,
  Product,
  ThemePreset,
} from '../../types';
import { formatTaka } from '../../utils/format';
import { uploadAdminImage } from '../../utils/storageUpload';
import { buildThemeStyleVars, THEME_PRESETS } from '../../utils/theme';
import { ProductImage } from '../ProductImage';

const SECTION_LABELS: Record<HomeSectionId, string> = {
  hero: 'Hero Campaign Banner',
  categories: 'Category Grid',
  featured: 'Featured & High-Demand Products',
  promoPost: 'Editorial Posts & Lookbook',
  newArrivals: 'New Arrivals Grid',
  saleItems: 'Special Sale Offers',
};

export function AdminBuilderTab({ adminToken }: { adminToken: string }) {
  const { products, settings, refreshCatalog, showToast } = useStore();

  const [themePreset, setThemePreset] = useState<ThemePreset>(
    settings.themePreset || 'navy',
  );
  const [themeBgColor, setThemeBgColor] = useState(
    settings.themeBgColor || '#0B132B',
  );
  const [themeSurfaceColor, setThemeSurfaceColor] = useState(
    settings.themeSurfaceColor || '#141F3D',
  );
  const [themeAccentColor, setThemeAccentColor] = useState(
    settings.themeAccentColor || '#EC4899',
  );
  const [themeTextColor, setThemeTextColor] = useState(
    settings.themeTextColor || '#F8FAFC',
  );

  const [heroLayout, setHeroLayout] = useState<HeroLayout>(
    settings.heroLayout || 'split-right',
  );
  const [heroTitle, setHeroTitle] = useState(settings.heroTitle || '');
  const [heroSubtitle, setHeroSubtitle] = useState(settings.heroSubtitle || '');
  const [announcementText, setAnnouncementText] = useState(
    settings.announcementText || '',
  );

  const [sectionOrder, setSectionOrder] = useState<HomeSectionId[]>(
    settings.sectionOrder || [
      'hero',
      'categories',
      'featured',
      'promoPost',
      'newArrivals',
      'saleItems',
    ],
  );
  const [sectionVisibility, setSectionVisibility] = useState<
    Record<HomeSectionId, boolean>
  >(
    settings.sectionVisibility || {
      hero: true,
      categories: true,
      featured: true,
      promoPost: true,
      newArrivals: true,
      saleItems: true,
    },
  );
  const [sectionTitles, setSectionTitles] = useState(
    settings.sectionTitles || {
      categories: 'Shop by Category',
      featured: 'Featured & High-Demand',
      promoPost: 'Style Stories & Lookbook',
      newArrivals: 'New Arrivals',
      saleItems: 'Special Offers',
    },
  );

  const [editorialPosts, setEditorialPosts] = useState<EditorialPost[]>(
    settings.editorialPosts || [],
  );
  const [uploadingPostId, setUploadingPostId] = useState<string | null>(null);
  const [savingBuilder, setSavingBuilder] = useState(false);

  // Quick inline edits for demanding products
  const [productDrafts, setProductDrafts] = useState<
    Record<
      string,
      {
        price: string;
        oldPrice: string;
        stock: string;
        featured: boolean;
        onSale: boolean;
      }
    >
  >({});
  const [savingProductId, setSavingProductId] = useState<string | null>(null);

  useEffect(() => {
    setThemePreset(settings.themePreset || 'navy');
    setThemeBgColor(settings.themeBgColor || '#0B132B');
    setThemeSurfaceColor(settings.themeSurfaceColor || '#141F3D');
    setThemeAccentColor(settings.themeAccentColor || '#EC4899');
    setThemeTextColor(settings.themeTextColor || '#F8FAFC');
    setHeroLayout(settings.heroLayout || 'split-right');
    setHeroTitle(settings.heroTitle || '');
    setHeroSubtitle(settings.heroSubtitle || '');
    setAnnouncementText(settings.announcementText || '');
    if (settings.sectionOrder?.length) setSectionOrder(settings.sectionOrder);
    if (settings.sectionVisibility) setSectionVisibility(settings.sectionVisibility);
    if (settings.sectionTitles) setSectionTitles(settings.sectionTitles);
    if (settings.editorialPosts) setEditorialPosts(settings.editorialPosts);
  }, [settings]);

  useEffect(() => {
    const next: Record<
      string,
      {
        price: string;
        oldPrice: string;
        stock: string;
        featured: boolean;
        onSale: boolean;
      }
    > = {};
    for (const p of products) {
      next[p.id] = {
        price: String(p.price),
        oldPrice:
          p.oldPrice !== null && p.oldPrice !== undefined
            ? String(p.oldPrice)
            : '',
        stock: String(p.stock),
        featured: p.featured,
        onSale: p.onSale,
      };
    }
    setProductDrafts(next);
  }, [products]);

  const applyPreset = (presetId: Exclude<ThemePreset, 'custom'>) => {
    const found = THEME_PRESETS.find((p) => p.id === presetId);
    if (!found) return;
    setThemePreset(found.id);
    setThemeBgColor(found.bgColor);
    setThemeSurfaceColor(found.surfaceColor);
    setThemeAccentColor(found.accentColor);
    setThemeTextColor(found.textColor);
  };

  const moveSection = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= sectionOrder.length) return;
    const next = [...sectionOrder];
    const [item] = next.splice(idx, 1);
    next.splice(target, 0, item);
    setSectionOrder(next);
  };

  const toggleSectionVisibility = (id: HomeSectionId) => {
    setSectionVisibility((prev) => ({
      ...prev,
      [id]: prev[id] === false,
    }));
  };

  const handleAddPost = () => {
    if (editorialPosts.length >= 6) {
      showToast('Maximum 6 editorial posts supported.', 'error');
      return;
    }
    setEditorialPosts((prev) => [
      ...prev,
      {
        id: `post_${Date.now()}`,
        tag: 'New Story',
        title: 'Curated Capsule Feature',
        body: 'Highlight seasonal fabrics, outfit pairings, or exclusive Bangladeshi craft notes.',
        imageUrl: products[0]?.images[0] || '',
        ctaLabel: 'Shop Collection',
        ctaLink: '/shop',
      },
    ]);
  };

  const updatePost = (id: string, patch: Partial<EditorialPost>) => {
    setEditorialPosts((prev) =>
      prev.map((post) => (post.id === id ? { ...post, ...patch } : post)),
    );
  };

  const removePost = (id: string) => {
    setEditorialPosts((prev) => prev.filter((post) => post.id !== id));
  };

  const handlePostImageUpload = async (
    postId: string,
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingPostId(postId);
    try {
      const url = await uploadAdminImage(file, adminToken);
      updatePost(postId, { imageUrl: url });
      showToast('Post image uploaded', 'success');
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Upload failed',
        'error',
      );
    } finally {
      setUploadingPostId(null);
      e.target.value = '';
    }
  };

  const handlePublishBuilder = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingBuilder(true);
    try {
      const res = await fetch('/api/admin/settings', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({
          themePreset,
          themeBgColor,
          themeSurfaceColor,
          themeAccentColor,
          themeTextColor,
          heroLayout,
          heroTitle: heroTitle.trim().slice(0, 160),
          heroSubtitle: heroSubtitle.trim().slice(0, 320),
          announcementText: announcementText.trim().slice(0, 200),
          sectionOrder,
          sectionVisibility,
          sectionTitles,
          editorialPosts,
        }),
      });
      if (!res.ok) {
        const data = (await res.json()) as { error?: string };
        throw new Error(data.error || 'Failed to publish site changes.');
      }
      showToast('Website layout & theme published live!', 'success');
      await refreshCatalog();
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Failed to publish changes',
        'error',
      );
    } finally {
      setSavingBuilder(false);
    }
  };

  const handleSaveQuickProduct = async (product: Product) => {
    const draft = productDrafts[product.id];
    if (!draft) return;
    const price = Math.max(0, Number(draft.price) || 0);
    const oldPrice = draft.oldPrice.trim()
      ? Math.max(0, Number(draft.oldPrice) || 0)
      : null;
    const stock = Math.max(0, Math.round(Number(draft.stock) || 0));

    setSavingProductId(product.id);
    try {
      const res = await fetch(`/api/admin/products/${product.id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({
          price,
          oldPrice,
          stock,
          featured: draft.featured,
          onSale: draft.onSale,
        }),
      });
      if (!res.ok) {
        const data = (await res.json()) as { error?: string };
        throw new Error(data.error || 'Could not update product.');
      }
      showToast(`${product.name} updated`, 'success');
      await refreshCatalog();
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Failed to update product',
        'error',
      );
    } finally {
      setSavingProductId(null);
    }
  };

  const previewVars = buildThemeStyleVars({
    themeBgColor,
    themeSurfaceColor,
    themeAccentColor,
    themeTextColor,
  });

  return (
    <div className="space-y-8">
      <form onSubmit={handlePublishBuilder} className="space-y-6">
        {/* Top Bar + Publish Action */}
        <div className="bg-white border border-zinc-200 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-lg font-bold text-zinc-900">
              Visual Site &amp; Theme Builder
            </h2>
            <p className="text-xs text-zinc-500 mt-0.5">
              Customize store colors, section positions, hero alignment, and
              lookbook posts just like a live page builder.
            </p>
          </div>
          <button
            type="submit"
            disabled={savingBuilder}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 min-h-[44px] rounded-xl text-sm font-semibold text-white bg-gradient-to-r from-pink-500 to-rose-500 hover:from-pink-600 hover:to-rose-600 disabled:opacity-50 cursor-pointer shrink-0"
          >
            <Save className="w-4 h-4" />
            <span>{savingBuilder ? 'Publishing...' : 'Publish Site Changes'}</span>
          </button>
        </div>

        {/* 1. Theme Palette & Live Preview */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-7 bg-white border border-zinc-200 rounded-2xl p-6 space-y-5">
            <div className="flex items-center gap-2">
              <Palette className="w-4 h-4 text-pink-600" />
              <h3 className="font-display text-base font-bold text-zinc-900">
                Color Theme &amp; Background
              </h3>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {THEME_PRESETS.map((preset) => {
                const active = themePreset === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => applyPreset(preset.id)}
                    className={`p-3.5 rounded-2xl border-2 text-left transition-all cursor-pointer ${
                      active
                        ? 'border-pink-500 bg-pink-50/40'
                        : 'border-zinc-200 bg-white hover:border-zinc-300'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center gap-1.5">
                        <span
                          className="w-4 h-4 rounded-full border border-zinc-300"
                          style={{ backgroundColor: preset.bgColor }}
                        />
                        <span
                          className="w-4 h-4 rounded-full border border-zinc-300"
                          style={{ backgroundColor: preset.surfaceColor }}
                        />
                        <span
                          className="w-4 h-4 rounded-full border border-zinc-300"
                          style={{ backgroundColor: preset.accentColor }}
                        />
                      </div>
                      {active && <Check className="w-4 h-4 text-pink-600" />}
                    </div>
                    <p className="text-sm font-semibold text-zinc-900">
                      {preset.name}
                    </p>
                    <p className="text-xs text-zinc-500 mt-0.5 leading-snug">
                      {preset.description}
                    </p>
                  </button>
                );
              })}
            </div>

            {/* Custom Color Pickers */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 border-t border-zinc-100">
              {[
                {
                  label: 'Background',
                  value: themeBgColor,
                  setter: setThemeBgColor,
                },
                {
                  label: 'Card Surface',
                  value: themeSurfaceColor,
                  setter: setThemeSurfaceColor,
                },
                {
                  label: 'Button Accent',
                  value: themeAccentColor,
                  setter: setThemeAccentColor,
                },
                {
                  label: 'Text Color',
                  value: themeTextColor,
                  setter: setThemeTextColor,
                },
              ].map((item) => (
                <label
                  key={item.label}
                  className="p-2.5 rounded-xl border border-zinc-200 bg-zinc-50 flex items-center gap-2.5 cursor-pointer"
                >
                  <input
                    type="color"
                    value={item.value}
                    onChange={(e) => {
                      setThemePreset('custom');
                      item.setter(e.target.value);
                    }}
                    className="w-8 h-8 rounded-lg border border-zinc-200 cursor-pointer shrink-0"
                  />
                  <div className="min-w-0">
                    <span className="block text-[11px] font-semibold text-zinc-700 truncate">
                      {item.label}
                    </span>
                    <span className="block text-[11px] font-mono text-zinc-500 uppercase">
                      {item.value}
                    </span>
                  </div>
                </label>
              ))}
            </div>
          </div>

          {/* Live Theme Miniature Preview */}
          <div className="lg:col-span-5 bg-white border border-zinc-200 rounded-2xl p-5 space-y-3">
            <p className="text-xs font-semibold text-zinc-500">
              Live Storefront Preview
            </p>
            <div
              style={previewVars}
              className="rounded-2xl p-5 border border-[var(--xh-border)] bg-[var(--xh-bg)] text-[var(--xh-text)] space-y-4"
            >
              <div className="flex items-center justify-between pb-2.5 border-b border-[var(--xh-border)]">
                <span className="font-display font-bold text-base">
                  XH <span className="text-[var(--xh-accent)]">Fashion</span>
                </span>
                <span className="px-3 py-1 rounded-lg text-xs font-semibold bg-[var(--xh-accent)] text-[var(--xh-on-accent)]">
                  Bag (2)
                </span>
              </div>
              <div className="rounded-xl p-4 bg-[var(--xh-surface)] border border-[var(--xh-border)] space-y-2">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-[var(--xh-accent)]">
                  {announcementText || 'Nationwide Delivery'}
                </p>
                <p className="font-display font-bold text-base leading-snug line-clamp-2">
                  {heroTitle || 'Soft Silhouettes for Everyday Elegance'}
                </p>
                <p className="text-xs text-[var(--xh-muted)] line-clamp-2">
                  {heroSubtitle}
                </p>
                <div className="pt-1">
                  <span className="inline-block px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-[var(--xh-accent)] text-[var(--xh-on-accent)]">
                    Shop Collection
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* 2. Section Order & Positions + Hero Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-6 bg-white border border-zinc-200 rounded-2xl p-6 space-y-4">
            <div className="flex items-center gap-2">
              <Layout className="w-4 h-4 text-pink-600" />
              <h3 className="font-display text-base font-bold text-zinc-900">
                Section Positions &amp; Titles
              </h3>
            </div>
            <p className="text-xs text-zinc-500">
              Reorder homepage blocks up or down, toggle visibility, or rename
              section headings.
            </p>

            <div className="space-y-2.5">
              {sectionOrder.map((id, idx) => {
                const visible = sectionVisibility[id] !== false;
                return (
                  <div
                    key={id}
                    className={`p-3 rounded-xl border transition-colors ${
                      visible
                        ? 'border-zinc-200 bg-zinc-50/70'
                        : 'border-zinc-200 bg-zinc-100/60 opacity-60'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-zinc-900">
                        {idx + 1}. {SECTION_LABELS[id]}
                      </span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => moveSection(idx, -1)}
                          className="w-9 h-9 rounded-lg border border-zinc-200 bg-white flex items-center justify-center text-zinc-600 hover:text-pink-600 disabled:opacity-30 cursor-pointer"
                          aria-label={`Move ${SECTION_LABELS[id]} up`}
                        >
                          <ArrowUp className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === sectionOrder.length - 1}
                          onClick={() => moveSection(idx, 1)}
                          className="w-9 h-9 rounded-lg border border-zinc-200 bg-white flex items-center justify-center text-zinc-600 hover:text-pink-600 disabled:opacity-30 cursor-pointer"
                          aria-label={`Move ${SECTION_LABELS[id]} down`}
                        >
                          <ArrowDown className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleSectionVisibility(id)}
                          className={`w-9 h-9 rounded-lg border flex items-center justify-center cursor-pointer ${
                            visible
                              ? 'border-pink-200 bg-pink-50 text-pink-600'
                              : 'border-zinc-200 bg-white text-zinc-400'
                          }`}
                          aria-label={visible ? 'Hide section' : 'Show section'}
                        >
                          {visible ? (
                            <Eye className="w-4 h-4" />
                          ) : (
                            <EyeOff className="w-4 h-4" />
                          )}
                        </button>
                      </div>
                    </div>

                    {id !== 'hero' && (
                      <div className="mt-2">
                        <input
                          type="text"
                          value={sectionTitles[id] || ''}
                          onChange={(e) =>
                            setSectionTitles((prev) => ({
                              ...prev,
                              [id]: e.target.value,
                            }))
                          }
                          placeholder="Section heading"
                          className="w-full px-3 py-1.5 rounded-lg border border-zinc-200 bg-white text-xs text-zinc-800"
                        />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Hero Alignment & Copy */}
          <div className="lg:col-span-6 bg-white border border-zinc-200 rounded-2xl p-6 space-y-4">
            <h3 className="font-display text-base font-bold text-zinc-900">
              Hero Position &amp; Store Copy
            </h3>

            <div>
              <label className="block text-xs font-semibold text-zinc-700 mb-2">
                Hero Layout Position
              </label>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { id: 'split-right', label: 'Text Left · Photo Right' },
                  { id: 'split-left', label: 'Photo Left · Text Right' },
                  { id: 'centered', label: 'Centered Editorial' },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setHeroLayout(opt.id as HeroLayout)}
                    className={`p-2.5 rounded-xl border text-xs font-semibold text-center cursor-pointer transition-colors ${
                      heroLayout === opt.id
                        ? 'border-pink-500 bg-pink-50 text-pink-700'
                        : 'border-zinc-200 bg-white text-zinc-700 hover:border-zinc-300'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-700 mb-1.5">
                Top Announcement Strip
              </label>
              <input
                type="text"
                value={announcementText}
                onChange={(e) => setAnnouncementText(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-700 mb-1.5">
                Hero Main Headline
              </label>
              <input
                type="text"
                value={heroTitle}
                onChange={(e) => setHeroTitle(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-700 mb-1.5">
                Hero Subtitle
              </label>
              <textarea
                rows={3}
                value={heroSubtitle}
                onChange={(e) => setHeroSubtitle(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 text-sm"
              />
            </div>
          </div>
        </div>

        {/* 3. Editorial Posts & Lookbook Editor */}
        <div className="bg-white border border-zinc-200 rounded-2xl p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="font-display text-base font-bold text-zinc-900">
                Editorial Posts &amp; Lookbook Stories ({editorialPosts.length}/6)
              </h3>
              <p className="text-xs text-zinc-500 mt-0.5">
                Create or customize promotional stories, style notes, and campaign
                cards displayed on your homepage.
              </p>
            </div>
            <button
              type="button"
              onClick={handleAddPost}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-pink-300 bg-pink-50 text-xs font-semibold text-pink-700 hover:bg-pink-100 cursor-pointer self-start sm:self-auto"
            >
              <Plus className="w-4 h-4" />
              <span>Add Post</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {editorialPosts.map((post) => (
              <div
                key={post.id}
                className="p-4 rounded-2xl border border-zinc-200 bg-zinc-50/70 space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <input
                    type="text"
                    value={post.tag}
                    onChange={(e) => updatePost(post.id, { tag: e.target.value })}
                    placeholder="Tag (e.g. Lookbook)"
                    className="px-3 py-1.5 rounded-lg border border-zinc-200 bg-white text-xs font-semibold text-pink-600 w-40"
                  />
                  <button
                    type="button"
                    onClick={() => removePost(post.id)}
                    className="p-1.5 rounded-lg text-zinc-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                    aria-label="Remove post"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                <input
                  type="text"
                  value={post.title}
                  onChange={(e) => updatePost(post.id, { title: e.target.value })}
                  placeholder="Post Headline"
                  className="w-full px-3 py-2 rounded-xl border border-zinc-200 bg-white text-sm font-semibold text-zinc-900"
                />

                <textarea
                  rows={2}
                  value={post.body}
                  onChange={(e) => updatePost(post.id, { body: e.target.value })}
                  placeholder="Short description..."
                  className="w-full px-3 py-2 rounded-xl border border-zinc-200 bg-white text-xs text-zinc-700"
                />

                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={post.ctaLabel}
                    onChange={(e) =>
                      updatePost(post.id, { ctaLabel: e.target.value })
                    }
                    placeholder="Button text"
                    className="px-3 py-2 rounded-xl border border-zinc-200 bg-white text-xs"
                  />
                  <input
                    type="text"
                    value={post.ctaLink}
                    onChange={(e) =>
                      updatePost(post.id, { ctaLink: e.target.value })
                    }
                    placeholder="/shop"
                    className="px-3 py-2 rounded-xl border border-zinc-200 bg-white text-xs font-mono"
                  />
                </div>

                <div className="flex items-center gap-3 pt-1">
                  {post.imageUrl ? (
                    <div className="w-14 h-14 rounded-xl overflow-hidden border border-zinc-200 bg-white shrink-0">
                      <ProductImage
                        src={post.imageUrl}
                        alt={post.title}
                        className="w-full h-full object-cover"
                      />
                    </div>
                  ) : null}
                  <div className="flex-1 space-y-1.5">
                    <input
                      type="url"
                      value={post.imageUrl}
                      onChange={(e) =>
                        updatePost(post.id, { imageUrl: e.target.value })
                      }
                      placeholder="Image URL"
                      className="w-full px-3 py-1.5 rounded-lg border border-zinc-200 bg-white text-xs"
                    />
                    <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-pink-600 cursor-pointer">
                      <Upload className="w-3.5 h-3.5" />
                      <span>
                        {uploadingPostId === post.id
                          ? 'Uploading...'
                          : 'Upload Photo'}
                      </span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={(e) => handlePostImageUpload(post.id, e)}
                        className="hidden"
                      />
                    </label>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </form>

      {/* 4. Quick Demanding Products Editor */}
      <div className="bg-white border border-zinc-200 rounded-2xl p-6 space-y-4">
        <div className="flex items-center gap-2">
          <Flame className="w-4 h-4 text-pink-600" />
          <h3 className="font-display text-base font-bold text-zinc-900">
            Quick Demanding Products &amp; Offer Control
          </h3>
        </div>
        <p className="text-xs text-zinc-500">
          Quickly adjust prices, stock, and featured or sale status for your
          high-demand items.
        </p>

        <div className="divide-y divide-zinc-100">
          {products.map((product) => {
            const draft = productDrafts[product.id];
            if (!draft) return null;
            return (
              <div
                key={product.id}
                className="py-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-11 h-14 rounded-lg overflow-hidden bg-zinc-100 border border-zinc-200 shrink-0">
                    <ProductImage
                      src={product.images[0]}
                      alt={product.name}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-zinc-900 truncate">
                      {product.name}
                    </p>
                    <p className="text-xs text-zinc-500 tabular-nums">
                      Current: {formatTaka(product.price)} · Stock {product.stock}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <label className="text-xs text-zinc-600 flex items-center gap-1">
                    <span>৳</span>
                    <input
                      type="number"
                      min={0}
                      value={draft.price}
                      onChange={(e) =>
                        setProductDrafts((prev) => ({
                          ...prev,
                          [product.id]: { ...draft, price: e.target.value },
                        }))
                      }
                      className="w-20 px-2.5 py-1.5 rounded-lg border border-zinc-200 text-xs font-semibold tabular-nums"
                    />
                  </label>
                  <label className="text-xs text-zinc-600 flex items-center gap-1">
                    <span>Old ৳</span>
                    <input
                      type="number"
                      min={0}
                      value={draft.oldPrice}
                      onChange={(e) =>
                        setProductDrafts((prev) => ({
                          ...prev,
                          [product.id]: { ...draft, oldPrice: e.target.value },
                        }))
                      }
                      placeholder="—"
                      className="w-20 px-2.5 py-1.5 rounded-lg border border-zinc-200 text-xs tabular-nums"
                    />
                  </label>
                  <label className="text-xs text-zinc-600 flex items-center gap-1">
                    <span>Stock</span>
                    <input
                      type="number"
                      min={0}
                      value={draft.stock}
                      onChange={(e) =>
                        setProductDrafts((prev) => ({
                          ...prev,
                          [product.id]: { ...draft, stock: e.target.value },
                        }))
                      }
                      className="w-16 px-2.5 py-1.5 rounded-lg border border-zinc-200 text-xs tabular-nums"
                    />
                  </label>

                  <label className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-700 cursor-pointer px-2 py-1 rounded-lg bg-zinc-50 border border-zinc-200">
                    <input
                      type="checkbox"
                      checked={draft.featured}
                      onChange={(e) =>
                        setProductDrafts((prev) => ({
                          ...prev,
                          [product.id]: {
                            ...draft,
                            featured: e.target.checked,
                          },
                        }))
                      }
                      className="accent-pink-600"
                    />
                    <span>High-Demand</span>
                  </label>

                  <label className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-700 cursor-pointer px-2 py-1 rounded-lg bg-zinc-50 border border-zinc-200">
                    <input
                      type="checkbox"
                      checked={draft.onSale}
                      onChange={(e) =>
                        setProductDrafts((prev) => ({
                          ...prev,
                          [product.id]: { ...draft, onSale: e.target.checked },
                        }))
                      }
                      className="accent-pink-600"
                    />
                    <span>On Sale</span>
                  </label>

                  <button
                    type="button"
                    disabled={savingProductId === product.id}
                    onClick={() => handleSaveQuickProduct(product)}
                    className="px-3.5 py-1.5 rounded-lg bg-zinc-900 hover:bg-pink-600 text-white text-xs font-semibold transition-colors disabled:opacity-50 cursor-pointer"
                  >
                    {savingProductId === product.id ? 'Saving...' : 'Update'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
