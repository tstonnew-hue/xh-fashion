import React, { useEffect, useState } from 'react';
import { Check, Clock, Flame, Save, Sparkles, Timer } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { PopupAnimation } from '../../types';
import { formatTaka } from '../../utils/format';
import { ProductImage } from '../ProductImage';

export function AdminPopupTab({ adminToken }: { adminToken: string }) {
  const { products, settings, refreshCatalog, showToast } = useStore();

  const [popupEnabled, setPopupEnabled] = useState(settings.popupEnabled);
  const [popupTitle, setPopupTitle] = useState(
    settings.popupTitle || 'High-Demand Flash Offer',
  );
  const [popupOfferText, setPopupOfferText] = useState(
    settings.popupOfferText || 'Limited Time Deal · Free Delivery on ৳3,000+',
  );
  const [countdownMinutes, setCountdownMinutes] = useState(
    String(settings.popupCountdownMinutes ?? 45),
  );
  const [popupAnimation, setPopupAnimation] = useState<PopupAnimation>(
    settings.popupAnimation || 'slide-up',
  );
  const [intervalSeconds, setIntervalSeconds] = useState(
    String(settings.popupIntervalSeconds || 20),
  );
  const [durationSeconds, setDurationSeconds] = useState(
    String(settings.popupDurationSeconds || 10),
  );
  const [selectedIds, setSelectedIds] = useState<string[]>(
    settings.popupProductIds || [],
  );
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setPopupEnabled(settings.popupEnabled);
    setPopupTitle(settings.popupTitle || 'High-Demand Flash Offer');
    setPopupOfferText(
      settings.popupOfferText || 'Limited Time Deal · Free Delivery on ৳3,000+',
    );
    setCountdownMinutes(String(settings.popupCountdownMinutes ?? 45));
    setPopupAnimation(settings.popupAnimation || 'slide-up');
    setIntervalSeconds(String(settings.popupIntervalSeconds || 20));
    setDurationSeconds(String(settings.popupDurationSeconds || 10));
    setSelectedIds(settings.popupProductIds || []);
  }, [settings]);

  const toggleProduct = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id)
        ? prev.filter((item) => item !== id)
        : [...prev, id].slice(0, 20),
    );
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const interval = Math.max(5, Math.min(3600, Number(intervalSeconds) || 20));
    const duration = Math.max(3, Math.min(120, Number(durationSeconds) || 10));
    const countdown = Math.max(
      0,
      Math.min(1440, Math.round(Number(countdownMinutes) || 0)),
    );

    setSaving(true);
    try {
      const res = await fetch('/api/admin/settings', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({
          popupEnabled,
          popupTitle:
            popupTitle.trim().slice(0, 80) || 'High-Demand Flash Offer',
          popupOfferText: popupOfferText.trim().slice(0, 120),
          popupCountdownMinutes: countdown,
          popupAnimation,
          popupIntervalSeconds: interval,
          popupDurationSeconds: duration,
          popupProductIds: selectedIds,
        }),
      });
      if (!res.ok) {
        const data = (await res.json()) as { error?: string };
        throw new Error(data.error || 'Failed to save spotlight settings.');
      }
      showToast('Animated offer pop-up schedule saved', 'success');
      await refreshCatalog();
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Failed to save popup settings',
        'error',
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSave} className="space-y-6 max-w-4xl">
      <div className="bg-white border border-zinc-200 rounded-2xl p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-zinc-100">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-pink-50 text-pink-600 flex items-center justify-center shrink-0">
              <Flame className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-display text-lg font-bold text-zinc-900">
                Demanding Products Animated Pop-up &amp; Offer Timer
              </h3>
              <p className="text-xs text-zinc-500 mt-0.5">
                Showcase high-demand items with smooth animations, promotional
                offer copy, and a live countdown timer.
              </p>
            </div>
          </div>

          <label className="inline-flex items-center gap-2.5 px-4 py-2 rounded-xl border border-zinc-200 bg-zinc-50 cursor-pointer shrink-0">
            <input
              type="checkbox"
              checked={popupEnabled}
              onChange={(e) => setPopupEnabled(e.target.checked)}
              className="w-4 h-4 accent-pink-600 rounded"
            />
            <span className="text-sm font-semibold text-zinc-900">
              {popupEnabled ? 'Active' : 'Paused'}
            </span>
          </label>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-zinc-700 mb-1.5">
              Pop-up Headline Label
            </label>
            <input
              type="text"
              value={popupTitle}
              onChange={(e) => setPopupTitle(e.target.value)}
              placeholder="High-Demand Flash Offer"
              className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-zinc-700 mb-1.5">
              Promotional Offer Strip
            </label>
            <input
              type="text"
              value={popupOfferText}
              onChange={(e) => setPopupOfferText(e.target.value)}
              placeholder="Limited Time Deal · Free Delivery on ৳3,000+"
              className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 text-sm"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
          <div>
            <label className="block text-xs font-semibold text-zinc-700 mb-1.5">
              <span className="inline-flex items-center gap-1">
                <Timer className="w-3.5 h-3.5 text-pink-500" />
                Repeat (Seconds)
              </span>
            </label>
            <input
              type="number"
              min={5}
              max={3600}
              value={intervalSeconds}
              onChange={(e) => setIntervalSeconds(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 text-sm tabular-nums"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-zinc-700 mb-1.5">
              Visible (Seconds)
            </label>
            <input
              type="number"
              min={3}
              max={120}
              value={durationSeconds}
              onChange={(e) => setDurationSeconds(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 text-sm tabular-nums"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-zinc-700 mb-1.5">
              <span className="inline-flex items-center gap-1">
                <Clock className="w-3.5 h-3.5 text-pink-500" />
                Offer Timer (Min)
              </span>
            </label>
            <input
              type="number"
              min={0}
              max={1440}
              value={countdownMinutes}
              onChange={(e) => setCountdownMinutes(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 text-sm tabular-nums"
            />
            <p className="text-[11px] text-zinc-400 mt-1">0 to hide timer</p>
          </div>

          <div>
            <label className="block text-xs font-semibold text-zinc-700 mb-1.5">
              <span className="inline-flex items-center gap-1">
                <Sparkles className="w-3.5 h-3.5 text-pink-500" />
                Animation Style
              </span>
            </label>
            <select
              value={popupAnimation}
              onChange={(e) =>
                setPopupAnimation(e.target.value as PopupAnimation)
              }
              className="w-full px-3 py-2.5 rounded-xl border border-zinc-200 bg-white text-sm"
            >
              <option value="slide-up">Slide Up Spring</option>
              <option value="scale-pop">Scale Bounce</option>
              <option value="float-glow">Float &amp; Glow</option>
            </select>
          </div>
        </div>
      </div>

      {/* Product Selector */}
      <div className="bg-white border border-zinc-200 rounded-2xl p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h4 className="font-display text-base font-bold text-zinc-900">
            Select Demanding Products ({selectedIds.length} selected)
          </h4>
          {selectedIds.length > 0 && (
            <button
              type="button"
              onClick={() => setSelectedIds([])}
              className="text-xs font-semibold text-zinc-500 hover:text-rose-600 cursor-pointer"
            >
              Clear Selection
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {products.map((product) => {
            const selected = selectedIds.includes(product.id);
            return (
              <button
                key={product.id}
                type="button"
                onClick={() => toggleProduct(product.id)}
                className={`flex items-center gap-3 p-3 rounded-2xl border-2 text-left transition-all cursor-pointer ${
                  selected
                    ? 'border-pink-500 bg-pink-50/50'
                    : 'border-zinc-200 bg-white hover:border-zinc-300'
                }`}
              >
                <div className="w-12 h-14 rounded-xl overflow-hidden bg-zinc-100 border border-zinc-200 shrink-0">
                  <ProductImage
                    src={product.images[0]}
                    alt={product.name}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-zinc-900 truncate">
                    {product.name}
                  </p>
                  <p className="text-xs text-zinc-500 tabular-nums">
                    {product.category} · {formatTaka(product.price)}
                  </p>
                </div>
                <div
                  className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 ${
                    selected
                      ? 'bg-pink-500 text-white'
                      : 'border border-zinc-300 bg-white'
                  }`}
                >
                  {selected && <Check className="w-3.5 h-3.5" />}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex justify-end">
        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-2 px-6 py-3 rounded-xl text-sm font-semibold text-white bg-gradient-to-r from-pink-500 to-rose-500 hover:from-pink-600 hover:to-rose-600 disabled:opacity-50 cursor-pointer"
        >
          <Save className="w-4 h-4" />
          <span>{saving ? 'Saving...' : 'Save Animated Pop-up'}</span>
        </button>
      </div>
    </form>
  );
}
