import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { Clock, Flame, ShoppingBag, Tag, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import {
  computeDiscountPercent,
  formatTaka,
  parseColorOption,
} from '../utils/format';
import { ProductImage } from './ProductImage';

function formatCountdown(totalSeconds: number): string {
  const safe = Math.max(0, totalSeconds);
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return hrs > 0 ? `${pad(hrs)}:${pad(mins)}:${pad(secs)}` : `${pad(mins)}:${pad(secs)}`;
}

export function SpotlightPopup() {
  const { products, settings, addToCart, lang } = useStore();
  const location = useLocation();

  const [visible, setVisible] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const [paused, setPaused] = useState(false);

  const totalOfferSeconds = Math.max(
    0,
    (settings.popupCountdownMinutes ?? 45) * 60,
  );
  const [remainingOfferSeconds, setRemainingOfferSeconds] =
    useState<number>(totalOfferSeconds);

  useEffect(() => {
    setRemainingOfferSeconds(totalOfferSeconds);
  }, [totalOfferSeconds]);

  useEffect(() => {
    if (totalOfferSeconds <= 0) return;
    const tick = window.setInterval(() => {
      setRemainingOfferSeconds((prev) =>
        prev <= 1 ? totalOfferSeconds : prev - 1,
      );
    }, 1000);
    return () => window.clearInterval(tick);
  }, [totalOfferSeconds]);

  const spotlightProducts = useMemo(() => {
    if (!settings.popupEnabled || !Array.isArray(settings.popupProductIds)) {
      return [];
    }
    const map = new Map(products.map((p) => [p.id, p]));
    return settings.popupProductIds
      .map((id) => map.get(id))
      .filter((p): p is NonNullable<typeof p> => Boolean(p));
  }, [products, settings.popupEnabled, settings.popupProductIds]);

  const hiddenRoute =
    location.pathname.startsWith('/admin') ||
    location.pathname.startsWith('/checkout');

  const intervalMs = Math.max(5, settings.popupIntervalSeconds || 20) * 1000;
  const durationSec = Math.max(3, settings.popupDurationSeconds || 10);
  const durationMs = durationSec * 1000;

  const indexRef = useRef(0);

  useEffect(() => {
    if (hiddenRoute || !settings.popupEnabled || spotlightProducts.length === 0) {
      setVisible(false);
      return;
    }

    const triggerPopup = () => {
      const nextIdx = indexRef.current % spotlightProducts.length;
      setActiveIndex(nextIdx);
      indexRef.current = (nextIdx + 1) % spotlightProducts.length;
      setVisible(true);
    };

    const initialDelay = Math.min(4500, intervalMs);
    const initialTimer = window.setTimeout(triggerPopup, initialDelay);
    const intervalTimer = window.setInterval(triggerPopup, intervalMs);

    return () => {
      window.clearTimeout(initialTimer);
      window.clearInterval(intervalTimer);
    };
  }, [hiddenRoute, settings.popupEnabled, spotlightProducts.length, intervalMs]);

  useEffect(() => {
    if (!visible || paused) return;
    const hideTimer = window.setTimeout(() => {
      setVisible(false);
    }, durationMs);
    return () => {
      window.clearTimeout(hideTimer);
    };
  }, [visible, paused, durationMs, activeIndex]);

  const activeProduct =
    spotlightProducts[activeIndex % Math.max(1, spotlightProducts.length)];

  const animType = settings.popupAnimation || 'slide-up';
  const motionConfig =
    animType === 'scale-pop'
      ? {
          initial: { opacity: 0, scale: 0.88, y: 12 },
          animate: { opacity: 1, scale: 1, y: 0 },
          exit: { opacity: 0, scale: 0.92, y: 10 },
        }
      : animType === 'float-glow'
        ? {
            initial: { opacity: 0, y: 28 },
            animate: { opacity: 1, y: [0, -4, 0] },
            exit: { opacity: 0, y: 20 },
          }
        : {
            initial: { opacity: 0, y: 32 },
            animate: { opacity: 1, y: 0 },
            exit: { opacity: 0, y: 24 },
          };

  const discountPct = activeProduct
    ? computeDiscountPercent(
        activeProduct.price,
        activeProduct.oldPrice,
        activeProduct.discount,
      )
    : 0;

  const handleQuickAdd = () => {
    if (!activeProduct) return;
    const defaultSize = activeProduct.sizes[0] || 'Free Size';
    const defaultColor = activeProduct.colors[0]
      ? parseColorOption(activeProduct.colors[0]).label
      : 'Default';
    addToCart({
      productId: activeProduct.id,
      name: activeProduct.name,
      price: activeProduct.price,
      oldPrice: activeProduct.oldPrice,
      image: activeProduct.images[0] || '',
      size: defaultSize,
      color: defaultColor,
      quantity: 1,
      stock: activeProduct.stock,
    });
    setVisible(false);
  };

  return (
    <AnimatePresence>
      {!hiddenRoute && visible && activeProduct && (
        <motion.aside
          key={activeProduct.id}
          aria-label="Featured demanding product offer"
          initial={motionConfig.initial}
          animate={motionConfig.animate}
          exit={motionConfig.exit}
          transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
          onMouseEnter={() => setPaused(true)}
          onMouseLeave={() => setPaused(false)}
          className={`fixed bottom-[70px] left-3 right-3 sm:left-auto sm:bottom-6 sm:right-6 z-40 sm:w-[360px] bg-[var(--xh-surface)] text-[var(--xh-text)] border rounded-2xl shadow-2xl overflow-hidden ${
            animType === 'float-glow'
              ? 'border-[var(--xh-accent)] shadow-[0_12px_40px_rgba(236,72,153,0.22)]'
              : 'border-[var(--xh-border)]'
          }`}
        >
          {/* Header Strip with Live Offer Countdown */}
          <div className="bg-[var(--xh-accent)] px-3.5 py-2 flex items-center justify-between gap-2 text-[var(--xh-on-accent)]">
            <div className="flex items-center gap-1.5 text-xs font-semibold tracking-wide min-w-0">
              <Flame className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">
                {settings.popupTitle || 'High-Demand Flash Offer'}
              </span>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {totalOfferSeconds > 0 && (
                <span className="inline-flex items-center gap-1 text-[11px] font-mono font-bold tabular-nums bg-black/25 px-2 py-0.5 rounded-md">
                  <Clock className="w-3 h-3" />
                  <span>{formatCountdown(remainingOfferSeconds)}</span>
                </span>
              )}
              <button
                type="button"
                onClick={() => setVisible(false)}
                className="text-white/85 hover:text-white p-1 rounded-md cursor-pointer"
                aria-label="Close spotlight"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Promotional Offer Sub-Bar */}
          {settings.popupOfferText ? (
            <div className="px-3.5 py-1.5 bg-[var(--xh-accent-soft)] border-b border-[var(--xh-border)] flex items-center gap-1.5 text-[11px] font-semibold text-[var(--xh-accent)]">
              <Tag className="w-3 h-3 shrink-0" />
              <span className="truncate">{settings.popupOfferText}</span>
            </div>
          ) : null}

          {/* Product Body */}
          <div className="p-3.5 flex gap-3.5 items-center">
            <Link
              to={`/product/${activeProduct.id}`}
              onClick={() => setVisible(false)}
              className="w-20 aspect-[3/4] rounded-xl overflow-hidden bg-[var(--xh-surface-alt)] border border-[var(--xh-border)] shrink-0"
            >
              <ProductImage
                src={activeProduct.images[0]}
                alt={activeProduct.name}
                className="w-full h-full object-cover"
              />
            </Link>

            <div className="flex-1 min-w-0 space-y-1.5">
              <Link
                to={`/product/${activeProduct.id}`}
                onClick={() => setVisible(false)}
                className="block font-display text-sm font-bold text-[var(--xh-text)] hover:text-[var(--xh-accent)] transition-colors line-clamp-2"
              >
                {activeProduct.name}
              </Link>

              <div className="flex items-baseline gap-2 flex-wrap tabular-nums">
                <span className="font-bold text-base text-[var(--xh-accent)]">
                  {formatTaka(activeProduct.price)}
                </span>
                {activeProduct.oldPrice &&
                activeProduct.oldPrice > activeProduct.price ? (
                  <span className="text-xs text-[var(--xh-muted)] line-through">
                    {formatTaka(activeProduct.oldPrice)}
                  </span>
                ) : null}
                {discountPct > 0 && (
                  <span className="text-[11px] font-bold text-[var(--xh-accent)]">
                    -{discountPct}%
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  disabled={activeProduct.stock <= 0}
                  onClick={handleQuickAdd}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 min-h-[40px] rounded-xl text-xs font-semibold text-[var(--xh-on-accent)] bg-[var(--xh-accent)] hover:bg-[var(--xh-accent-hover)] disabled:opacity-40 transition-colors cursor-pointer"
                >
                  <ShoppingBag className="w-3.5 h-3.5" />
                  <span>{lang === 'bn' ? 'ব্যাগে যোগ করুন' : 'Add to Bag'}</span>
                </button>
                <Link
                  to={`/product/${activeProduct.id}`}
                  onClick={() => setVisible(false)}
                  className="px-3 py-2 min-h-[40px] inline-flex items-center rounded-xl border border-[var(--xh-border)] bg-[var(--xh-surface-alt)] text-xs font-semibold text-[var(--xh-text)] hover:border-[var(--xh-accent)] transition-colors"
                >
                  {lang === 'bn' ? 'দেখুন' : 'View'}
                </Link>
              </div>
            </div>
          </div>

          {/* Animated Visible Duration Bar */}
          {!paused && (
            <motion.div
              key={`bar_${activeProduct.id}_${activeIndex}`}
              initial={{ scaleX: 1 }}
              animate={{ scaleX: 0 }}
              transition={{ duration: durationSec, ease: 'linear' }}
              style={{ transformOrigin: 'left' }}
              className="h-1 bg-[var(--xh-accent)]"
            />
          )}
        </motion.aside>
      )}
    </AnimatePresence>
  );
}
