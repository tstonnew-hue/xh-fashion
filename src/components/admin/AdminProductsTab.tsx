import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Edit3,
  Link as LinkIcon,
  Plus,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { Product } from '../../types';
import {
  computeDiscountPercent,
  formatTaka,
  isSafeUrl,
  parseColorOption,
} from '../../utils/format';
import { uploadAdminImage } from '../../utils/storageUpload';
import { ProductImage } from '../ProductImage';

const PRESET_SIZES = ['XS', 'S', 'M', 'L', 'XL', 'XXL', 'Free Size'];

interface ProductFormState {
  name: string;
  category: string;
  price: string;
  oldPrice: string;
  discount: string;
  description: string;
  sizes: string[];
  colors: string[];
  images: string[];
  stock: string;
  featured: boolean;
  newArrival: boolean;
  onSale: boolean;
}

const EMPTY_FORM: ProductFormState = {
  name: '',
  category: '',
  price: '',
  oldPrice: '',
  discount: '',
  description: '',
  sizes: ['S', 'M', 'L', 'XL'],
  colors: ['Rose Pink|#EC4899', 'Charcoal|#18181B'],
  images: [],
  stock: '20',
  featured: false,
  newArrival: true,
  onSale: false,
};

export function AdminProductsTab({ adminToken }: { adminToken: string }) {
  const { products, categories, refreshCatalog, showToast } = useStore();
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<ProductFormState>(EMPTY_FORM);

  const [customSize, setCustomSize] = useState('');
  const [colorName, setColorName] = useState('');
  const [colorHex, setColorHex] = useState('#EC4899');
  const [imageUrlInput, setImageUrlInput] = useState('');
  const [uploadingPct, setUploadingPct] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return products;
    return products.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q),
    );
  }, [products, search]);

  const openAddModal = () => {
    setEditingId(null);
    setForm({
      ...EMPTY_FORM,
      category: categories[0]?.name || '',
    });
    setModalOpen(true);
  };

  const openEditModal = (product: Product) => {
    setEditingId(product.id);
    setForm({
      name: product.name,
      category: product.category,
      price: String(product.price),
      oldPrice:
        product.oldPrice !== null && product.oldPrice !== undefined
          ? String(product.oldPrice)
          : '',
      discount: product.discount ? String(product.discount) : '',
      description: product.description,
      sizes: [...product.sizes],
      colors: [...product.colors],
      images: [...product.images],
      stock: String(product.stock),
      featured: product.featured,
      newArrival: product.newArrival,
      onSale: product.onSale,
    });
    setModalOpen(true);
  };

  const toggleSize = (size: string) => {
    setForm((prev) => ({
      ...prev,
      sizes: prev.sizes.includes(size)
        ? prev.sizes.filter((s) => s !== size)
        : [...prev.sizes, size].slice(0, 15),
    }));
  };

  const addCustomSize = () => {
    const clean = customSize.trim();
    if (!clean || form.sizes.includes(clean)) return;
    if (form.sizes.length >= 15) {
      showToast('Maximum 15 sizes allowed.', 'error');
      return;
    }
    setForm((prev) => ({ ...prev, sizes: [...prev.sizes, clean] }));
    setCustomSize('');
  };

  const addColor = () => {
    const cleanName = colorName.trim();
    if (!cleanName) return;
    if (form.colors.length >= 15) {
      showToast('Maximum 15 colors allowed.', 'error');
      return;
    }
    const entry = `${cleanName}|${colorHex}`;
    setForm((prev) => ({ ...prev, colors: [...prev.colors, entry] }));
    setColorName('');
  };

  const removeColor = (idx: number) => {
    setForm((prev) => ({
      ...prev,
      colors: prev.colors.filter((_, i) => i !== idx),
    }));
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    const remainingSlots = 10 - form.images.length;
    if (remainingSlots <= 0) {
      showToast('Maximum 10 images per product.', 'error');
      return;
    }
    const selected = Array.from(files).slice(0, remainingSlots);
    try {
      for (const file of selected) {
        setUploadingPct(10);
        const url = await uploadAdminImage(file, adminToken, (pct) =>
          setUploadingPct(pct),
        );
        setForm((prev) => ({
          ...prev,
          images: [...prev.images, url].slice(0, 10),
        }));
      }
      showToast('Image uploaded', 'success');
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Upload failed',
        'error',
      );
    } finally {
      setUploadingPct(null);
      e.target.value = '';
    }
  };

  const handleAddImageUrl = () => {
    const trimmed = imageUrlInput.trim();
    if (!trimmed) return;
    if (!isSafeUrl(trimmed)) {
      showToast('Please enter a valid http(s) image URL.', 'error');
      return;
    }
    if (form.images.length >= 10) {
      showToast('Maximum 10 images per product.', 'error');
      return;
    }
    setForm((prev) => ({ ...prev, images: [...prev.images, trimmed] }));
    setImageUrlInput('');
  };

  const moveImage = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= form.images.length) return;
    const next = [...form.images];
    const [moved] = next.splice(idx, 1);
    next.splice(target, 0, moved);
    setForm((prev) => ({ ...prev, images: next }));
  };

  const removeImage = (idx: number) => {
    setForm((prev) => ({
      ...prev,
      images: prev.images.filter((_, i) => i !== idx),
    }));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const priceNum = Number(form.price);
    const oldPriceNum = form.oldPrice.trim() ? Number(form.oldPrice) : null;
    const stockNum = Number(form.stock);

    if (!form.name.trim() || !form.category.trim()) {
      showToast('Product name and category are required.', 'error');
      return;
    }
    if (Number.isNaN(priceNum) || priceNum < 0) {
      showToast('Enter a valid price.', 'error');
      return;
    }
    if (oldPriceNum !== null && (Number.isNaN(oldPriceNum) || oldPriceNum < 0)) {
      showToast('Enter a valid old price.', 'error');
      return;
    }
    if (Number.isNaN(stockNum) || stockNum < 0) {
      showToast('Enter a valid stock quantity.', 'error');
      return;
    }

    const explicitDisc = form.discount.trim() ? Number(form.discount) : 0;
    const computedDiscount = computeDiscountPercent(
      priceNum,
      oldPriceNum,
      explicitDisc,
    );

    setSaving(true);
    try {
      const payload = {
        name: form.name.trim().slice(0, 160),
        category: form.category.trim().slice(0, 80),
        price: priceNum,
        oldPrice: oldPriceNum,
        discount: computedDiscount,
        description: form.description.trim().slice(0, 4000),
        sizes: form.sizes.slice(0, 15),
        colors: form.colors.slice(0, 15),
        images: form.images.slice(0, 10),
        stock: Math.round(stockNum),
        featured: form.featured,
        newArrival: form.newArrival,
        onSale: form.onSale,
      };

      const url = editingId
        ? `/api/admin/products/${editingId}`
        : '/api/admin/products';
      const method = editingId ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify(payload),
      });

      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        throw new Error(data.error || 'Failed to save product.');
      }

      showToast(editingId ? 'Product updated' : 'Product added to store', 'success');
      setModalOpen(false);
      await refreshCatalog();
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Failed to save product',
        'error',
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      const res = await fetch(`/api/admin/products/${id}`, {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${adminToken}`,
        },
      });
      if (!res.ok) {
        const data = (await res.json()) as { error?: string };
        throw new Error(data.error || 'Failed to delete product.');
      }
      showToast('Product deleted', 'info');
      setConfirmDeleteId(null);
      await refreshCatalog();
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Failed to delete product',
        'error',
      );
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search products..."
            className="w-full pl-10 pr-4 py-2.5 min-h-[42px] rounded-xl border border-zinc-200 bg-white text-sm"
          />
        </div>
        <button
          type="button"
          onClick={openAddModal}
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 min-h-[42px] rounded-xl text-sm font-semibold text-white bg-gradient-to-r from-pink-500 to-rose-500 hover:from-pink-600 hover:to-rose-600 transition-all cursor-pointer shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>Add Product</span>
        </button>
      </div>

      {/* Products List */}
      {filtered.length === 0 ? (
        <div className="bg-white border border-zinc-200 rounded-2xl p-10 text-center">
          <p className="text-sm text-zinc-600 mb-4">
            No products found. Add your first product to publish it to the store.
          </p>
          <button
            type="button"
            onClick={openAddModal}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold text-white bg-pink-600 hover:bg-pink-700 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Add Product
          </button>
        </div>
      ) : (
        <div className="bg-white border border-zinc-200 rounded-2xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-zinc-200 bg-zinc-50 text-xs font-semibold text-zinc-500">
                  <th className="py-3 px-4">Product</th>
                  <th className="py-3 px-4">Category</th>
                  <th className="py-3 px-4">Price</th>
                  <th className="py-3 px-4">Stock</th>
                  <th className="py-3 px-4">Flags</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100 text-sm">
                {filtered.map((product) => (
                  <tr key={product.id} className="hover:bg-zinc-50/70">
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-3">
                        <div className="w-11 h-14 rounded-lg overflow-hidden bg-zinc-100 border border-zinc-200 shrink-0">
                          <ProductImage
                            src={product.images[0]}
                            alt={product.name}
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <div className="min-w-0">
                          <p className="font-semibold text-zinc-900 truncate max-w-[200px]">
                            {product.name}
                          </p>
                          <p className="text-xs text-zinc-500">
                            {product.images.length} photo
                            {product.images.length === 1 ? '' : 's'}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-zinc-600">
                      {product.category}
                    </td>
                    <td className="py-3 px-4 tabular-nums">
                      <span className="font-semibold text-zinc-900">
                        {formatTaka(product.price)}
                      </span>
                      {product.oldPrice && product.oldPrice > product.price ? (
                        <span className="ml-2 text-xs text-zinc-400 line-through">
                          {formatTaka(product.oldPrice)}
                        </span>
                      ) : null}
                    </td>
                    <td className="py-3 px-4 tabular-nums">
                      <span
                        className={`font-medium ${
                          product.stock > 0
                            ? 'text-zinc-900'
                            : 'text-rose-600'
                        }`}
                      >
                        {product.stock}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-xs text-zinc-600">
                      {[
                        product.featured && 'Featured',
                        product.newArrival && 'New',
                        product.onSale && 'Sale',
                      ]
                        .filter(Boolean)
                        .join(' · ') || 'Standard'}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEditModal(product)}
                          className="p-2 rounded-lg text-zinc-600 hover:text-pink-600 hover:bg-pink-50 transition-colors cursor-pointer"
                          aria-label={`Edit ${product.name}`}
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        {confirmDeleteId === product.id ? (
                          <button
                            type="button"
                            onClick={() => handleDelete(product.id)}
                            className="px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-rose-600 text-white hover:bg-rose-700 cursor-pointer"
                          >
                            Confirm
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(product.id)}
                            className="p-2 rounded-lg text-zinc-500 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                            aria-label={`Delete ${product.name}`}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Add / Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-zinc-950/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-3xl w-full max-h-[90vh] overflow-y-auto shadow-2xl border border-zinc-200">
            <div className="sticky top-0 z-10 bg-white border-b border-zinc-200 px-6 py-4 flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-zinc-900">
                {editingId ? 'Edit Product' : 'Add New Product'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="w-9 h-9 rounded-xl flex items-center justify-center text-zinc-500 hover:bg-zinc-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="p-6 space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-zinc-700 mb-1.5">
                    Product Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    placeholder="e.g. Rose Cotton Kurti"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-zinc-700 mb-1.5">
                    Category *
                  </label>
                  <input
                    type="text"
                    required
                    list="xh-category-list"
                    value={form.category}
                    onChange={(e) =>
                      setForm({ ...form, category: e.target.value })
                    }
                    placeholder="Select or type category"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 text-sm"
                  />
                  <datalist id="xh-category-list">
                    {categories.map((c) => (
                      <option key={c.id} value={c.name} />
                    ))}
                  </datalist>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-zinc-700 mb-1.5">
                    Price (৳) *
                  </label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={form.price}
                    onChange={(e) => setForm({ ...form, price: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 text-sm tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-zinc-700 mb-1.5">
                    Old Price (৳)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={form.oldPrice}
                    onChange={(e) =>
                      setForm({ ...form, oldPrice: e.target.value })
                    }
                    placeholder="Optional"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 text-sm tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-zinc-700 mb-1.5">
                    Discount %
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={99}
                    value={form.discount}
                    onChange={(e) =>
                      setForm({ ...form, discount: e.target.value })
                    }
                    placeholder="Auto"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 text-sm tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-zinc-700 mb-1.5">
                    Stock Qty *
                  </label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={form.stock}
                    onChange={(e) => setForm({ ...form, stock: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 text-sm tabular-nums"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-zinc-700 mb-1.5">
                  Description
                </label>
                <textarea
                  rows={3}
                  value={form.description}
                  onChange={(e) =>
                    setForm({ ...form, description: e.target.value })
                  }
                  placeholder="Fabric details, fit, and styling notes..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 text-sm"
                />
              </div>

              {/* Sizes */}
              <div className="space-y-2">
                <label className="block text-xs font-semibold text-zinc-700">
                  Sizes
                </label>
                <div className="flex flex-wrap gap-2">
                  {PRESET_SIZES.map((s) => {
                    const active = form.sizes.includes(s);
                    return (
                      <button
                        key={s}
                        type="button"
                        onClick={() => toggleSize(s)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
                          active
                            ? 'bg-zinc-900 text-white border-zinc-900'
                            : 'bg-white text-zinc-700 border-zinc-200'
                        }`}
                      >
                        {s}
                      </button>
                    );
                  })}
                  {form.sizes
                    .filter((s) => !PRESET_SIZES.includes(s))
                    .map((custom) => (
                      <button
                        key={custom}
                        type="button"
                        onClick={() => toggleSize(custom)}
                        className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-pink-600 text-white cursor-pointer"
                      >
                        {custom} ×
                      </button>
                    ))}
                </div>
                <div className="flex gap-2 pt-1">
                  <input
                    type="text"
                    value={customSize}
                    onChange={(e) => setCustomSize(e.target.value)}
                    placeholder="Add custom size (e.g. 38, 40)"
                    className="px-3 py-1.5 rounded-lg border border-zinc-200 text-xs flex-1 max-w-xs"
                  />
                  <button
                    type="button"
                    onClick={addCustomSize}
                    className="px-3 py-1.5 rounded-lg bg-zinc-100 text-xs font-semibold text-zinc-800 hover:bg-zinc-200 cursor-pointer"
                  >
                    Add Size
                  </button>
                </div>
              </div>

              {/* Colors */}
              <div className="space-y-2">
                <label className="block text-xs font-semibold text-zinc-700">
                  Colors
                </label>
                <div className="flex flex-wrap gap-2">
                  {form.colors.map((raw, idx) => {
                    const c = parseColorOption(raw);
                    return (
                      <span
                        key={idx}
                        className="inline-flex items-center gap-2 px-2.5 py-1.5 rounded-lg border border-zinc-200 text-xs bg-zinc-50"
                      >
                        <span
                          className="w-3.5 h-3.5 rounded-full border border-zinc-300"
                          style={{ backgroundColor: c.hex }}
                        />
                        <span>{c.label}</span>
                        <button
                          type="button"
                          onClick={() => removeColor(idx)}
                          className="text-zinc-400 hover:text-rose-600"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </span>
                    );
                  })}
                </div>
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <input
                    type="color"
                    value={colorHex}
                    onChange={(e) => setColorHex(e.target.value)}
                    className="w-9 h-9 rounded-lg border border-zinc-200 cursor-pointer"
                  />
                  <input
                    type="text"
                    value={colorName}
                    onChange={(e) => setColorName(e.target.value)}
                    placeholder="Color name (e.g. Blush Pink)"
                    className="px-3 py-1.5 rounded-lg border border-zinc-200 text-xs flex-1 max-w-xs"
                  />
                  <button
                    type="button"
                    onClick={addColor}
                    className="px-3 py-1.5 rounded-lg bg-zinc-100 text-xs font-semibold text-zinc-800 hover:bg-zinc-200 cursor-pointer"
                  >
                    Add Color
                  </button>
                </div>
              </div>

              {/* Product Images */}
              <div className="space-y-3 p-4 rounded-2xl border border-zinc-200 bg-zinc-50">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold text-zinc-800">
                    Product Images ({form.images.length}/10)
                  </label>
                  {uploadingPct !== null && (
                    <span className="text-xs font-semibold text-pink-600 tabular-nums">
                      Uploading {uploadingPct}%...
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-dashed border-pink-300 bg-white text-xs font-semibold text-pink-600 hover:bg-pink-50 transition-colors cursor-pointer">
                    <Upload className="w-4 h-4" />
                    <span>Choose File (Upload Photo)</span>
                    <input
                      type="file"
                      accept="image/*"
                      multiple
                      onChange={handleFileUpload}
                      className="hidden"
                    />
                  </label>

                  <div className="flex gap-2">
                    <div className="relative flex-1">
                      <LinkIcon className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="url"
                        value={imageUrlInput}
                        onChange={(e) => setImageUrlInput(e.target.value)}
                        placeholder="Paste image URL (https://...)"
                        className="w-full pl-8 pr-3 py-2 rounded-xl border border-zinc-200 bg-white text-xs"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={handleAddImageUrl}
                      className="px-3 py-2 rounded-xl bg-zinc-900 text-white text-xs font-semibold hover:bg-zinc-800 shrink-0 cursor-pointer"
                    >
                      Add URL
                    </button>
                  </div>
                </div>

                {form.images.length > 0 && (
                  <div className="grid grid-cols-3 sm:grid-cols-5 gap-3 pt-2">
                    {form.images.map((url, idx) => (
                      <div
                        key={`${url}-${idx}`}
                        className="relative group rounded-xl overflow-hidden border border-zinc-200 bg-white aspect-[3/4]"
                      >
                        <ProductImage
                          src={url}
                          alt={`Product ${idx + 1}`}
                          className="w-full h-full object-cover"
                        />
                        <div className="absolute inset-x-1 bottom-1 flex items-center justify-between gap-1 bg-zinc-900/75 rounded-lg p-1">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => moveImage(idx, -1)}
                            className="text-white disabled:opacity-30 p-0.5 cursor-pointer"
                            title="Move left"
                          >
                            <ArrowLeft className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => removeImage(idx)}
                            className="text-rose-300 hover:text-rose-200 p-0.5 cursor-pointer"
                            title="Remove"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === form.images.length - 1}
                            onClick={() => moveImage(idx, 1)}
                            className="text-white disabled:opacity-30 p-0.5 cursor-pointer"
                            title="Move right"
                          >
                            <ArrowRight className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Flags */}
              <div className="flex flex-wrap gap-5 pt-1">
                {[
                  { key: 'featured', label: 'Featured Product' },
                  { key: 'newArrival', label: 'New Arrival' },
                  { key: 'onSale', label: 'On Sale' },
                ].map((flag) => (
                  <label
                    key={flag.key}
                    className="inline-flex items-center gap-2 text-sm text-zinc-800 cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={
                        form[flag.key as 'featured' | 'newArrival' | 'onSale']
                      }
                      onChange={(e) =>
                        setForm({
                          ...form,
                          [flag.key]: e.target.checked,
                        })
                      }
                      className="w-4 h-4 accent-pink-600 rounded"
                    />
                    <span>{flag.label}</span>
                  </label>
                ))}
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-zinc-200">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-5 py-2.5 rounded-xl border border-zinc-200 text-sm font-semibold text-zinc-700 hover:bg-zinc-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving || uploadingPct !== null}
                  className="px-6 py-2.5 rounded-xl text-sm font-semibold text-white bg-gradient-to-r from-pink-500 to-rose-500 hover:from-pink-600 hover:to-rose-600 disabled:opacity-50 cursor-pointer"
                >
                  {saving
                    ? 'Saving...'
                    : editingId
                      ? 'Save Changes'
                      : 'Create Product'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
