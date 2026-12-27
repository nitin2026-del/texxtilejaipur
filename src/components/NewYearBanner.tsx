'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Sparkles, ArrowRight } from 'lucide-react';
import { ENABLE_NEW_YEAR_DECOR } from './NewYearDecor';

const TARGET_2027 = new Date('2027-01-01T00:00:00+05:30').getTime();

interface TimeLeft {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  arrived: boolean;
}

function getTimeLeft(): TimeLeft {
  const diff = TARGET_2027 - Date.now();
  if (diff <= 0) {
    return { days: 0, hours: 0, minutes: 0, seconds: 0, arrived: true };
  }
  return {
    days: Math.floor(diff / (1000 * 60 * 60 * 24)),
    hours: Math.floor((diff / (1000 * 60 * 60)) % 24),
    minutes: Math.floor((diff / (1000 * 60)) % 60),
    seconds: Math.floor((diff / 1000) % 60),
    arrived: false,
  };
}

export const NewYearBanner: React.FC = () => {
  const [timeLeft, setTimeLeft] = useState<TimeLeft | null>(null);

  useEffect(() => {
    setTimeLeft(getTimeLeft());
    const id = window.setInterval(() => setTimeLeft(getTimeLeft()), 1000);
    return () => window.clearInterval(id);
  }, []);

  if (!ENABLE_NEW_YEAR_DECOR) return null;

  const triggerFireworks = () => {
    window.dispatchEvent(new Event('tj-replay-fireworks'));
  };

  return (
    <section className="relative w-full overflow-hidden bg-gradient-to-br from-[#0e0b08] via-[#1c150e] to-[#0b1713] border-y border-amber-400/35 py-12 sm:py-16 px-5">
      {/* Ambient gold radial spotlights */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 left-1/4 w-96 h-96 rounded-full bg-amber-400/15 blur-[110px]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-24 right-1/4 w-96 h-96 rounded-full bg-emerald-400/10 blur-[110px]"
      />

      {/* Double metallic frame inside banner */}
      <div className="relative max-w-5xl mx-auto rounded-3xl border border-amber-300/35 bg-white/[0.03] backdrop-blur-sm px-6 py-10 sm:px-12 sm:py-12 text-center shadow-2xl shadow-black/40">
        {/* Decorative gold corner flourishes */}
        <span aria-hidden="true" className="absolute top-3 left-3 w-6 h-6 border-t-2 border-l-2 border-amber-300/70 rounded-tl-md" />
        <span aria-hidden="true" className="absolute top-3 right-3 w-6 h-6 border-t-2 border-r-2 border-amber-300/70 rounded-tr-md" />
        <span aria-hidden="true" className="absolute bottom-3 left-3 w-6 h-6 border-b-2 border-l-2 border-amber-300/70 rounded-bl-md" />
        <span aria-hidden="true" className="absolute bottom-3 right-3 w-6 h-6 border-b-2 border-r-2 border-amber-300/70 rounded-br-md" />

        <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-amber-400/15 border border-amber-300/35 text-amber-200 text-[10px] sm:text-xs font-bold uppercase tracking-[0.22em] mb-5">
          <Sparkles className="w-3.5 h-3.5 text-amber-300" />
          Jaipur Atelier · New Year 2027 Celebration
          <Sparkles className="w-3.5 h-3.5 text-amber-300" />
        </div>

        <h2 className="text-3xl sm:text-5xl font-serif font-medium tracking-tight text-white leading-tight">
          Ring in{' '}
          <span className="bg-gradient-to-r from-amber-100 via-amber-300 to-amber-100 bg-clip-text text-transparent font-bold">
            2027
          </span>{' '}
          in Handcrafted Royalty
        </h2>

        <p className="mt-3 text-sm sm:text-base text-zinc-300 max-w-2xl mx-auto leading-relaxed">
          Warm festive wishes from our master artisans in Rajasthan. Celebrate the New Year in heirloom Suzani embroidery, plush velvet coats, and complimentary worldwide express shipping.
        </p>

        {/* Live Countdown Tiles */}
        {timeLeft && !timeLeft.arrived ? (
          <div className="mt-7 flex items-center justify-center gap-2.5 sm:gap-4">
            {[
              { label: 'Days', value: timeLeft.days },
              { label: 'Hours', value: timeLeft.hours },
              { label: 'Mins', value: timeLeft.minutes },
              { label: 'Secs', value: timeLeft.seconds },
            ].map((unit) => (
              <div
                key={unit.label}
                className="min-w-[66px] sm:min-w-[82px] rounded-2xl bg-black/45 border border-amber-400/30 px-3 py-3 shadow-inner"
              >
                <div className="text-2xl sm:text-3xl font-serif font-bold text-amber-200 tabular-nums leading-none">
                  {String(unit.value).padStart(2, '0')}
                </div>
                <div className="text-[9px] sm:text-[10px] font-bold uppercase tracking-[0.18em] text-zinc-400 mt-1.5">
                  {unit.label}
                </div>
              </div>
            ))}
          </div>
        ) : timeLeft?.arrived ? (
          <div className="mt-7 inline-flex items-center gap-2 px-6 py-3 rounded-2xl bg-amber-400/15 border border-amber-300/45 text-amber-100 font-serif text-xl sm:text-2xl font-bold">
            Happy New Year 2027 ✨
          </div>
        ) : null}

        {/* Actions */}
        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          <Link
            href="/collection"
            className="inline-flex items-center gap-2 px-7 py-3 rounded-full bg-gradient-to-r from-amber-300 via-amber-400 to-amber-300 hover:from-amber-200 hover:to-amber-200 text-zinc-950 text-xs sm:text-sm font-bold uppercase tracking-[0.15em] shadow-lg shadow-amber-500/25 transition-all"
          >
            Explore the 2027 Edit
            <ArrowRight className="w-4 h-4" />
          </Link>
          <button
            type="button"
            onClick={triggerFireworks}
            className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-white/10 hover:bg-white/15 border border-amber-300/40 text-amber-100 text-xs sm:text-sm font-semibold tracking-wide cursor-pointer transition-all"
          >
            <Sparkles className="w-4 h-4 text-amber-300" />
            Launch Fireworks
          </button>
        </div>
      </div>
    </section>
  );
};
