'use client';

import React from 'react';
import { usePathname } from 'next/navigation';

// Flip to false anytime to remove the Winter / New Year Edit corners & announcement bar in 1 second.
export const ENABLE_WINTER_EDIT = true;

const PineCornerSvg: React.FC<{ className?: string }> = ({ className = '' }) => (
  <svg
    viewBox="0 0 120 120"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    aria-hidden="true"
    className={className}
  >
    {/* Subtle antique-champagne architectural corner frame */}
    <path d="M6 68V14C6 9.58 9.58 6 14 6H68" stroke="#C6A972" strokeWidth="1.2" strokeOpacity="0.55" />
    <path d="M12 52V16C12 13.79 13.79 12 16 12H52" stroke="#1E352E" strokeWidth="0.8" strokeOpacity="0.28" />

    {/* Botanical evergreen branch */}
    <path d="M10 10C22 14 38 14 54 10" stroke="#1E352E" strokeWidth="1.2" strokeLinecap="round" strokeOpacity="0.7" />
    <path d="M10 10C14 22 14 38 10 54" stroke="#1E352E" strokeWidth="1.2" strokeLinecap="round" strokeOpacity="0.7" />
    <path d="M10 10C20 18 28 24 36 36" stroke="#1E352E" strokeWidth="1" strokeLinecap="round" strokeOpacity="0.55" />

    {/* Delicate pine needles */}
    <path d="M22 13L18 6M26 13L25 5M31 13L33 6M38 12L42 5M45 11L49 6" stroke="#2D4F44" strokeWidth="1" strokeLinecap="round" strokeOpacity="0.65" />
    <path d="M13 22L6 18M13 26L5 25M13 31L6 33M12 38L5 42M11 45L6 49" stroke="#2D4F44" strokeWidth="1" strokeLinecap="round" strokeOpacity="0.65" />
    <path d="M21 19L29 18M24 22L23 30M29 27L37 26M31 30L30 38" stroke="#2D4F44" strokeWidth="0.9" strokeLinecap="round" strokeOpacity="0.55" />

    {/* Minimalist winter berries (deep burgundy & ivory pearl) */}
    <circle cx="19" cy="19" r="2.2" fill="#8C2F39" fillOpacity="0.82" />
    <circle cx="24" cy="16" r="1.7" fill="#A63D4A" fillOpacity="0.75" />
    <circle cx="16" cy="24" r="1.7" fill="#A63D4A" fillOpacity="0.75" />

    {/* Crisp minimalist champagne 4-point star */}
    <path
      d="M36 36L37.4 40.6L42 42L37.4 43.4L36 48L34.6 43.4L30 42L34.6 40.6L36 36Z"
      fill="#C6A972"
      fillOpacity="0.8"
    />
  </svg>
);

export const NewYearCorners: React.FC = () => {
  const pathname = usePathname();

  if (!ENABLE_WINTER_EDIT) return null;
  if (
    pathname?.startsWith('/admin') ||
    pathname?.startsWith('/pay/') ||
    pathname?.startsWith('/payment/')
  ) {
    return null;
  }

  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-[32] overflow-hidden">
      {/* Top Corners */}
      <PineCornerSvg className="fixed top-[84px] sm:top-[92px] left-1.5 sm:left-2.5 w-16 h-16 sm:w-24 sm:h-24 opacity-90" />
      <PineCornerSvg className="fixed top-[84px] sm:top-[92px] right-1.5 sm:right-2.5 w-16 h-16 sm:w-24 sm:h-24 scale-x-[-1] opacity-90" />

      {/* Bottom Corners (desktop/tablet so mobile nav stays clean) */}
      <PineCornerSvg className="hidden md:block fixed bottom-2.5 left-2.5 w-20 h-20 scale-y-[-1] opacity-65" />
      <PineCornerSvg className="hidden md:block fixed bottom-2.5 right-2.5 w-20 h-20 scale-x-[-1] scale-y-[-1] opacity-65" />
    </div>
  );
};
