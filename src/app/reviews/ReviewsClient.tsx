'use client';

import React, { useState } from 'react';
import { Navbar } from '@/components/Navbar';
import { Footer } from '@/components/Footer';
import { Star, MessageCircleHeart, ShieldCheck, X, ChevronLeft, ChevronRight } from 'lucide-react';
import { getOptimizedUrl } from '@/utils/imageUtils';

export function ReviewsClient({ reviews, averageRating }: { reviews: any[], averageRating: string }) {
  const [lightbox, setLightbox] = useState<{ urls: string[]; index: number } | null>(null);

  return (
    <main className="min-h-screen bg-[#FDFBF7] flex flex-col selection:bg-brand-200">
      <Navbar onCartOpen={() => {}} />
      
      <div className="pt-32 pb-16 px-6 relative overflow-hidden border-b border-zinc-200 bg-white">
        <div className="absolute top-0 left-0 w-full h-full bg-[radial-gradient(ellipse_at_top_right,_var(--tw-gradient-stops))] from-brand-100/40 via-transparent to-transparent opacity-60 pointer-events-none"></div>
        <div className="max-w-4xl mx-auto relative z-10 text-center">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-brand-100/50 border border-brand-200/50 text-brand-800 text-xs font-bold tracking-widest uppercase mb-6">
            <MessageCircleHeart className="h-3 w-3" /> Real Customer Stories
          </div>
          <h1 className="text-4xl md:text-6xl font-black text-zinc-900 tracking-tight leading-[1.1] mb-6">
            Loved by Women <br className="hidden md:block" /> Around the World
          </h1>
          
          <div className="flex flex-col items-center gap-2">
            <div className="flex gap-1">
              {[...Array(5)].map((_, i) => (
                <Star key={i} className="h-6 w-6 fill-amber-400 text-amber-400" />
              ))}
            </div>
            <p className="text-zinc-600 font-medium">
              <span className="font-bold text-zinc-900">{averageRating}/5</span> based on {reviews.length}+ reviews
            </p>
            <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
              <div className="flex items-center gap-2 bg-green-50 text-green-700 px-4 py-2 rounded-xl text-sm font-medium border border-green-200">
                <ShieldCheck className="h-4 w-4" />
                100% Authentic Customer Photos (No AI Generated Content)
              </div>
              <a
                href="https://www.trustpilot.com/review/textilejaipur.com"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 bg-zinc-900 hover:bg-zinc-800 text-white px-4 py-2 rounded-xl text-sm font-semibold border border-zinc-800 transition-colors shadow-sm"
              >
                <span className="inline-flex items-center justify-center w-4 h-4 rounded-sm bg-[#00B67A] text-white text-[11px] leading-none font-bold">
                  ★
                </span>
                Read &amp; Leave Verified Reviews on Trustpilot
              </a>
            </div>
          </div>
        </div>
      </div>

      <div className="flex-1 max-w-7xl mx-auto w-full px-6 py-16">
        {reviews.length === 0 ? (
          <div className="text-center py-20 text-zinc-500">
            No reviews yet. Check back soon!
          </div>
        ) : (
          <div className="columns-1 md:columns-2 lg:columns-3 gap-6 space-y-6">
            {reviews.map((review) => (
              <div key={review.id} className="break-inside-avoid bg-white border border-zinc-200 rounded-3xl p-6 md:p-8 shadow-sm hover:shadow-md transition-shadow">
                {/* Photo(s) (if exists) */}
                {review.image_urls && review.image_urls.length > 0 ? (
                  <div className="mb-6 flex flex-wrap gap-2">
                    {review.image_urls.map((url: string, imgIdx: number) => (
                      <button
                        type="button"
                        key={imgIdx}
                        onClick={() => setLightbox({ urls: review.image_urls, index: imgIdx })}
                        className="rounded-2xl overflow-hidden aspect-[4/5] bg-zinc-100 flex-1 min-w-[45%] max-w-full cursor-pointer group focus:outline-none"
                      >
                        <img 
                          src={getOptimizedUrl(url, 400)} 
                          alt={`Review photo ${imgIdx + 1} by ${review.reviewer_name}`}
                          className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                          loading="lazy"
                          decoding="async"
                        />
                      </button>
                    ))}
                  </div>
                ) : review.image_url && (
                  <button
                    type="button"
                    onClick={() => setLightbox({ urls: [review.image_url], index: 0 })}
                    className="mb-6 w-full rounded-2xl overflow-hidden aspect-[4/5] bg-zinc-100 cursor-pointer group focus:outline-none"
                  >
                    <img 
                      src={getOptimizedUrl(review.image_url, 400)} 
                      alt={`Review by ${review.reviewer_name}`}
                      className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                      loading="lazy"
                      decoding="async"
                    />
                  </button>
                )}
                
                <div className="flex justify-between items-start mb-4">
                  <div>
                    <h3 className="font-bold text-zinc-900 text-lg flex items-center gap-2">
                      {review.reviewer_name || 'Anonymous'}
                      {review.is_verified_buyer && (
                        <span className="bg-green-100 text-green-700 text-[9px] px-1.5 py-0.5 rounded font-bold uppercase tracking-wider">
                          Verified
                        </span>
                      )}
                    </h3>
                    {review.reviewer_location && (
                      <p className="text-xs text-zinc-500 mt-0.5">{review.reviewer_location}</p>
                    )}
                  </div>
                  <div className="flex gap-0.5 text-amber-400">
                    {[...Array(5)].map((_, i) => (
                      <Star key={i} className={`h-3.5 w-3.5 ${i < (review.rating || 5) ? 'fill-current' : 'fill-transparent text-zinc-300'}`} />
                    ))}
                  </div>
                </div>

                {review.title && (
                  <h4 className="font-semibold text-zinc-900 mb-2 text-sm">{review.title}</h4>
                )}
                
                <p className="text-zinc-600 text-sm leading-relaxed italic">
                  "{review.comment}"
                </p>

                {review.reply && (
                  <div className="mt-6 pt-4 border-t border-zinc-100">
                    <p className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider mb-2">Reply from Textile Jaipur</p>
                    <p className="text-sm text-zinc-700">{review.reply}</p>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {lightbox && lightbox.urls[lightbox.index] && (
        <div
          className="fixed inset-0 z-[100] bg-black/90 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setLightbox(null)}
        >
          <button
            type="button"
            onClick={() => setLightbox(null)}
            className="fixed top-5 right-5 z-[110] p-2.5 rounded-full bg-white/15 hover:bg-white/25 text-white transition-colors"
            aria-label="Close photo"
          >
            <X className="w-6 h-6" />
          </button>

          {lightbox.urls.length > 1 && (
            <>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setLightbox((prev) => (prev ? { ...prev, index: (prev.index - 1 + prev.urls.length) % prev.urls.length } : null));
                }}
                className="fixed left-4 top-1/2 -translate-y-1/2 z-[110] p-3 rounded-full bg-white/15 hover:bg-white/25 text-white transition-colors"
                aria-label="Previous photo"
              >
                <ChevronLeft className="w-6 h-6" />
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setLightbox((prev) => (prev ? { ...prev, index: (prev.index + 1) % prev.urls.length } : null));
                }}
                className="fixed right-4 top-1/2 -translate-y-1/2 z-[110] p-3 rounded-full bg-white/15 hover:bg-white/25 text-white transition-colors"
                aria-label="Next photo"
              >
                <ChevronRight className="w-6 h-6" />
              </button>
            </>
          )}

          <div
            className="relative max-w-3xl max-h-[88vh] flex flex-col items-center"
            onClick={(e) => e.stopPropagation()}
          >
            <img
              src={lightbox.urls[lightbox.index]}
              alt="Customer review photo full size"
              className="max-h-[82vh] max-w-full w-auto h-auto object-contain rounded-xl shadow-2xl"
            />
          </div>
        </div>
      )}

      <Footer />
    </main>
  );
}
