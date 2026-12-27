'use client';

import React, { useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import { X, Sparkles } from 'lucide-react';

// Flip to false anytime to turn off ALL New Year 2027 decorations sitewide in 1 second.
export const ENABLE_NEW_YEAR_DECOR = true;

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  size: number;
  trail: Array<{ x: number; y: number }>;
}

const GOLD_PALETTE = ['#FFFBEB', '#FEF3C7', '#FCD34D', '#F59E0B', '#E5B869', '#FDE68A', '#F3D2C1'];

const CONFETTI_PIECES = [
  { left: '3%', w: 8, h: 16, delay: '0s', duration: '9.5s', rot: '220deg', color: 'linear-gradient(135deg,#FEF3C7,#D4AF37)' },
  { left: '8%', w: 6, h: 12, delay: '2.1s', duration: '11s', rot: '-260deg', color: 'linear-gradient(135deg,#FCD34D,#B45309)' },
  { left: '14%', w: 9, h: 14, delay: '4.3s', duration: '10.2s', rot: '310deg', color: 'linear-gradient(135deg,#FFFBEB,#E5B869)' },
  { left: '21%', w: 6, h: 14, delay: '1.2s', duration: '12s', rot: '-180deg', color: 'linear-gradient(135deg,#F5D0A9,#D4AF37)' },
  { left: '29%', w: 8, h: 10, delay: '5.5s', duration: '10.8s', rot: '240deg', color: 'linear-gradient(135deg,#FEF3C7,#B6805B)' },
  { left: '38%', w: 5, h: 13, delay: '3.0s', duration: '13s', rot: '-290deg', color: 'linear-gradient(135deg,#FDE68A,#D4AF37)' },
  { left: '47%', w: 7, h: 12, delay: '0.7s', duration: '11.4s', rot: '190deg', color: 'linear-gradient(135deg,#FFFBEB,#C9A46A)' },
  { left: '56%', w: 8, h: 15, delay: '4.8s', duration: '9.8s', rot: '-240deg', color: 'linear-gradient(135deg,#FCD34D,#D4AF37)' },
  { left: '65%', w: 6, h: 11, delay: '2.6s', duration: '12.5s', rot: '320deg', color: 'linear-gradient(135deg,#FDE68A,#B45309)' },
  { left: '74%', w: 9, h: 15, delay: '1.6s', duration: '10.4s', rot: '-210deg', color: 'linear-gradient(135deg,#FEF3C7,#D4AF37)' },
  { left: '83%', w: 7, h: 13, delay: '3.9s', duration: '11.2s', rot: '270deg', color: 'linear-gradient(135deg,#FFFBEB,#E5B869)' },
  { left: '90%', w: 8, h: 16, delay: '0.4s', duration: '9.6s', rot: '-300deg', color: 'linear-gradient(135deg,#FCD34D,#92400E)' },
  { left: '96%', w: 6, h: 12, delay: '5.1s', duration: '11.8s', rot: '250deg', color: 'linear-gradient(135deg,#FEF3C7,#D4AF37)' },
];

const STARS = [
  { left: '6%', top: '18%', size: 16, delay: '0.2s', dur: '2.8s' },
  { left: '16%', top: '34%', size: 12, delay: '1.1s', dur: '3.4s' },
  { left: '92%', top: '22%', size: 18, delay: '0.5s', dur: '2.6s' },
  { left: '86%', top: '46%', size: 13, delay: '1.8s', dur: '3.2s' },
  { left: '5%', top: '62%', size: 14, delay: '2.2s', dur: '3.1s' },
  { left: '94%', top: '68%', size: 15, delay: '0.9s', dur: '2.9s' },
];

const BOKEH = [
  { left: '2%', top: '25%', size: 120, opacity: 0.14, delay: '0s' },
  { left: '90%', top: '18%', size: 140, opacity: 0.12, delay: '1.5s' },
  { left: '88%', top: '58%', size: 110, opacity: 0.11, delay: '2.8s' },
  { left: '1%', top: '70%', size: 100, opacity: 0.1, delay: '0.9s' },
];

export const NewYearDecor: React.FC = () => {
  const pathname = usePathname();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const animRef = useRef<number | null>(null);
  const particlesRef = useRef<Particle[]>([]);
  const [dismissed, setDismissed] = useState(false);
  const [mounted, setMounted] = useState(false);

  const launchFireworks = (burstCount = 5) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = window.innerWidth;
    const height = window.innerHeight;
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const spawnBurst = (cx: number, cy: number, count: number) => {
      for (let i = 0; i < count; i++) {
        const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.25;
        const speed = 1.6 + Math.random() * 4.4;
        particlesRef.current.push({
          x: cx,
          y: cy,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 0.6,
          life: 0,
          maxLife: 55 + Math.random() * 45,
          color: GOLD_PALETTE[Math.floor(Math.random() * GOLD_PALETTE.length)],
          size: 1.6 + Math.random() * 2.4,
          trail: [],
        });
      }
    };

    for (let b = 0; b < burstCount; b++) {
      const delay = b * 360;
      window.setTimeout(() => {
        const cx = width * (0.14 + Math.random() * 0.72);
        const cy = height * (0.12 + Math.random() * 0.34);
        spawnBurst(cx, cy, 42);
      }, delay);
    }

    if (animRef.current) return;

    const tick = () => {
      ctx.clearRect(0, 0, width, height);
      const next: Particle[] = [];

      for (const p of particlesRef.current) {
        p.trail.push({ x: p.x, y: p.y });
        if (p.trail.length > 5) p.trail.shift();

        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.045;
        p.vx *= 0.985;
        p.vy *= 0.985;
        p.life += 1;

        const alpha = Math.max(0, 1 - p.life / p.maxLife);
        if (alpha > 0.02) {
          if (p.trail.length > 1) {
            ctx.beginPath();
            ctx.moveTo(p.trail[0].x, p.trail[0].y);
            for (const t of p.trail) ctx.lineTo(t.x, t.y);
            ctx.strokeStyle = p.color;
            ctx.globalAlpha = alpha * 0.45;
            ctx.lineWidth = Math.max(0.8, p.size * 0.6);
            ctx.stroke();
          }

          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
          ctx.fillStyle = p.color;
          ctx.globalAlpha = alpha;
          ctx.shadowBlur = 12;
          ctx.shadowColor = '#F59E0B';
          ctx.fill();
          ctx.shadowBlur = 0;

          next.push(p);
        }
      }
      ctx.globalAlpha = 1;
      particlesRef.current = next;

      if (particlesRef.current.length > 0) {
        animRef.current = requestAnimationFrame(tick);
      } else {
        ctx.clearRect(0, 0, width, height);
        animRef.current = null;
      }
    };

    animRef.current = requestAnimationFrame(tick);
  };

  useEffect(() => {
    setMounted(true);
    try {
      if (sessionStorage.getItem('tj_ny2027_pill_dismissed') === '1') {
        setDismissed(true);
      }
      if (!sessionStorage.getItem('tj_ny2027_fireworks_played')) {
        sessionStorage.setItem('tj_ny2027_fireworks_played', '1');
        const t = window.setTimeout(() => launchFireworks(5), 450);
        return () => window.clearTimeout(t);
      }
    } catch {
      // ignore storage errors
    }
    return undefined;
  }, []);

  useEffect(() => {
    const handler = () => launchFireworks(6);
    window.addEventListener('tj-replay-fireworks', handler);
    return () => {
      window.removeEventListener('tj-replay-fireworks', handler);
      if (animRef.current) cancelAnimationFrame(animRef.current);
    };
  }, []);

  if (!ENABLE_NEW_YEAR_DECOR) return null;
  // Keep admin portal and payment pages clean and distraction-free.
  if (pathname?.startsWith('/admin') || pathname?.startsWith('/pay/') || pathname?.startsWith('/payment/')) {
    return null;
  }

  const handleDismiss = () => {
    setDismissed(true);
    try {
      sessionStorage.setItem('tj_ny2027_pill_dismissed', '1');
    } catch {
      // ignore storage errors
    }
  };

  return (
    <>
      <style>{`
        @keyframes tjNyConfettiFall {
          0% {
            transform: translate3d(0, -24px, 0) rotateX(0deg) rotateZ(0deg);
            opacity: 0;
          }
          10% { opacity: 0.9; }
          50% { transform: translate3d(18px, 50vh, 0) rotateX(180deg) rotateZ(var(--tj-rot, 180deg)); }
          90% { opacity: 0.75; }
          100% {
            transform: translate3d(-14px, 106vh, 0) rotateX(360deg) rotateZ(calc(var(--tj-rot, 180deg) * 2));
            opacity: 0;
          }
        }
        @keyframes tjNyBulbGlow {
          0%, 100% { opacity: 0.72; transform: scale(0.92); }
          50% { opacity: 1; transform: scale(1.16); }
        }
        @keyframes tjNyStarPulse {
          0%, 100% { opacity: 0.25; transform: scale(0.7) rotate(0deg); }
          50% { opacity: 0.95; transform: scale(1.15) rotate(18deg); }
        }
        @keyframes tjNyBokehPulse {
          0%, 100% { transform: scale(0.92); opacity: 0.08; }
          50% { transform: scale(1.1); opacity: 0.18; }
        }
        @keyframes tjNyShimmer {
          0% { transform: translateX(-110%); }
          100% { transform: translateX(110%); }
        }
        @media (prefers-reduced-motion: reduce) {
          .tj-ny-anim { animation: none !important; }
        }
      `}</style>

      {/* Welcome & on-demand golden fireworks canvas (never blocks clicks) */}
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="fixed inset-0 w-full h-full pointer-events-none z-[60]"
      />

      {/* Top scalloped gold fairy-light garland across entire storefront */}
      <div
        aria-hidden="true"
        className="fixed top-0 left-0 right-0 h-8 pointer-events-none z-[55] overflow-hidden"
      >
        <svg
          viewBox="0 0 1200 34"
          preserveAspectRatio="none"
          className="w-full h-full"
        >
          <defs>
            <radialGradient id="tjBulbHalo" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#FFFBEB" stopOpacity="1" />
              <stop offset="35%" stopColor="#FCD34D" stopOpacity="0.9" />
              <stop offset="100%" stopColor="#F59E0B" stopOpacity="0" />
            </radialGradient>
          </defs>
          {/* Scalloped gold wire */}
          <path
            d="M0,4 Q75,26 150,4 T300,4 T450,4 T600,4 T750,4 T900,4 T1050,4 T1200,4"
            fill="none"
            stroke="#D4AF37"
            strokeWidth="1.2"
            strokeOpacity="0.65"
          />
          {/* Glowing bulbs & delicate gold drops */}
          {[
            [38, 13], [75, 16], [112, 13],
            [188, 13], [225, 16], [262, 13],
            [338, 13], [375, 16], [412, 13],
            [488, 13], [525, 16], [562, 13],
            [638, 13], [675, 16], [712, 13],
            [788, 13], [825, 16], [862, 13],
            [938, 13], [975, 16], [1012, 13],
            [1088, 13], [1125, 16], [1162, 13],
          ].map(([cx, cy], idx) => (
            <g key={idx}>
              <circle
                cx={cx}
                cy={cy + 3}
                r={idx % 3 === 1 ? 10 : 8}
                fill="url(#tjBulbHalo)"
                className="tj-ny-anim"
                style={{
                  transformOrigin: `${cx}px ${cy + 3}px`,
                  animation: `tjNyBulbGlow ${1.9 + (idx % 4) * 0.4}s ease-in-out ${(idx % 5) * 0.25}s infinite`,
                }}
              />
              <circle
                cx={cx}
                cy={cy + 3}
                r={idx % 3 === 1 ? 3.2 : 2.6}
                fill={idx % 2 === 0 ? '#FFFBEB' : '#FDE68A'}
              />
            </g>
          ))}
        </svg>
      </div>

      {/* Ornate royal gold corner filigree accents (top-left & top-right) */}
      <svg
        aria-hidden="true"
        viewBox="0 0 80 80"
        className="hidden sm:block fixed top-2 left-2 w-16 h-16 pointer-events-none z-[54] opacity-75"
      >
        <path d="M4,44 L4,12 Q4,4 12,4 L44,4" fill="none" stroke="#D4AF37" strokeWidth="1.5" />
        <path d="M10,34 L10,16 Q10,10 16,10 L34,10" fill="none" stroke="#FCD34D" strokeWidth="0.9" opacity="0.8" />
        <circle cx="10" cy="10" r="2.2" fill="#FEF3C7" />
      </svg>
      <svg
        aria-hidden="true"
        viewBox="0 0 80 80"
        className="hidden sm:block fixed top-2 right-2 w-16 h-16 pointer-events-none z-[54] opacity-75 scale-x-[-1]"
      >
        <path d="M4,44 L4,12 Q4,4 12,4 L44,4" fill="none" stroke="#D4AF37" strokeWidth="1.5" />
        <path d="M10,34 L10,16 Q10,10 16,10 L34,10" fill="none" stroke="#FCD34D" strokeWidth="0.9" opacity="0.8" />
        <circle cx="10" cy="10" r="2.2" fill="#FEF3C7" />
      </svg>

      {/* Ambient gold bokeh, twinkling 4-point stars & tumbling metallic confetti ribbons */}
      {mounted && (
        <div
          aria-hidden="true"
          className="fixed inset-0 pointer-events-none overflow-hidden z-[35]"
        >
          {BOKEH.map((b, i) => (
            <span
              key={`bk-${i}`}
              className="tj-ny-anim absolute rounded-full blur-2xl"
              style={{
                left: b.left,
                top: b.top,
                width: `${b.size}px`,
                height: `${b.size}px`,
                background: 'radial-gradient(circle, rgba(251,191,36,0.9) 0%, rgba(212,175,55,0.2) 55%, transparent 100%)',
                animation: `tjNyBokehPulse 5.5s ease-in-out ${b.delay} infinite`,
              }}
            />
          ))}

          {STARS.map((st, i) => (
            <svg
              key={`st-${i}`}
              viewBox="0 0 24 24"
              className="tj-ny-anim absolute"
              style={{
                left: st.left,
                top: st.top,
                width: `${st.size}px`,
                height: `${st.size}px`,
                filter: 'drop-shadow(0 0 6px rgba(251,191,36,0.8))',
                animation: `tjNyStarPulse ${st.dur} ease-in-out ${st.delay} infinite`,
              }}
            >
              <path
                d="M12 0 L14.5 9.5 L24 12 L14.5 14.5 L12 24 L9.5 14.5 L0 12 L9.5 9.5 Z"
                fill="#FEF3C7"
              />
            </svg>
          ))}

          {CONFETTI_PIECES.map((c, i) => (
            <span
              key={`cf-${i}`}
              className="tj-ny-anim absolute -top-6 rounded-[2px]"
              style={
                {
                  left: c.left,
                  width: `${c.w}px`,
                  height: `${c.h}px`,
                  background: c.color,
                  boxShadow: '0 0 6px rgba(212, 175, 55, 0.4)',
                  animation: `tjNyConfettiFall ${c.duration} linear ${c.delay} infinite`,
                  '--tj-rot': c.rot,
                } as React.CSSProperties
              }
            />
          ))}
        </div>
      )}

      {/* Luxury floating New Year 2027 greeting + replay fireworks pill (sits cleanly above Style Guide pill) */}
      {!dismissed && (
        <div className="fixed bottom-32 left-4 sm:bottom-24 sm:left-6 z-[39] max-w-[275px] rounded-2xl bg-gradient-to-r from-[#14100c] via-[#261c12] to-[#14100c] text-amber-50 border border-amber-400/50 shadow-2xl shadow-black/35 px-3.5 py-2.5 flex items-center gap-2.5 overflow-hidden">
          <div
            aria-hidden="true"
            className="tj-ny-anim absolute inset-0 bg-gradient-to-r from-transparent via-amber-200/20 to-transparent pointer-events-none"
            style={{ animation: 'tjNyShimmer 3.4s ease-in-out infinite' }}
          />
          <button
            type="button"
            onClick={() => launchFireworks(6)}
            className="relative z-10 inline-flex items-center justify-center w-8 h-8 rounded-xl bg-amber-400/20 hover:bg-amber-400/30 border border-amber-300/40 shrink-0 cursor-pointer transition-colors"
            title="Launch golden fireworks"
            aria-label="Launch golden fireworks"
          >
            <Sparkles className="w-4 h-4 text-amber-200" />
          </button>
          <div className="relative z-10 leading-tight min-w-0">
            <p className="text-[11px] font-serif font-bold tracking-wide text-amber-200">
              Happy New Year 2027
            </p>
            <button
              type="button"
              onClick={() => launchFireworks(6)}
              className="text-[10px] text-zinc-200 hover:text-amber-200 truncate cursor-pointer transition-colors text-left"
            >
              Tap to launch fireworks ✨
            </button>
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
