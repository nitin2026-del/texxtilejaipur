'use client';

import React, { useState, useEffect, useMemo, useRef } from 'react';
import { Navbar } from '@/components/Navbar';
import { Footer } from '@/components/Footer';
import { ProductCard } from '@/components/ProductCard';
import { CartSidebar } from '@/components/CartSidebar';
import { CheckoutModal } from '@/components/CheckoutModal';
import { ENABLE_WINTER_EDIT } from '@/components/NewYearCorners';
import { Filter, X, ShieldCheck, Truck, Undo2, Sparkles } from 'lucide-react';

interface Product {
  id: string;
  sku: string;
  name: string;
  description: string;
  price_inr: number;
  category: string;
  images: string[];
  stock: number;
  is_featured?: boolean;
  display_rank?: number;
  created_at?: string;
  details: { material?: string; origin?: string; care?: string };
}

type SortOption = 'featured' | 'price-low-high' | 'price-high-low' | 'newest';

interface CollectionPageClientProps {
  initialProducts: Product[];
  categories: string[];
  saleBanner?: string | null;
  seoDescriptions?: Record<string, string>;
  initialCategory?: string;
}

export const CollectionPageClient: React.FC<CollectionPageClientProps> = ({ initialProducts, categories, saleBanner, seoDescriptions = {}, initialCategory = 'All' }) => {
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [products] = useState<Product[]>(initialProducts);
  
  const [selectedCategory, setSelectedCategory] = useState<string>(initialCategory || 'All');
  const [sortBy, setSortBy] = useState<SortOption>('featured');
  const [isFilterOpen, setIsFilterOpen] = useState(false);
  const [visibleCount, setVisibleCount] = useState<number>(24);
  const [returnProductId, setReturnProductId] = useState<string | null>(null);
  const loadMoreRef = useRef<HTMLDivElement | null>(null);
  const hasRestoredScroll = useRef<boolean>(false);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const cat = params.get('category');
      let savedReturnId: string | null = null;
      try {
        savedReturnId = sessionStorage.getItem('textilejaipur_return_product_id');
      } catch {}

      if (cat) {
        setSelectedCategory(cat);
      } else if (savedReturnId) {
        try {
          const savedCat = sessionStorage.getItem('textilejaipur_collection_cat');
          const savedSort = sessionStorage.getItem('textilejaipur_collection_sort') as SortOption | null;
          if (savedSort) setSortBy(savedSort);
          if (savedCat && savedCat !== 'All') {
            const targetProd = products.find((p) => p.id === savedReturnId);
            if (!targetProd || targetProd.category === savedCat) {
              setSelectedCategory(savedCat);
            }
          }
        } catch {}
      }

      if (savedReturnId) {
        setReturnProductId(savedReturnId);
      }
    }
  }, [products]);

  useEffect(() => {
    try {
      sessionStorage.setItem('textilejaipur_collection_cat', selectedCategory);
      sessionStorage.setItem('textilejaipur_collection_sort', sortBy);
    } catch {}
  }, [selectedCategory, sortBy]);

  // Cart
  const [cartOpen, setCartOpen] = useState(false);

  const filteredAndSortedProducts = useMemo(() => {
    let result = [...products];

    // Filter by Category
    if (selectedCategory !== 'All') {
      result = result.filter(p => p.category.toLowerCase() === selectedCategory.toLowerCase());
    }

    // Sort
    switch (sortBy) {
      case 'price-low-high':
        result.sort((a, b) => a.price_inr - b.price_inr);
        break;
      case 'price-high-low':
        result.sort((a, b) => b.price_inr - a.price_inr);
        break;
      case 'newest':
        result.sort((a, b) => {
           const dateA = a.created_at ? new Date(a.created_at).getTime() : 0;
           const dateB = b.created_at ? new Date(b.created_at).getTime() : 0;
           return dateB - dateA;
        });
        break;
      case 'featured':
      default:
        result.sort((a, b) => (a.display_rank || 999) - (b.display_rank || 999));
        break;
    }

    return result;
  }, [products, selectedCategory, sortBy]);

  // Ensure the clicked product is within the rendered slice and scroll to it
  useEffect(() => {
    if (!returnProductId || hasRestoredScroll.current) return;
    const idx = filteredAndSortedProducts.findIndex((p) => p.id === returnProductId);
    if (idx === -1) return;
    const requiredCount = Math.min(filteredAndSortedProducts.length, Math.max(24, idx + 12));
    if (visibleCount < requiredCount) {
      setVisibleCount(requiredCount);
      return;
    }

    const el = document.getElementById(`product-${returnProductId}`);
    if (el) {
      hasRestoredScroll.current = true;
      el.scrollIntoView({ block: 'center', behavior: 'instant' as ScrollBehavior });
      requestAnimationFrame(() => {
        el.scrollIntoView({ block: 'center', behavior: 'instant' as ScrollBehavior });
      });
      try {
        sessionStorage.removeItem('textilejaipur_return_product_id');
      } catch {}
    }
  }, [returnProductId, filteredAndSortedProducts, visibleCount]);

  useEffect(() => {
    if (visibleCount >= filteredAndSortedProducts.length) return;
    const node = loadMoreRef.current;
    if (!node) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setVisibleCount((prev) => Math.min(prev + 24, filteredAndSortedProducts.length));
        }
      },
      { rootMargin: '1200px' }
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [visibleCount, filteredAndSortedProducts.length]);

  return (
    <main className="min-h-screen bg-[#FDFBF7] selection:bg-brand-200 selection:text-brand-900">
      <Navbar onCartOpen={() => setCartOpen(true)} />
      <CartSidebar 
        isOpen={cartOpen} 
        onClose={() => setCartOpen(false)} 
        onCheckout={() => { setCartOpen(false); setCheckoutOpen(true); }} 
      />
      <CheckoutModal 
        isOpen={checkoutOpen} 
        onClose={() => setCheckoutOpen(false)} 
      />

      <div className="pt-12 md:pt-16 pb-8 md:pb-24 max-w-[1400px] mx-auto px-4 md:px-6">

        {/* Western Editorial New Year Edit Announcement (Static, Zero-Lag) */}
        {ENABLE_WINTER_EDIT && (
          <div className="mb-8 max-w-5xl mx-auto rounded-2xl bg-[#182924] text-[#F6EFE2] border border-[#C6A972]/40 px-6 py-7 md:px-10 md:py-8 text-center relative overflow-hidden">
            <span aria-hidden="true" className="hidden sm:block absolute top-3 left-3 w-5 h-5 border-t border-l border-[#C6A972]/60" />
            <span aria-hidden="true" className="hidden sm:block absolute top-3 right-3 w-5 h-5 border-t border-r border-[#C6A972]/60" />
            <span aria-hidden="true" className="hidden sm:block absolute bottom-3 left-3 w-5 h-5 border-b border-l border-[#C6A972]/60" />
            <span aria-hidden="true" className="hidden sm:block absolute bottom-3 right-3 w-5 h-5 border-b border-r border-[#C6A972]/60" />
            <p className="text-[10px] md:text-[11px] font-semibold uppercase tracking-[0.24em] text-[#C6A972] mb-2">
              ✦ Limited Winter &amp; New Year Edit ✦
            </p>
            <h2 className="text-2xl md:text-3xl font-serif font-medium tracking-wide text-[#FBF7EF]">
              Dressed for Winter Evenings &amp; 2027
            </h2>
            <p className="mt-2.5 text-xs md:text-sm text-[#D8D1C4] max-w-2xl mx-auto leading-relaxed">
              Heirloom hand-embroidered Suzani jackets, plush velvet coats &amp; statement silhouettes crafted in Jaipur. Enjoy complimentary worldwide express shipping and 14-day returns.
            </p>
          </div>
        )}

        {/* Dynamic Sale Banner */}
        {saleBanner && (
          <div className="mb-12 w-full flex justify-center bg-zinc-900 overflow-hidden rounded-xl border border-zinc-800">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img 
              src={saleBanner} 
              alt="Promotional Banner" 
              className="w-full max-h-[500px] object-cover sm:object-contain"
            />
          </div>
        )}

        {/* SEO Category Heading & Description (Always rendered in SSR for Google indexing) */}
        {(() => {
          const descKey = Object.keys(seoDescriptions).find(k => k.toLowerCase() === selectedCategory.toLowerCase());
          const descText = descKey
            ? seoDescriptions[descKey]
            : `Shop authentic hand-embroidered ${selectedCategory === 'All' ? 'Suzani jackets, velvet coats, and boho kimonos' : selectedCategory.toLowerCase()} handcrafted by master artisans in Jaipur, Rajasthan.`;
          const headingText = selectedCategory === 'All'
            ? 'Hand-Embroidered Suzani Jackets & Jaipur Artisan Outerwear'
            : `Hand-Embroidered ${selectedCategory}`;
          return (
            <div className="mb-8 p-6 md:p-8 bg-white border border-brand-100 rounded-2xl shadow-sm text-center max-w-3xl mx-auto animate-fade-in-up">
              <h1 className="text-2xl md:text-3xl font-serif font-bold text-zinc-900 mb-3">{headingText}</h1>
              <p className="text-sm md:text-base text-zinc-600 leading-relaxed font-medium">
                {descText}
              </p>
              <nav aria-label="Category quick links" className="sr-only">
                {categories.filter(c => c !== 'All').map((cat) => (
                  <a key={cat} href={`/collection?category=${encodeURIComponent(cat)}`}>
                    Hand-Embroidered {cat}
                  </a>
                ))}
              </nav>
            </div>
          );
        })()}

        {/* Mobile Top Category Scroller */}
        <div className="lg:hidden mb-6 -mx-4 px-4 overflow-x-auto hide-scrollbar sticky top-[60px] z-30 bg-[#FDFBF7]/95 backdrop-blur-md py-3 border-b border-zinc-200 shadow-sm">
          <div className="flex gap-2">
            {categories.map((cat) => (
              <button
                key={cat}
                onClick={() => setSelectedCategory(cat)}
                className={`whitespace-nowrap px-4 py-2 rounded-full text-sm font-bold border transition-colors shadow-sm ${
                  selectedCategory === cat 
                    ? 'bg-[#1a1464] text-white border-[#1a1464]' 
                    : 'bg-white text-zinc-700 border-zinc-200 hover:border-brand-300'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        {/* Mobile Filter & Sort Top Button */}
        <div className="lg:hidden flex justify-between items-center mb-6">
          <p className="text-zinc-600 text-sm font-bold">{filteredAndSortedProducts.length} Products</p>
          <button 
            className="flex items-center gap-2 bg-white text-zinc-900 shadow-sm px-4 py-2 rounded-lg font-bold text-sm border border-zinc-200 hover:bg-zinc-50 transition-colors"
            onClick={() => setIsFilterOpen(true)}
          >
            <Filter className="h-4 w-4 text-[#1a1464]" />
            Sort & Filter
          </button>
        </div>

        <div className="flex flex-col lg:flex-row gap-10">

          {/* Mobile Filter Modal */}
          {isFilterOpen && (
            <div className="lg:hidden fixed inset-0 z-[100] flex flex-col justify-end bg-black/60 backdrop-blur-sm animate-fade-in">
              <div className="bg-white rounded-t-3xl w-full max-h-[85vh] overflow-y-auto p-6 shadow-2xl animate-fade-in-up">
                <div className="flex items-center justify-between mb-6 sticky top-0 bg-white z-10 pb-2 border-b border-zinc-100">
                  <h3 className="font-serif text-xl font-bold text-zinc-900">Filters & Sort</h3>
                  <button onClick={() => setIsFilterOpen(false)} className="p-2 bg-zinc-100 hover:bg-zinc-200 rounded-full transition-colors">
                    <X className="h-5 w-5 text-zinc-600" />
                  </button>
                </div>
                
                <h3 className="font-bold text-zinc-800 text-sm uppercase tracking-wider mb-4">Categories</h3>
                <div className="space-y-4">
                  {categories.map((cat) => (
                    <label key={cat} className="flex items-center gap-3 cursor-pointer group">
                      <input 
                        type="radio" 
                        name="category-mobile" 
                        checked={selectedCategory === cat}
                        onChange={() => setSelectedCategory(cat)}
                        className="w-5 h-5 text-brand-600 focus:ring-brand-500 border-zinc-300"
                      />
                      <span className={`text-base transition-colors ${selectedCategory === cat ? 'text-brand-700 font-bold' : 'text-zinc-600'}`}>
                        {cat}
                      </span>
                    </label>
                  ))}
                </div>

                <h3 className="font-bold text-zinc-800 text-sm uppercase tracking-wider mt-8 mb-4">Sort By</h3>
                <div className="space-y-4 mb-8">
                  {[
                    { id: 'featured', label: 'Featured' },
                    { id: 'newest', label: 'New Arrivals' },
                    { id: 'price-low-high', label: 'Price: Low to High' },
                    { id: 'price-high-low', label: 'Price: High to Low' },
                  ].map((sort) => (
                    <label key={sort.id} className="flex items-center gap-3 cursor-pointer group">
                      <input 
                        type="radio" 
                        name="sort-mobile" 
                        checked={sortBy === sort.id}
                        onChange={() => setSortBy(sort.id as SortOption)}
                        className="w-5 h-5 text-brand-600 focus:ring-brand-500 border-zinc-300"
                      />
                      <span className={`text-base transition-colors ${sortBy === sort.id ? 'text-brand-700 font-bold' : 'text-zinc-600'}`}>
                        {sort.label}
                      </span>
                    </label>
                  ))}
                </div>
                
                <button 
                  onClick={() => setIsFilterOpen(false)}
                  className="w-full bg-zinc-900 hover:bg-zinc-800 text-white font-bold tracking-widest uppercase py-4 rounded-xl shadow-lg transition-colors"
                >
                  Apply Filters
                </button>
              </div>
            </div>
          )}

          {/* Desktop Sidebar Filters */}
          <div className="hidden lg:block lg:w-64 shrink-0">
            <div className="bg-white border border-zinc-100 shadow-sm p-6 rounded-2xl sticky top-32">
              <div className="flex items-center gap-2 font-bold text-zinc-900 mb-6 font-serif text-lg border-b border-zinc-100 pb-4">
                <Filter className="h-5 w-5 text-brand-600" />
                Refine Search
              </div>
              
              <h3 className="font-bold text-zinc-800 text-sm uppercase tracking-wider mb-4">Categories</h3>
              <div className="space-y-3">
                {categories.map((cat) => (
                  <label key={cat} className="flex items-center gap-3 cursor-pointer group">
                    <input 
                      type="radio" 
                      name="category" 
                      checked={selectedCategory === cat}
                      onChange={() => setSelectedCategory(cat)}
                      className="w-4 h-4 text-brand-600 focus:ring-brand-500 border-zinc-300"
                    />
                    <span className={`text-sm transition-colors ${selectedCategory === cat ? 'text-brand-700 font-bold' : 'text-zinc-600 group-hover:text-zinc-900'}`}>
                      {cat}
                    </span>
                  </label>
                ))}
              </div>

              <h3 className="font-bold text-zinc-800 text-sm uppercase tracking-wider mt-8 mb-4">Sort By</h3>
              <div className="space-y-3">
                {[
                  { id: 'featured', label: 'Featured' },
                  { id: 'newest', label: 'New Arrivals' },
                  { id: 'price-low-high', label: 'Price: Low to High' },
                  { id: 'price-high-low', label: 'Price: High to Low' },
                ].map((sort) => (
                  <label key={sort.id} className="flex items-center gap-3 cursor-pointer group">
                    <input 
                      type="radio" 
                      name="sort" 
                      checked={sortBy === sort.id}
                      onChange={() => setSortBy(sort.id as SortOption)}
                      className="w-4 h-4 text-brand-600 focus:ring-brand-500 border-zinc-300"
                    />
                    <span className={`text-sm transition-colors ${sortBy === sort.id ? 'text-brand-700 font-bold' : 'text-zinc-600 group-hover:text-zinc-900'}`}>
                      {sort.label}
                    </span>
                  </label>
                ))}
              </div>
            </div>
          </div>

          {/* Product Grid */}
          <div className="flex-1 min-h-[100vh]">

            {filteredAndSortedProducts.length > 0 ? (
              <>
                <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-3 gap-x-3 gap-y-6 sm:gap-x-6 sm:gap-y-10">
                  {filteredAndSortedProducts.slice(0, visibleCount).map((product) => (
                    <ProductCard key={product.id} product={product} onCartOpen={() => setCartOpen(true)} />
                  ))}
                </div>
                {visibleCount < filteredAndSortedProducts.length && (
                  <div ref={loadMoreRef} className="h-4 w-full" aria-hidden="true" />
                )}
              </>
            ) : (
              <div className="bg-white border border-zinc-200 rounded-3xl p-12 text-center">
                <p className="text-zinc-500 text-lg mb-4">No products found in this category.</p>
                <button 
                  onClick={() => setSelectedCategory('All')}
                  className="px-6 py-2 bg-zinc-900 text-white rounded-lg font-medium hover:bg-zinc-800 transition-colors"
                >
                  View All Products
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* WHY BUY FROM US - BOTTOM TRUST REINFORCEMENT */}
      <div className="bg-white border-t border-zinc-200 py-16 px-6">
        <div className="max-w-7xl mx-auto">
          <div className="text-center mb-10">
            <h2 className="text-2xl md:text-3xl font-serif font-bold text-zinc-900 mb-3">Why Women Worldwide Choose Us</h2>
            <p className="text-zinc-500 max-w-xl mx-auto">We bring the authentic heritage of Rajasthan directly to your doorstep with zero compromises on quality.</p>
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 max-w-5xl mx-auto">
            <div className="flex flex-col items-center text-center p-6 rounded-2xl bg-brand-50/50 border border-brand-100 hover:shadow-md transition-shadow">
              <div className="h-12 w-12 bg-white rounded-full flex items-center justify-center text-brand-600 shadow-sm mb-4">
                <Truck className="h-6 w-6" />
              </div>
              <h3 className="font-bold text-zinc-900 mb-2">Worldwide Express Shipping</h3>
              <p className="text-sm text-zinc-600">We partner with UPS to deliver your ethnic wear safely and fast, anywhere in the world.</p>
            </div>
            
            <div className="flex flex-col items-center text-center p-6 rounded-2xl bg-amber-50/50 border border-amber-100 hover:shadow-md transition-shadow">
              <div className="h-12 w-12 bg-white rounded-full flex items-center justify-center text-amber-500 shadow-sm mb-4">
                <Sparkles className="h-6 w-6" />
              </div>
              <h3 className="font-bold text-zinc-900 mb-2">Authentic Handcrafted</h3>
              <p className="text-sm text-zinc-600">Every piece is hand-stitched by skilled artisans in Jaipur, preserving centuries of Indian textile heritage.</p>
            </div>

            <div className="flex flex-col items-center text-center p-6 rounded-2xl bg-emerald-50/50 border border-emerald-100 hover:shadow-md transition-shadow">
              <div className="h-12 w-12 bg-white rounded-full flex items-center justify-center text-emerald-600 shadow-sm mb-4">
                <Undo2 className="h-6 w-6" />
              </div>
              <h3 className="font-bold text-zinc-900 mb-2">14-Day Easy Returns</h3>
              <p className="text-sm text-zinc-600">Returns and exchanges accepted within 14 days of delivery for unworn items with original tags attached.</p>
            </div>
          </div>
        </div>
      </div>

      <Footer />
    </main>
  );
}
