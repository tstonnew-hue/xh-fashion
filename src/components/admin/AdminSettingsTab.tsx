import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Link as LinkIcon,
  Save,
  Upload,
  X,
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { isSafeUrl } from '../../utils/format';
import { uploadAdminImage } from '../../utils/storageUpload';
import { ProductImage } from '../ProductImage';

export function AdminSettingsTab({ adminToken }: { adminToken: string }) {
  const { settings, refreshCatalog, showToast } = useStore();

  const [deliveryCharge, setDeliveryCharge] = useState(
    String(settings.deliveryCharge),
  );
  const [freeShippingThreshold, setFreeShippingThreshold] = useState(
    String(settings.freeShippingThreshold),
  );
  const [dbblAccountNumber, setDbblAccountNumber] = useState(
    settings.dbblAccountNumber || '1477348995633',
  );
  const [dbblAccountName, setDbblAccountName] = useState(
    settings.dbblAccountName || '',
  );
  const [heroTitle, setHeroTitle] = useState(settings.heroTitle || '');
  const [heroSubtitle, setHeroSubtitle] = useState(settings.heroSubtitle || '');
  const [announcementText, setAnnouncementText] = useState(
    settings.announcementText || '',
  );
  const [contactPhone, setContactPhone] = useState(settings.contactPhone || '');
  const [contactEmail, setContactEmail] = useState(settings.contactEmail || '');
  const [contactAddress, setContactAddress] = useState(
    settings.contactAddress || '',
  );
  const [bannerImages, setBannerImages] = useState<string[]>(
    settings.bannerImages || [],
  );

  const [bannerUrlInput, setBannerUrlInput] = useState('');
  const [uploadingPct, setUploadingPct] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setDeliveryCharge(String(settings.deliveryCharge));
    setFreeShippingThreshold(String(settings.freeShippingThreshold));
    setDbblAccountNumber(settings.dbblAccountNumber || '1477348995633');
    setDbblAccountName(settings.dbblAccountName || '');
    setHeroTitle(settings.heroTitle || '');
    setHeroSubtitle(settings.heroSubtitle || '');
    setAnnouncementText(settings.announcementText || '');
    setContactPhone(settings.contactPhone || '');
    setContactEmail(settings.contactEmail || '');
    setContactAddress(settings.contactAddress || '');
    setBannerImages(settings.bannerImages || []);
  }, [settings]);

  const handleBannerUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    const remaining = 6 - bannerImages.length;
    if (remaining <= 0) {
      showToast('Maximum 6 banner images allowed.', 'error');
      return;
    }
    try {
      for (const file of Array.from(files).slice(0, remaining)) {
        setUploadingPct(10);
        const url = await uploadAdminImage(file, adminToken, (pct) =>
          setUploadingPct(pct),
        );
        setBannerImages((prev) => [...prev, url].slice(0, 6));
      }
      showToast('Banner uploaded', 'success');
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Banner upload failed',
        'error',
      );
    } finally {
      setUploadingPct(null);
      e.target.value = '';
    }
  };

  const addBannerUrl = () => {
    const trimmed = bannerUrlInput.trim();
    if (!trimmed) return;
    if (!isSafeUrl(trimmed)) {
      showToast('Enter a valid http(s) image URL.', 'error');
      return;
    }
    if (bannerImages.length >= 6) {
      showToast('Maximum 6 banner images allowed.', 'error');
      return;
    }
    setBannerImages((prev) => [...prev, trimmed]);
    setBannerUrlInput('');
  };

  const moveBanner = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= bannerImages.length) return;
    const next = [...bannerImages];
    const [moved] = next.splice(idx, 1);
    next.splice(target, 0, moved);
    setBannerImages(next);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const deliveryNum = Math.max(0, Number(deliveryCharge) || 0);
    const freeNum = Math.max(0, Number(freeShippingThreshold) || 0);

    setSaving(true);
    try {
      const res = await fetch('/api/admin/settings', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({
          deliveryCharge: deliveryNum,
          freeShippingThreshold: freeNum,
          dbblAccountNumber: dbblAccountNumber.trim().slice(0, 80),
          dbblAccountName: dbblAccountName.trim().slice(0, 120),
          bannerImages: bannerImages.slice(0, 6),
          heroTitle: heroTitle.trim().slice(0, 160),
          heroSubtitle: heroSubtitle.trim().slice(0, 320),
          announcementText: announcementText.trim().slice(0, 200),
          contactPhone: contactPhone.trim().slice(0, 40),
          contactEmail: contactEmail.trim().slice(0, 160),
          contactAddress: contactAddress.trim().slice(0, 240),
        }),
      });
      if (!res.ok) {
        const data = (await res.json()) as { error?: string };
        throw new Error(data.error || 'Failed to save settings.');
      }
      showToast('Store settings saved', 'success');
      await refreshCatalog();
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Failed to save settings',
        'error',
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSave} className="space-y-6 max-w-4xl">
      <div className="bg-white border border-zinc-200 rounded-2xl p-6 space-y-4">
        <h3 className="font-display text-lg font-bold text-zinc-900">
          Delivery & Payment Configuration
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-zinc-700 mb-1.5">
              Delivery Charge (৳)
            </label>
            <input
              type="number"
              min={0}
              required
              value={deliveryCharge}
              onChange={(e) => setDeliveryCharge(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 text-sm tabular-nums"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-zinc-700 mb-1.5">
              Free Delivery Over (৳, 0 to disable)
            </label>
            <input
              type="number"
              min={0}
              value={freeShippingThreshold}
              onChange={(e) => setFreeShippingThreshold(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 text-sm tabular-nums"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-zinc-700 mb-1.5">
              Dutch-Bangla Bank (DBBL) Account Number
            </label>
            <input
              type="text"
              value={dbblAccountNumber}
              onChange={(e) => setDbblAccountNumber(e.target.value)}
              placeholder="1477348995633"
              className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 text-sm font-mono"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-zinc-700 mb-1.5">
              DBBL Account Holder Name
            </label>
            <input
              type="text"
              value={dbblAccountName}
              onChange={(e) => setDbblAccountName(e.target.value)}
              placeholder="e.g. XH Fashion"
              className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 text-sm"
            />
          </div>
        </div>
      </div>

      <div className="bg-white border border-zinc-200 rounded-2xl p-6 space-y-4">
        <h3 className="font-display text-lg font-bold text-zinc-900">
          Storefront Copy & Banner Images
        </h3>

        <div className="grid grid-cols-1 gap-4">
          <div>
            <label className="block text-xs font-semibold text-zinc-700 mb-1.5">
              Top Announcement Bar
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
              Hero Headline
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
              rows={2}
              value={heroSubtitle}
              onChange={(e) => setHeroSubtitle(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 text-sm"
            />
          </div>
        </div>

        <div className="space-y-3 p-4 rounded-2xl border border-zinc-200 bg-zinc-50">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-zinc-800">
              Hero Banner Images ({bannerImages.length}/6)
            </span>
            {uploadingPct !== null && (
              <span className="text-xs font-semibold text-pink-600 tabular-nums">
                Uploading {uploadingPct}%...
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-dashed border-pink-300 bg-white text-xs font-semibold text-pink-600 hover:bg-pink-50 cursor-pointer">
              <Upload className="w-4 h-4" />
              <span>Choose Banner File</span>
              <input
                type="file"
                accept="image/*"
                multiple
                onChange={handleBannerUpload}
                className="hidden"
              />
            </label>
            <div className="flex gap-2">
              <div className="relative flex-1">
                <LinkIcon className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="url"
                  value={bannerUrlInput}
                  onChange={(e) => setBannerUrlInput(e.target.value)}
                  placeholder="Paste banner image URL"
                  className="w-full pl-8 pr-3 py-2 rounded-xl border border-zinc-200 bg-white text-xs"
                />
              </div>
              <button
                type="button"
                onClick={addBannerUrl}
                className="px-3 py-2 rounded-xl bg-zinc-900 text-white text-xs font-semibold cursor-pointer"
              >
                Add
              </button>
            </div>
          </div>

          {bannerImages.length > 0 && (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 pt-2">
              {bannerImages.map((url, idx) => (
                <div
                  key={`${url}-${idx}`}
                  className="relative aspect-[16/10] rounded-xl overflow-hidden border border-zinc-200 bg-white"
                >
                  <ProductImage
                    src={url}
                    alt={`Banner ${idx + 1}`}
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-x-1 bottom-1 flex items-center justify-between bg-zinc-900/75 rounded-lg p-1">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => moveBanner(idx, -1)}
                      className="text-white disabled:opacity-30 p-0.5 cursor-pointer"
                    >
                      <ArrowLeft className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setBannerImages((prev) =>
                          prev.filter((_, i) => i !== idx),
                        )
                      }
                      className="text-rose-300 p-0.5 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === bannerImages.length - 1}
                      onClick={() => moveBanner(idx, 1)}
                      className="text-white disabled:opacity-30 p-0.5 cursor-pointer"
                    >
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="bg-white border border-zinc-200 rounded-2xl p-6 space-y-4">
        <h3 className="font-display text-lg font-bold text-zinc-900">
          Store Contact Information
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-semibold text-zinc-700 mb-1.5">
              Support Phone
            </label>
            <input
              type="text"
              value={contactPhone}
              onChange={(e) => setContactPhone(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-zinc-700 mb-1.5">
              Support Email
            </label>
            <input
              type="email"
              value={contactEmail}
              onChange={(e) => setContactEmail(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-zinc-700 mb-1.5">
              Address
            </label>
            <input
              type="text"
              value={contactAddress}
              onChange={(e) => setContactAddress(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 text-sm"
            />
          </div>
        </div>
      </div>

      <div className="flex justify-end">
        <button
          type="submit"
          disabled={saving || uploadingPct !== null}
          className="inline-flex items-center gap-2 px-6 py-3 rounded-xl text-sm font-semibold text-white bg-gradient-to-r from-pink-500 to-rose-500 hover:from-pink-600 hover:to-rose-600 disabled:opacity-50 cursor-pointer"
        >
          <Save className="w-4 h-4" />
          <span>{saving ? 'Saving Settings...' : 'Save Website Settings'}</span>
        </button>
      </div>
    </form>
  );
}
