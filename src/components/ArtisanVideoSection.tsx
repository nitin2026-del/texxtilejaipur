'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Play, Pause, Volume2, VolumeX } from 'lucide-react';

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
  const [isMuted, setIsMuted] = useState(true);
  const [isPlaying, setIsPlaying] = useState(false);

  const isVisible = Boolean(config?.active && config?.video_url?.trim());

  useEffect(() => {
    if (!isVisible) return;
    const node = containerRef.current;
    if (!node) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry) return;
        if (entry.isIntersecting) {
          setShouldLoad(true);
          // Auto-play smoothly once in view
          const vid = videoRef.current;
          if (vid && vid.paused) {
            vid.play().then(() => setIsPlaying(true)).catch(() => {});
          }
        } else {
          // Pause when scrolled away to save battery & bandwidth
          const vid = videoRef.current;
          if (vid && !vid.paused) {
            vid.pause();
            setIsPlaying(false);
          }
        }
      },
      { rootMargin: '250px 0px', threshold: 0.15 }
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, [isVisible]);

  if (!isVisible || !config?.video_url) return null;

  const heading = (config.heading || 'Crafted by our Artisans').trim();
  const aspectClass =
    config.aspect === 'portrait'
      ? 'aspect-[4/5] max-w-[440px]'
      : config.aspect === 'landscape'
      ? 'aspect-[16/9] max-w-[780px]'
      : 'aspect-square max-w-[520px]';

  const togglePlay = () => {
    const vid = videoRef.current;
    if (!vid) return;
    if (vid.paused) {
      vid.play().then(() => setIsPlaying(true)).catch(() => {});
    } else {
      vid.pause();
      setIsPlaying(false);
    }
  };

  const toggleMute = (e: React.MouseEvent) => {
    e.stopPropagation();
    const vid = videoRef.current;
    if (!vid) return;
    const nextMuted = !isMuted;
    vid.muted = nextMuted;
    setIsMuted(nextMuted);
    if (vid.paused) {
      vid.play().then(() => setIsPlaying(true)).catch(() => {});
    }
  };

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
          onClick={togglePlay}
          className={`relative w-full ${aspectClass} rounded-2xl overflow-hidden bg-[#EAE2D6] shadow-xl shadow-[#2C1A28]/10 cursor-pointer group`}
        >
          <video
            ref={videoRef}
            src={shouldLoad ? config.video_url : undefined}
            poster={config.poster_url || undefined}
            autoPlay
            muted={isMuted}
            loop
            playsInline
            preload={shouldLoad ? 'metadata' : 'none'}
            onPlay={() => setIsPlaying(true)}
            onPause={() => setIsPlaying(false)}
            className="w-full h-full object-cover"
          />

          {/* Subtle center play indicator only when paused */}
          {!isPlaying && shouldLoad && (
            <div className="absolute inset-0 flex items-center justify-center bg-black/15 transition-opacity">
              <div className="w-14 h-14 rounded-full bg-white/90 text-[#33202E] shadow-lg flex items-center justify-center">
                <Play className="w-6 h-6 fill-[#33202E] ml-0.5" />
              </div>
            </div>
          )}

          {/* Bottom-right minimal controls */}
          <div className="absolute bottom-3 right-3 flex items-center gap-2 z-10">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                togglePlay();
              }}
              aria-label={isPlaying ? 'Pause video' : 'Play video'}
              className="w-9 h-9 rounded-full bg-black/55 hover:bg-black/75 text-white backdrop-blur-sm flex items-center justify-center transition-colors"
            >
              {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5" />}
            </button>
            <button
              type="button"
              onClick={toggleMute}
              aria-label={isMuted ? 'Unmute video' : 'Mute video'}
              className="w-9 h-9 rounded-full bg-black/55 hover:bg-black/75 text-white backdrop-blur-sm flex items-center justify-center transition-colors"
            >
              {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>
          </div>
        </div>
      </div>
    </section>
  );
};
