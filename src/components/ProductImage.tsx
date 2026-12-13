import { useState } from 'react';
import { ShoppingBag } from 'lucide-react';
import { isSafeUrl } from '../utils/format';

interface ProductImageProps {
  src?: string;
  alt: string;
  className?: string;
  fallbackLabel?: string;
}

export function ProductImage({
  src,
  alt,
  className = '',
  fallbackLabel,
}: ProductImageProps) {
  const [errored, setErrored] = useState(false);
  const validSrc = isSafeUrl(src) ? src!.trim() : '';

  if (!validSrc || errored) {
    return (
      <div
        className={`w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-zinc-100 via-rose-50/60 to-zinc-100 text-zinc-400 p-4 text-center ${className}`}
        aria-label={alt}
      >
        <ShoppingBag className="w-8 h-8 mb-2 text-pink-300" strokeWidth={1.5} />
        {fallbackLabel ? (
          <span className="text-xs font-medium text-zinc-500 line-clamp-2 max-w-[140px]">
            {fallbackLabel}
          </span>
        ) : null}
      </div>
    );
  }

  return (
    <img
      src={validSrc}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setErrored(true)}
      className={className}
    />
  );
}
