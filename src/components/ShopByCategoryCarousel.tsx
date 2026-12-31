'use client';

import React, { useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { getOptimizedUrl } from '@/utils/imageUtils';

export interface CategoryCarouselItem {
  name: string;
  image: string;
  href: string;
}

interface ProductLike {
  category: string;
  images: string[];
}

interface CategoryLike {
  id: string;
  name: string;
  parent_id: string | null;
}

interface ShopByCategoryCarouselProps {
  products: ProductLike[];
  dbCategories: CategoryLike[];
  orderedCategoryNames: string[];
}

export const ShopByCategoryCarousel: React.FC<ShopByCategoryCarouselProps> = ({
  products,
  dbCategories,
  orderedCategoryNames,
}) => {
  const items = useMemo<CategoryCarouselItem[]>(() => {
    const result: CategoryCarouselItem[] = [];
    const seen = new Set<string>();

    const names = orderedCategoryNames.length > 0
      ? orderedCategoryNames
      : Array.from(new Set(products.map((p) => p.category).filter(Boolean)));

    for (const rawName of names) {
      const catName = String(rawName || '').trim();
      if (!catName || catName.toLowerCase() === 'all' || /^uncategori[sz]ed$/i.test(catName)) continue;
      if (seen.has(catName.toLowerCase())) continue;

      const mainCat = dbCategories.find((c) => c.name === catName && !c.parent_id);
      const subCatNames = mainCat
        ? dbCategories.filter((c) => c.parent_id === mainCat.id).map((c) => c.name)
        : [];

      const matching = products.filter(
        (p) =>
          (p.category === catName || subCatNames.includes(p.category)) &&
          Array.isArray(p.images) &&
          p.images.some((img) => img && !/\.(mp4|webm|mov|ogg)(\?.*)?$/i.test(img))
      );

      if (matching.length === 0) continue;

      const firstImg = matching[0].images.find(
        (img) => img && !/\.(mp4|webm|mov|ogg)(\?.*)?$/i.test(img)
      );
      if (!firstImg) continue;

      seen.add(catName.toLowerCase());
      result.push({
        name: catName,
        image: firstImg,
        href: `/collection?category=${encodeURIComponent(catName)}`,
      });
    }

    return result;
  }, [products, dbCategories, orderedCategoryNames]);

  const [activeIndex, setActiveIndex] = useState(1);
  const touchStartX = useRef<number | null>(null);

  if (items.length === 0) return null;

  const total = items.length;
  const safeActive = ((activeIndex % total) + total) % total;
  const prevIndex = (safeActive - 1 + total) % total;
  const nextIndex = (safeActive + 1) % total;

  const handlePrev = () => setActiveIndex((i) => (i - 1 + total) % total);
  const handleNext = () => setActiveIndex((i) => (i + 1) % total);

  const onTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0]?.clientX ?? null;
  };

  const onTouchEnd = (e: React.TouchEvent) => {
    if (touchStartX.current === null) return;
    const endX = e.changedTouches[0]?.clientX ?? touchStartX.current;
    const delta = endX - touchStartX.current;
    touchStartX.current = null;
    if (Math.abs(delta) < 40) return;
    if (delta > 0) handlePrev();
    else handleNext();
  };

  const prevItem = items[prevIndex];
  const activeItem = items[safeActive];
  const nextItem = items[nextIndex];

  return (
    <section
      className="w-full bg-[#F5EFE6] py-14 sm:py-20 overflow-hidden select-none"
      aria-label="Shop by Category"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6">
        <h2 className="text-center text-2xl sm:text-4xl font-sans font-extrabold tracking-[0.08em] uppercase text-[#33202E] mb-10 sm:mb-14">
          Shop by Category
        </h2>

        <div
          className="relative flex items-center justify-center max-w-5xl mx-auto"
          onTouchStart={onTouchStart}
          onTouchEnd={onTouchEnd}
        >
          {/* Left Side Card */}
          {total >= 2 && (
            <div
              onClick={handlePrev}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => e.key === 'Enter' && handlePrev()}
              aria-label={`View ${prevItem.name}`}
              className="relative w-[44%] sm:w-[30%] aspect-[3/4.1] sm:aspect-[3/4] rounded-xl overflow-hidden shadow-md cursor-pointer -mr-10 sm:-mr-2 z-10 transition-all duration-500 ease-out hover:brightness-95 group shrink-0"
            >
              <img
                src={getOptimizedUrl(prevItem.image, 600)}
                alt={prevItem.name}
                loading="lazy"
                decoding="async"
                className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#2C1A28]/85 via-[#2C1A28]/20 to-transparent" />
              <div className="absolute bottom-3 left-3 right-3 sm:bottom-5 sm:left-5 sm:right-5">
                <h3 className="text-white font-sans font-extrabold uppercase text-[11px] sm:text-base md:text-lg tracking-wide leading-tight drop-shadow-sm line-clamp-2">
                  {prevItem.name}
                </h3>
                <Link
                  href={prevItem.href}
                  onClick={(e) => e.stopPropagation()}
                  className="inline-block mt-2 sm:mt-2.5 px-2.5 py-1 sm:px-4 sm:py-2 bg-white text-[#23141E] text-[8px] sm:text-[10px] font-bold uppercase tracking-wider rounded-[3px] shadow-sm hover:bg-[#F5EFE6] transition-colors"
                >
                  Shop Now
                </Link>
              </div>
            </div>
          )}

          {/* Active Center Card (Tall & Elevated) */}
          <div className="relative w-[66%] sm:w-[36%] aspect-[3/4.4] sm:aspect-[3/4.2] rounded-xl overflow-hidden shadow-2xl shadow-[#2C1A28]/25 z-20 transition-all duration-500 ease-out group shrink-0">
            <img
              key={activeItem.name}
              src={getOptimizedUrl(activeItem.image, 800)}
              alt={activeItem.name}
              loading="eager"
              decoding="async"
              className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#2C1A28]/85 via-[#2C1A28]/15 to-transparent" />

            <div className="absolute bottom-5 left-4 right-4 sm:bottom-6 sm:left-6 sm:right-6">
              <h3 className="text-white font-sans font-extrabold uppercase text-base sm:text-xl md:text-2xl tracking-wide leading-tight drop-shadow-md line-clamp-2">
                {activeItem.name}
              </h3>
              <Link
                href={activeItem.href}
                className="inline-block mt-3 sm:mt-3.5 px-4 py-2 sm:px-5 sm:py-2.5 bg-white text-[#23141E] text-[10px] sm:text-[11px] font-bold uppercase tracking-wider rounded-[3px] shadow-md hover:bg-[#F5EFE6] transition-colors"
              >
                Shop Now
              </Link>
            </div>
          </div>

          {/* Right Side Card */}
          {total >= 3 && (
            <div
              onClick={handleNext}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => e.key === 'Enter' && handleNext()}
              aria-label={`View ${nextItem.name}`}
              className="relative w-[44%] sm:w-[30%] aspect-[3/4.1] sm:aspect-[3/4] rounded-xl overflow-hidden shadow-md cursor-pointer -ml-10 sm:-ml-2 z-10 transition-all duration-500 ease-out hover:brightness-95 group shrink-0"
            >
              <img
                src={getOptimizedUrl(nextItem.image, 600)}
                alt={nextItem.name}
                loading="lazy"
                decoding="async"
                className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#2C1A28]/85 via-[#2C1A28]/20 to-transparent" />
              <div className="absolute bottom-3 left-3 right-3 sm:bottom-5 sm:left-5 sm:right-5">
                <h3 className="text-white font-sans font-extrabold uppercase text-[11px] sm:text-base md:text-lg tracking-wide leading-tight drop-shadow-sm line-clamp-2">
                  {nextItem.name}
                </h3>
                <Link
                  href={nextItem.href}
                  onClick={(e) => e.stopPropagation()}
                  className="inline-block mt-2 sm:mt-2.5 px-2.5 py-1 sm:px-4 sm:py-2 bg-white text-[#23141E] text-[8px] sm:text-[10px] font-bold uppercase tracking-wider rounded-[3px] shadow-sm hover:bg-[#F5EFE6] transition-colors"
                >
                  Shop Now
                </Link>
              </div>
            </div>
          )}

          {/* Left Arrow Button (sits right on left edge of center card) */}
          {total > 1 && (
            <button
              type="button"
              onClick={handlePrev}
              aria-label="Previous category"
              className="absolute left-[17%] sm:left-[32%] top-1/2 -translate-y-1/2 -translate-x-1/2 z-30 w-9 h-9 sm:w-11 sm:h-11 rounded-full bg-[#FBF7F0] hover:bg-white text-[#33202E] shadow-lg border border-[#E5DACB] flex items-center justify-center transition-all hover:scale-105 active:scale-95 cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4 sm:w-5 sm:h-5 stroke-[2.2]" />
            </button>
          )}

          {/* Right Arrow Button (sits right on right edge of center card) */}
          {total > 1 && (
            <button
              type="button"
              onClick={handleNext}
              aria-label="Next category"
              className="absolute right-[17%] sm:right-[32%] top-1/2 -translate-y-1/2 translate-x-1/2 z-30 w-9 h-9 sm:w-11 sm:h-11 rounded-full bg-[#FBF7F0] hover:bg-white text-[#33202E] shadow-lg border border-[#E5DACB] flex items-center justify-center transition-all hover:scale-105 active:scale-95 cursor-pointer"
            >
              <ChevronRight className="w-4 h-4 sm:w-5 sm:h-5 stroke-[2.2]" />
            </button>
          )}
        </div>
      </div>
    </section>
  );
};
