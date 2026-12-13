import React, { useState } from 'react';
import { Edit3, Plus, Trash2, Upload, X } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { Category } from '../../types';
import { isSafeUrl, slugify } from '../../utils/format';
import { uploadAdminImage } from '../../utils/storageUpload';
import { ProductImage } from '../ProductImage';

export function AdminCategoriesTab({ adminToken }: { adminToken: string }) {
  const { categories, refreshCatalog, showToast } = useStore();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [sortOrder, setSortOrder] = useState('0');
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const resetForm = () => {
    setEditingId(null);
    setName('');
    setSlug('');
    setImageUrl('');
    setSortOrder(String(categories.length));
  };

  const handleEdit = (cat: Category) => {
    setEditingId(cat.id);
    setName(cat.name);
    setSlug(cat.slug);
    setImageUrl(cat.imageUrl || '');
    setSortOrder(String(cat.sortOrder));
  };

  const handleUploadImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const url = await uploadAdminImage(file, adminToken);
      setImageUrl(url);
      showToast('Category image uploaded', 'success');
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Upload failed',
        'error',
      );
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim();
    const cleanSlug = slugify(slug.trim() || cleanName);
    const cleanOrder = Math.max(0, Number(sortOrder) || 0);

    if (!cleanName || !cleanSlug) {
      showToast('Category name and valid slug are required.', 'error');
      return;
    }
    if (imageUrl.trim() && !isSafeUrl(imageUrl.trim())) {
      showToast('Enter a valid http(s) image URL.', 'error');
      return;
    }

    setSaving(true);
    try {
      const res = await fetch(
        editingId
          ? `/api/admin/categories/${editingId}`
          : '/api/admin/categories',
        {
          method: editingId ? 'PUT' : 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${adminToken}`,
          },
          body: JSON.stringify({
            name: cleanName.slice(0, 80),
            slug: cleanSlug.slice(0, 80),
            imageUrl: imageUrl.trim().slice(0, 1000),
            sortOrder: cleanOrder,
          }),
        },
      );
      if (!res.ok) {
        const data = (await res.json()) as { error?: string };
        throw new Error(data.error || 'Failed to save category.');
      }
      showToast(editingId ? 'Category updated' : 'Category created', 'success');
      resetForm();
      await refreshCatalog();
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Failed to save category',
        'error',
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      const res = await fetch(`/api/admin/categories/${id}`, {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${adminToken}`,
        },
      });
      if (!res.ok) {
        const data = (await res.json()) as { error?: string };
        throw new Error(data.error || 'Failed to delete category.');
      }
      setConfirmDeleteId(null);
      if (editingId === id) resetForm();
      showToast('Category deleted', 'info');
      await refreshCatalog();
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Failed to delete category',
        'error',
      );
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <form
        onSubmit={handleSubmit}
        className="lg:col-span-5 bg-white border border-zinc-200 rounded-2xl p-6 space-y-4"
      >
        <div className="flex items-center justify-between">
          <h3 className="font-display text-lg font-bold text-zinc-900">
            {editingId ? 'Edit Category' : 'Add Category'}
          </h3>
          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="text-xs font-semibold text-zinc-500 hover:text-zinc-900 inline-flex items-center gap-1"
            >
              <X className="w-3.5 h-3.5" />
              Cancel
            </button>
          )}
        </div>

        <div>
          <label className="block text-xs font-semibold text-zinc-700 mb-1.5">
            Category Name *
          </label>
          <input
            type="text"
            required
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              if (!editingId) setSlug(slugify(e.target.value));
            }}
            placeholder="e.g. Women's Kurti"
            className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 text-sm"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-zinc-700 mb-1.5">
              URL Slug *
            </label>
            <input
              type="text"
              required
              value={slug}
              onChange={(e) => setSlug(slugify(e.target.value))}
              placeholder="womens-kurti"
              className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 text-sm font-mono"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-zinc-700 mb-1.5">
              Sort Order
            </label>
            <input
              type="number"
              min={0}
              value={sortOrder}
              onChange={(e) => setSortOrder(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 text-sm tabular-nums"
            />
          </div>
        </div>

        <div className="space-y-2">
          <label className="block text-xs font-semibold text-zinc-700">
            Category Image (Optional)
          </label>
          <input
            type="url"
            value={imageUrl}
            onChange={(e) => setImageUrl(e.target.value)}
            placeholder="Paste image URL or upload below"
            className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 text-sm"
          />
          <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-dashed border-pink-300 text-xs font-semibold text-pink-600 hover:bg-pink-50 cursor-pointer">
            <Upload className="w-3.5 h-3.5" />
            <span>{uploading ? 'Uploading...' : 'Choose File'}</span>
            <input
              type="file"
              accept="image/*"
              onChange={handleUploadImage}
              className="hidden"
            />
          </label>
        </div>

        <button
          type="submit"
          disabled={saving || uploading}
          className="w-full py-3 rounded-xl text-sm font-semibold text-white bg-gradient-to-r from-pink-500 to-rose-500 hover:from-pink-600 hover:to-rose-600 disabled:opacity-50 inline-flex items-center justify-center gap-2 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>
            {saving
              ? 'Saving...'
              : editingId
                ? 'Update Category'
                : 'Add Category'}
          </span>
        </button>
      </form>

      <div className="lg:col-span-7 bg-white border border-zinc-200 rounded-2xl overflow-hidden">
        {categories.length === 0 ? (
          <div className="p-10 text-center text-sm text-zinc-500">
            No categories yet.
          </div>
        ) : (
          <div className="divide-y divide-zinc-100">
            {categories.map((cat) => (
              <div
                key={cat.id}
                className="p-4 flex items-center justify-between gap-4 hover:bg-zinc-50"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-12 h-12 rounded-xl overflow-hidden bg-zinc-100 border border-zinc-200 shrink-0">
                    <ProductImage
                      src={cat.imageUrl}
                      alt={cat.name}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="min-w-0">
                    <p className="font-semibold text-sm text-zinc-900 truncate">
                      {cat.name}
                    </p>
                    <p className="text-xs text-zinc-500 font-mono">
                      /{cat.slug} · Order {cat.sortOrder}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleEdit(cat)}
                    className="p-2 rounded-lg text-zinc-600 hover:text-pink-600 hover:bg-pink-50 cursor-pointer"
                    aria-label={`Edit ${cat.name}`}
                  >
                    <Edit3 className="w-4 h-4" />
                  </button>
                  {confirmDeleteId === cat.id ? (
                    <button
                      type="button"
                      onClick={() => handleDelete(cat.id)}
                      className="px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-rose-600 text-white cursor-pointer"
                    >
                      Confirm
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(cat.id)}
                      className="p-2 rounded-lg text-zinc-500 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                      aria-label={`Delete ${cat.name}`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
