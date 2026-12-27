'use client';

import React, { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { X, Sparkles } from 'lucide-react';

// Flip to false anytime to remove the New Year decorations in 1 second.
const ENABLE_NEW_YEAR_DECOR = true;

// Fixed deterministic positions so SSR/hydration stays perfectly stable (zero flicker).
const SPARKLES = [
  { left: '4%', size: 6, delay: '0s', duration: '11s', opacity: 0.55 },
  { left: '11%', size: 4, delay: '2.2s', duration: '13s', opacity: 0.45 },
  { left: '19%', size: 7, delay: '4.1s', duration: '10.5s', opacity: 0.5 },
  { left: '27%', size: 5, delay: '1.4s', duration: '14s', opacity: 0.4 },
  { left: '35%', size: 6, delay: '6.3s', duration: '12s', opacity: 0.55 },
  { left: '44%', size: 4, delay: '3.0s', duration: '15s', opacity: 0.4 },
  { left: '53%', size: 7, delay: '0.8s', duration: '11.5s', opacity: 0.5 },
  { left: '62%', size: 5, delay: '5.2s', duration: '13.5s', opacity: 0.45 },
  { left: '71%', size: 6, delay: '2.7s', duration: '12.5s', opacity: 0.55 },
  { left: '79%', size: 4, delay: '7.1s', duration: '14.5s', opacity: 0.4 },
  { left: '87%', size: 7, delay: '1.9s', duration: '11s', opacity: 0.5 },
  { left: '94%', size: 5, delay: '4.6s', duration: '13s', opacity: 0.45 },
];

const BULB_COUNT = 22;

export const NewYearDecor: React.FC = () => {
  const pathname = usePathname();
  const [dismissed, setDismissed] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    try {
      if (sessionStorage.getItem('tj_ny2027_banner_dismissed') === '1') {
        setDismissed(true);
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  if (!ENABLE_NEW_YEAR_DECOR) return null;
  // Keep admin portal and payment return pages completely distraction-free.
  if (pathname?.startsWith('/admin') || pathname?.startsWith('/pay/') || pathname?.startsWith('/payment/')) {
    return null;
  }

  const handleDismiss = () => {
    setDismissed(true);
    try {
      sessionStorage.setItem('tj_ny2027_banner_dismissed', '1');
    } catch {
      // ignore storage errors
    }
  };

  return (
    <>
      <style>{`
        @keyframes tjNyFall {
          0% {
            transform: translate3d(0, -16px, 0) rotate(0deg) scale(0.8);
            opacity: 0;
          }
          12% {
            opacity: var(--tj-sp-opacity, 0.5);
          }
          50% {
            transform: translate3d(14px, 50vh, 0) rotate(180deg) scale(1);
          }
          88% {
            opacity: var(--tj-sp-opacity, 0.5);
          }
          100% {
            transform: translate3d(-10px, 102vh, 0) rotate(360deg) scale(0.75);
            opacity: 0;
          }
        }
        @keyframes tjNyTwinkle {
          0%, 100% {
            opacity: 0.45;
            transform: scale(0.9);
            box-shadow: 0 0 4px rgba(245, 200, 100, 0.4);
          }
          50% {
            opacity: 1;
            transform: scale(1.18);
            box-shadow: 0 0 10px rgba(251, 191, 36, 0.95), 0 0 18px rgba(245, 158, 11, 0.45);
          }
        }
        @keyframes tjNyShimmer {
          0% { transform: translateX(-100%); }
          100% { transform: translateX(100%); }
        }
        @media (prefers-reduced-motion: reduce) {
          .tj-ny-anim {
            animation: none !important;
          }
        }
      `}</style>

      {/* Subtle floating champagne-gold sparkles (never blocks clicks) */}
      {mounted && (
        <div
          aria-hidden="true"
          className="fixed inset-0 pointer-events-none overflow-hidden z-[35]"
        >
          {SPARKLES.map((s, i) => (
            <span
              key={i}
              className="tj-ny-anim absolute -top-4 block rounded-full"
              style={
                {
                  left: s.left,
                  width: `${s.size}px`,
                  height: `${s.size}px`,
                  background:
                    i % 3 === 0
                      ? 'radial-gradient(circle, #FEF3C7 0%, #F59E0B 65%, transparent 100%)'
                      : 'radial-gradient(circle, #FFFBEB 0%, #D4AF37 70%, transparent 100%)',
                  boxShadow: '0 0 8px rgba(212, 175, 55, 0.55)',
                  animation: `tjNyFall ${s.duration} linear ${s.delay} infinite`,
                  '--tj-sp-opacity': s.opacity,
                } as React.CSSProperties
              }
            />
          ))}
        </div>
      )}

      {/* Delicate warm gold fairy-light garland along the very top edge */}
      <div
        aria-hidden="true"
        className="fixed top-0 left-0 right-0 h-3 pointer-events-none z-[55] flex items-start justify-between px-2 overflow-hidden"
      >
        <div className="absolute top-0 left-0 right-0 h-[1px] bg-gradient-to-r from-amber-300/20 via-amber-400/60 to-amber-300/20" />
        {Array.from({ length: BULB_COUNT }).map((_, i) => (
          <span
            key={i}
            className="tj-ny-anim relative rounded-full mt-[1px]"
            style={{
              width: i % 2 === 0 ? '5px' : '4px',
              height: i % 2 === 0 ? '5px' : '4px',
              backgroundColor: i % 3 === 0 ? '#FEF3C7' : '#FBBF24',
              animation: `tjNyTwinkle ${1.8 + (i % 4) * 0.45}s ease-in-out ${(i % 5) * 0.3}s infinite`,
            }}
          />
        ))}
      </div>

      {/* Floating luxury New Year 2027 greeting pill (sits cleanly above Style Guide pill, zero overlap) */}
      {!dismissed && (
        <div className="fixed bottom-32 left-4 sm:bottom-24 sm:left-6 z-[39] max-w-[260px] rounded-2xl bg-gradient-to-r from-[#181410] via-[#241c14] to-[#181410] text-amber-50 border border-amber-400/40 shadow-2xl shadow-black/25 px-3.5 py-2.5 flex items-center gap-2.5 overflow-hidden">
          <div
            aria-hidden="true"
            className="tj-ny-anim absolute inset-0 bg-gradient-to-r from-transparent via-amber-200/15 to-transparent pointer-events-none"
            style={{ animation: 'tjNyShimmer 3.8s ease-in-out infinite' }}
          />
          <span className="relative z-10 inline-flex items-center justify-center w-8 h-8 rounded-xl bg-amber-400/15 border border-amber-300/30 shrink-0">
            <Sparkles className="w-4 h-4 text-amber-300" />
          </span>
          <div className="relative z-10 leading-tight min-w-0">
            <p className="text-[11px] font-serif font-bold tracking-wide text-amber-200">
              Happy New Year 2027
            </p>
            <p className="text-[10px] text-zinc-300 truncate">
              Warm wishes from Jaipur ✨
            </p>
          </div>
          <button
            type="button"
            onClick={handleDismiss}
            className="relative z-10 ml-auto p-1 rounded-full text-zinc-400 hover:text-amber-200 hover:bg-white/10 transition-colors cursor-pointer shrink-0"
            aria-label="Close New Year greeting"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </>
  );
};
