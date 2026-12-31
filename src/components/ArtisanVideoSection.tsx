'use client';

import React, { useEffect, useRef, useState } from 'react';

export interface ArtisanVideoConfig {
  active?: boolean;
  heading?: string;
  video_url?: string;
  poster_url?: string;
  aspect?: 'square' | 'portrait' | 'landscape';
}

interface ArtisanVideoSectionProps {
  config?: ArtisanVideoConfig | null;
}

export const ArtisanVideoSection: React.FC<ArtisanVideoSectionProps> = ({ config }) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const [shouldLoad, setShouldLoad] = useState(false);

  const isVisible = Boolean(config?.active && config?.video_url?.trim());

  useEffect(() => {
    if (!isVisible) return;
    const node = containerRef.current;
    if (!node) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry) return;
        const vid = videoRef.current;
        if (entry.isIntersecting) {
          setShouldLoad(true);
          if (vid && vid.paused) {
            vid.play().catch(() => {});
          }
        } else {
          if (vid && !vid.paused) {
            vid.pause();
          }
        }
      },
      { rootMargin: '100px 0px', threshold: 0.15 }
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, [isVisible]);

  // Ensure playback starts right after the video src is attached while in view
  useEffect(() => {
    if (!shouldLoad) return;
    const vid = videoRef.current;
    if (vid && vid.paused) {
      vid.play().catch(() => {});
    }
  }, [shouldLoad]);

  if (!isVisible || !config?.video_url) return null;

  const heading = (config.heading || 'Crafted by our Artisans').trim();
  const aspectClass =
    config.aspect === 'portrait'
      ? 'aspect-[4/5] max-w-[440px]'
      : config.aspect === 'landscape'
      ? 'aspect-[16/9] max-w-[780px]'
      : 'aspect-square max-w-[520px]';

  return (
    <section
      ref={containerRef}
      className="w-full bg-[#FBF7F0] py-14 sm:py-20 px-4 sm:px-6"
      aria-label={heading}
    >
      <div className="max-w-4xl mx-auto flex flex-col items-center">
        <h2 className="text-center text-2xl sm:text-3xl md:text-4xl font-sans font-extrabold tracking-tight text-[#33202E] mb-7 sm:mb-9">
          {heading}
        </h2>

        <div
          className={`relative w-full ${aspectClass} rounded-2xl overflow-hidden bg-[#EAE2D6] shadow-xl shadow-[#2C1A28]/10`}
        >
          <video
            ref={videoRef}
            src={shouldLoad ? config.video_url : undefined}
            poster={config.poster_url || undefined}
            autoPlay
            muted
            loop
            playsInline
            preload={shouldLoad ? 'metadata' : 'none'}
            className="w-full h-full object-cover pointer-events-none"
          />
        </div>
      </div>
    </section>
  );
};
