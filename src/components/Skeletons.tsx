export function ProductCardSkeleton() {
  return (
    <div className="animate-pulse">
      <div className="aspect-[3/4] w-full rounded-2xl bg-[var(--xh-surface)] mb-3" />
      <div className="h-3 w-1/3 bg-[var(--xh-surface)] rounded mb-2" />
      <div className="h-4 w-3/4 bg-[var(--xh-surface)] rounded mb-2" />
      <div className="h-4 w-1/2 bg-[var(--xh-surface)] rounded" />
    </div>
  );
}

export function ProductGridSkeleton({ count = 4 }: { count?: number }) {
  return (
    <div className="grid grid-cols-2 md:grid-cols-4 gap-3.5 sm:gap-6">
      {Array.from({ length: count }).map((_, idx) => (
        <ProductCardSkeleton key={idx} />
      ))}
    </div>
  );
}

export function ProductDetailSkeleton() {
  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10 animate-pulse">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12">
        <div className="lg:col-span-7 flex gap-4">
          <div className="hidden sm:flex flex-col gap-3 w-20">
            {[0, 1, 2, 3].map((i) => (
              <div
                key={i}
                className="aspect-[3/4] rounded-xl bg-[var(--xh-surface)]"
              />
            ))}
          </div>
          <div className="flex-1 aspect-[3/4] rounded-2xl bg-[var(--xh-surface)]" />
        </div>
        <div className="lg:col-span-5 space-y-5">
          <div className="h-4 w-24 bg-[var(--xh-surface)] rounded" />
          <div className="h-9 w-3/4 bg-[var(--xh-surface)] rounded" />
          <div className="h-7 w-40 bg-[var(--xh-surface)] rounded" />
          <div className="h-20 w-full bg-[var(--xh-surface)] rounded" />
          <div className="h-12 w-full bg-[var(--xh-surface)] rounded-xl" />
          <div className="h-12 w-full bg-[var(--xh-surface)] rounded-xl" />
        </div>
      </div>
    </div>
  );
}
