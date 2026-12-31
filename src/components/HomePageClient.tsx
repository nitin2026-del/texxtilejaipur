'use client';

import React, { useState, useEffect } from 'react';
import { Navbar } from '@/components/Navbar';
import { Footer } from '@/components/Footer';
import { ProductCard } from '@/components/ProductCard';
import { CartSidebar } from '@/components/CartSidebar';
import { CheckoutModal } from '@/components/CheckoutModal';
import { BottomNav } from '@/components/BottomNav';
import { StoryDrawer } from '@/components/StoryDrawer';
import { ShopByCategoryCarousel } from '@/components/ShopByCategoryCarousel';
import { Search, Sparkles, Filter, ShieldCheck, Truck, Clock, BookOpen, Video, Globe, Award, Star, Lock, Palette, FileText, Scissors, MessageCircle } from 'lucide-react';
import { useCart } from '@/context/CartContext';
import { getOptimizedUrl } from '@/utils/imageUtils';

interface Product {
  id: string;
  slug?: string;
  sku: string;
  name: string;
  description: string;
  price_inr: number;
  category: string;
  images: string[];
  stock: number;
  is_featured?: boolean;
  display_rank?: number;
  details: { material?: string; origin?: string; care?: string; isBestseller?: boolean };
}

interface Category {
  id: string;
  name: string;
  parent_id: string | null;
  display_order: number | null;
}

interface HomePageClientProps {
  products: Product[];
  dbCategories: Category[];
}

export function HomePageClient({ products, dbCategories }: HomePageClientProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedMainCategory, setSelectedMainCategory] = useState('All');
  const [selectedSubCategory, setSelectedSubCategory] = useState('All');
  
  // Pagination State
  const [categoryTiers, setCategoryTiers] = useState<Record<string, number>>({});
  
  // Modal states
  const [cartOpen, setCartOpen] = useState(false);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [storyOpen, setStoryOpen] = useState(false);
  const [paymentCancelled, setPaymentCancelled] = useState(false);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('payment') === 'cancelled') {
        setPaymentCancelled(true);
      }
    }
  }, []);

  useEffect(() => {
    const handleCategorySelect = (e: Event) => {
      const customEvent = e as CustomEvent;
      setSelectedMainCategory(customEvent.detail);
      setSelectedSubCategory('All');
    };
    
    window.addEventListener('selectCategory', handleCategorySelect);

    return () => {
      window.removeEventListener('selectCategory', handleCategorySelect);
    };
  }, []);

  // Filter products based on category and search term
  const filteredProducts = products.filter((prod) => {
    // Determine active category for filtering
    const activeCategory = selectedSubCategory !== 'All' ? selectedSubCategory : selectedMainCategory;
    
    let matchesCategory = false;
    if (activeCategory === 'All') {
      matchesCategory = true;
    } else {
      // Find the category object for the active category
      const catObj = dbCategories.find(c => c.name === activeCategory);
      if (catObj) {
        // If it's a main category, get all its subcategories
        const subCats = dbCategories.filter(c => c.parent_id === catObj.id).map(c => c.name);
        matchesCategory = prod.category === activeCategory || subCats.includes(prod.category);
      } else {
        // Fallback if category object not found
        matchesCategory = prod.category === activeCategory;
      }
    }

    const matchesSearch = 
      (prod.name || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
      (prod.description || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
      (prod.sku || '').toLowerCase().includes(searchTerm.toLowerCase());
      
    return matchesCategory && matchesSearch;
  });

  const mainCategories = dbCategories.filter(c => !c.parent_id).map(c => c.name);
  const displayMainCategories = mainCategories.length > 0 
    ? mainCategories 
    : Array.from(new Set(products.map(p => p.category))).filter(c => c !== 'All');
  
  const activeMainCatObj = dbCategories.find(c => c.name === selectedMainCategory);
  const currentSubCategories = activeMainCatObj ? dbCategories.filter(c => c.parent_id === activeMainCatObj.id).map(c => c.name) : [];

  // Reset display tiers when category changes
  useEffect(() => {
    setCategoryTiers({});
  }, [selectedMainCategory, selectedSubCategory]);

  const handleLoadMore = (categoryName: string, e: React.MouseEvent<HTMLButtonElement>) => {
    // Blur the button so that if it gets unmounted, the browser doesn't auto-scroll to the next focusable element
    e.currentTarget.blur();
    
    // Track current scroll position
    const containerId = `carousel-${categoryName.replace(/\s+/g, '-')}`;
    const container = document.getElementById(containerId);
    const scrollPos = container ? container.scrollLeft : 0;
    
    setCategoryTiers(prev => ({
      ...prev,
      [categoryName]: (prev[categoryName] || 1) + 1
    }));

    // Force restore scroll position after DOM update to completely prevent snap-jumping
    if (container) {
      setTimeout(() => {
        container.scrollLeft = scrollPos;
      }, 50);
    }
  };

  // Determine which categories to render sections for
  const categoriesToRender = selectedMainCategory === 'All' 
    ? displayMainCategories 
    : [selectedSubCategory !== 'All' ? selectedSubCategory : selectedMainCategory];

  return (
    <main className="min-h-screen text-zinc-900 pb-16 bg-[#FDFBF7]">
      {/* Navigation */}
      <Navbar onCartOpen={() => setCartOpen(true)} />

      {/* Payment Cancelled Recovery Banner */}
      {paymentCancelled && (
        <div className="bg-amber-50 border-b border-amber-200 px-4 py-3 text-amber-900 sticky top-[84px] sm:top-[92px] z-30 shadow-md">
          <div className="max-w-4xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-3 text-xs sm:text-sm">
            <div className="flex items-center gap-2">
              <span className="text-base">⚠️</span>
              <span><strong>Payment was not completed.</strong> Card issue or need assistance? We are here to help!</span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                onClick={() => setCheckoutOpen(true)}
                className="px-3 py-1.5 bg-amber-600 hover:bg-amber-700 text-white font-bold rounded-md shadow-sm transition-colors text-xs"
              >
                Retry Checkout
              </button>
              <a
                href="https://wa.me/919461858955?text=Hi%2C%20I%20had%20trouble%20with%20my%20payment%20on%20Textile%20Jaipur"
                target="_blank"
                rel="noopener noreferrer"
                className="px-3 py-1.5 bg-green-600 hover:bg-green-700 text-white font-bold rounded-md shadow-sm transition-colors text-xs"
              >
                WhatsApp Help
              </a>
              <button
                onClick={() => setPaymentCancelled(false)}
                className="text-amber-700 hover:text-amber-900 px-2 py-1 text-xs"
                aria-label="Dismiss"
              >
                ✕
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Hero Section */}
      <section className="relative w-full h-[72vh] sm:h-screen min-h-[500px] sm:min-h-[700px] flex flex-col justify-end sm:justify-center overflow-hidden">
        {/* Background — CSS bg-image loads more reliably on mobile than img tag */}
        <div
          className="absolute inset-0 z-0 animate-slow-zoom"
          style={{
            backgroundColor: '#2C1810',
            backgroundImage: 'url(https://images.unsplash.com/photo-1610030469983-98e550d615ef?q=75&w=800&auto=format&fit=crop)',
            backgroundSize: 'cover',
            backgroundPosition: 'top center',
          }}
        >
          <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/25 to-transparent" />
        </div>

        <div className="relative z-10 w-full h-full flex flex-col justify-between px-5 sm:px-12 md:px-24 max-w-7xl mx-auto pt-20 pb-10 sm:pb-0 sm:pt-28 animate-slide-up">
          
          {/* Brand logo — visible in upper area on mobile, properly below navbar */}
          <div className="flex flex-col items-center justify-center flex-1 sm:hidden">
            <div className="flex flex-col items-center gap-3">
              <img
                src="/icon.png"
                alt="Textile Jaipur"
                className="h-24 w-24 rounded-2xl shadow-2xl border-2 border-white/30 object-cover"
              />
              <div className="text-center">
                <p className="text-white font-serif text-3xl font-bold tracking-wider drop-shadow-lg">TEXTILE</p>
                <p className="text-brand-300 text-sm font-bold tracking-[0.4em] uppercase mt-0.5">JAIPUR</p>
              </div>
            </div>
          </div>

          {/* Bottom content — headline & CTA */}
          <div className="space-y-3 sm:space-y-6 sm:mt-0">
            <h1 className="text-[2.6rem] sm:text-7xl md:text-8xl lg:text-[100px] font-serif font-medium tracking-tight leading-[1.05] text-white drop-shadow-2xl max-w-4xl">
              <span className="block text-[11px] sm:text-xs font-sans font-bold uppercase tracking-[0.28em] text-brand-300 mb-2 sm:mb-3">
                Hand-Embroidered Suzani Jackets &amp; Jaipur Artisan Outerwear
              </span>
              Modern <br />
              <span className="font-light italic text-brand-200">Bohemian</span> Luxe.
            </h1>
            
            <p className="text-white/80 text-xs sm:text-lg max-w-xs sm:max-w-xl leading-relaxed font-medium drop-shadow-lg border-l-2 border-brand-400 pl-3 sm:pl-4">
              Handcrafted by master artisans in Jaipur for 400+ years. Delivered anywhere in the world — fully tracked &amp; guaranteed.
            </p>

            <div className="flex flex-col sm:flex-row items-start gap-3 sm:gap-6 pt-1">
              <a href="#categories" className="px-8 py-3 sm:px-10 sm:py-4 bg-white text-zinc-950 hover:bg-brand-50 text-xs sm:text-sm font-bold tracking-[0.2em] uppercase transition-all duration-300 shadow-xl">
                Explore Collection
              </a>
              <div className="flex items-center justify-center gap-2 text-xs md:text-sm font-medium text-white/90">
                <ShieldCheck className="h-4 w-4" />
                <span>Secure Payments &bull; Artisanal Quality &bull; Fast UPS Express</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Infinite Scrolling Marquee */}
      <div className="w-full bg-zinc-950 text-white overflow-hidden py-3 border-y border-zinc-800 relative z-20">
        <div className="whitespace-nowrap flex animate-marquee items-center text-xs font-bold tracking-widest uppercase opacity-90">
          <span className="mx-8">✦ FAST UPS EXPRESS WORLDWIDE</span>
          <span className="mx-8">✦ HANDCRAFTED IN JAIPUR</span>
          <span className="mx-8">✦ 100% HANDCRAFTED ART</span>
          <span className="mx-8">✦ TRUSTED BY 3,200+ BUYERS</span>
          <span className="mx-8">✦ WE SHIP TO EVERY COUNTRY</span>
          <span className="mx-8">✦ SECURE PAYPAL CHECKOUT</span>
          <span className="mx-8">✦ 400+ YEARS OF CRAFT HERITAGE</span>
          <span className="mx-8">✦ FAST UPS EXPRESS WORLDWIDE</span>
          <span className="mx-8">✦ HANDCRAFTED IN JAIPUR</span>
          <span className="mx-8">✦ 100% HANDCRAFTED ART</span>
          <span className="mx-8">✦ TRUSTED BY 3,200+ BUYERS</span>
          <span className="mx-8">✦ WE SHIP TO EVERY COUNTRY</span>
        </div>
      </div>



      {/* Shop by Category — 3-Card Coverflow Carousel */}
      <ShopByCategoryCarousel
        products={products}
        dbCategories={dbCategories}
        orderedCategoryNames={categoriesToRender}
      />

      {/* Story Banner */}
      <section className="px-4 sm:px-6 md:px-8 max-w-7xl mx-auto py-12 md:py-20 cursor-pointer" onClick={() => setStoryOpen(true)}>
        <div className="relative w-full rounded-[2rem] overflow-hidden bg-zinc-950 group shadow-2xl shadow-zinc-900/10">
          {/* Background Images / Textures */}
          <div className="absolute inset-0">
            <div 
              className="absolute inset-0 opacity-[0.15] bg-cover bg-center transition-transform duration-1000 group-hover:scale-105" 
              style={{ backgroundImage: `url('${products.length > 0 ? getOptimizedUrl(products[0]?.images?.[0] || '', 1200) : '/heritage_craft.png'}')` }}
            />
            <div className="absolute inset-0 bg-gradient-to-r from-zinc-950 via-zinc-950/95 to-zinc-900/60" />
            <div className="absolute inset-0 bg-gradient-to-t from-zinc-950/80 via-transparent to-transparent" />
          </div>

          <div className="relative z-10 flex flex-col lg:flex-row items-center justify-between">
            {/* Content Side */}
            <div className="p-8 md:p-14 lg:p-20 flex-1 max-w-3xl">
              <div className="inline-flex items-center gap-3 px-4 py-2 rounded-full border border-brand-500/30 bg-brand-500/10 text-brand-300 text-xs font-bold uppercase tracking-[0.2em] mb-8 backdrop-blur-sm">
                <Sparkles className="h-4 w-4" /> Discover Our Roots
              </div>
              
              <h2 className="text-4xl md:text-5xl lg:text-[4rem] font-serif font-bold text-white mb-6 leading-[1.1]">
                The Heart Behind <br />
                <span className="text-transparent bg-clip-text bg-gradient-to-r from-brand-300 to-brand-500 italic font-medium">Textile Jaipur</span>
              </h2>
              
              <p className="text-zinc-300 md:text-lg leading-relaxed max-w-xl mb-10 opacity-90">
                From a dream at 21 to earning the trust of buyers worldwide. See how we preserve India's textile traditions alongside 60+ skilled artisans.
              </p>
              
              <div className="flex items-center gap-6">
                <button className="relative overflow-hidden inline-flex items-center gap-3 px-8 py-4 bg-brand-600 text-white rounded-full font-bold transition-all duration-300 group-hover:bg-brand-500 shadow-xl shadow-brand-900/20">
                  <span className="relative z-10 flex items-center gap-2">
                    <BookOpen className="h-5 w-5" /> Read Our Story
                  </span>
                </button>
                <div className="hidden sm:flex items-center gap-3 text-zinc-500 text-sm font-semibold tracking-widest uppercase">
                  <div className="w-12 h-px bg-zinc-700" />
                  Est. Jaipur
                </div>
              </div>
            </div>

            {/* Visual Side - Only visible on lg+ */}
            <div className="w-full lg:w-[45%] h-[400px] lg:h-[500px] relative hidden lg:block overflow-hidden">
               <div className="absolute inset-0 bg-gradient-to-l from-transparent via-zinc-950/40 to-zinc-950 z-20 pointer-events-none" />
               
               {products.length >= 3 ? (
                 <div className="absolute inset-0 grid grid-cols-2 gap-4 p-4 transform rotate-6 scale-125 group-hover:rotate-2 transition-transform duration-1000 z-10 opacity-80 group-hover:opacity-100">
                    <img 
                      src={getOptimizedUrl(products[0]?.images?.[0] || '', 600)} 
                      alt={products[0]?.name}
                      loading="lazy"
                      decoding="async"
                      className="w-full h-[110%] object-cover rounded-3xl shadow-[0_20px_50px_rgba(0,0,0,0.8)] -translate-y-8" 
                    />
                    <div className="flex flex-col gap-4">
                      <img 
                        src={getOptimizedUrl(products[1]?.images?.[0] || '', 400)} 
                        alt={products[1]?.name}
                        loading="lazy"
                        decoding="async"
                        className="w-full h-[60%] object-cover rounded-3xl shadow-[0_20px_50px_rgba(0,0,0,0.8)] translate-y-4" 
                      />
                      <img 
                        src={getOptimizedUrl(products[2]?.images?.[0] || '', 400)} 
                        alt={products[2]?.name}
                        loading="lazy"
                        decoding="async"
                        className="w-full h-[40%] object-cover rounded-3xl shadow-[0_20px_50px_rgba(0,0,0,0.8)] translate-y-8" 
                      />
                    </div>
                 </div>
               ) : (
                 <img 
                   src="/heritage_craft.png" 
                   alt="Textile Jaipur Artisans" 
                   loading="lazy"
                   decoding="async"
                   className="w-full h-full object-cover transition-transform duration-1000 group-hover:scale-105"
                 />
               )}
            </div>
          </div>
        </div>
      </section>



      {/* New Arrivals Section */}
      <section id="new-arrivals" className="px-6 sm:px-12 max-w-[1600px] mx-auto pt-24 pb-12">
        <div className="flex items-end justify-between mb-12 border-b border-zinc-200 pb-6">
          <div>
            <h3 className="text-4xl font-serif text-zinc-900">The Latest Edit</h3>
            <p className="text-xs text-zinc-500 tracking-widest mt-2 uppercase font-bold">New Discoveries from our Artisans</p>
          </div>
          <a href="#categories" className="text-xs font-bold text-brand-700 hover:text-brand-900 transition-colors uppercase tracking-wider">
            View All
          </a>
        </div>
        
        {products.length > 0 && (
          <div className="flex gap-6 overflow-x-auto pb-8 custom-scrollbar [overflow-anchor:none]">
            {(products.filter(p => p.is_featured).length > 0
              ? products.filter(p => p.is_featured)
              : products
            ).slice(0, 4).map((prod) => (
              <div key={prod.id} className="w-[280px] sm:w-[320px] shrink-0">
                <ProductCard product={prod} onCartOpen={() => setCartOpen(true)} />
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Catalog & Filter Section */}
      <section id="categories" className="w-full bg-white border-t border-zinc-200 py-20 mt-8 shadow-sm">
        <div className="px-6 max-w-7xl mx-auto space-y-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 border-b border-zinc-200 pb-8 mb-8">
            <div className="max-w-xl">
              <h3 className="text-4xl sm:text-5xl font-serif text-zinc-900 mb-3 font-bold">Shop by Category</h3>
              <p className="text-brand-700 text-xs font-bold tracking-[0.2em] uppercase leading-relaxed">
                Explore our curated selection of heritage textiles
              </p>
            </div>
          
          <div className="w-full md:w-72 shrink-0">
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400">
                <Search className="h-4 w-4" />
              </span>
              <input
                type="text"
                placeholder="Search Suzani, Maxi Dresses, Silk..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full bg-white border border-zinc-300 rounded-full py-2.5 pl-10 pr-4 text-xs text-zinc-900 placeholder-zinc-400 focus:outline-none focus:border-brand-600 focus:ring-1 focus:ring-brand-600 transition-colors shadow-sm"
              />
            </div>
          </div>
        </div>

        {/* Subcategories Filter Strip */}
        {currentSubCategories.length > 0 && (
          <div className="mt-8 flex flex-wrap gap-2 items-center justify-center border-t border-zinc-200 pt-8 animate-fade-in">
            <button
              onClick={() => setSelectedSubCategory('All')}
              className={`px-3 py-1.5 rounded-md text-[10px] font-bold tracking-wider transition-all duration-250 uppercase ${
                selectedSubCategory === 'All'
                  ? 'bg-zinc-100 text-zinc-900'
                  : 'bg-transparent text-zinc-500 hover:text-zinc-800'
              }`}
            >
              All {selectedMainCategory}
            </button>
            {currentSubCategories.map((subCat) => (
              <button
                key={subCat}
                onClick={() => setSelectedSubCategory(subCat)}
                className={`px-3 py-1.5 rounded-md text-[10px] font-bold tracking-wider transition-all duration-250 uppercase ${
                  selectedSubCategory === subCat
                    ? 'bg-zinc-100 text-zinc-900'
                    : 'bg-transparent text-zinc-500 hover:text-zinc-800'
                }`}
              >
                {subCat}
              </button>
            ))}
          </div>
        )}

        {/* Stacked Categories Grid */}
        {filteredProducts.length === 0 ? (
          <div className="text-center py-32 bg-[#FDFBF7] border border-zinc-200 p-8">
            <Filter className="h-12 w-12 text-zinc-300 mx-auto mb-4 stroke-[1.5]" />
            <p className="text-lg font-serif font-bold text-zinc-900">No products found</p>
            <p className="text-sm text-zinc-500 mt-2 font-medium tracking-wide">Try adjusting your category or search terms.</p>
          </div>
        ) : (
          <div className="space-y-24">
            {categoriesToRender.map((catName) => {
              // 1. Get products for this category
              const isMainCat = dbCategories.find(c => c.name === catName && !c.parent_id);
              const subCats = isMainCat ? dbCategories.filter(c => c.parent_id === isMainCat.id).map(c => c.name) : [];
              const catProducts = filteredProducts.filter(p => p.category === catName || subCats.includes(p.category));
              
              if (catProducts.length === 0) return null;

              // 2. Apply pagination logic for THIS category
              const currentTier = categoryTiers[catName] || 1;
              const visibleCatProducts = catProducts.slice(0, currentTier * 12);

              const hasMoreProducts = visibleCatProducts.length < catProducts.length;

              return (
                <div key={catName} className="space-y-8">
                  {/* Category Header */}
                  <div className="flex items-center gap-4 border-b border-zinc-200 pb-2">
                    <h4 className="text-3xl font-serif text-zinc-900">{catName}</h4>
                    <span className="text-xs text-zinc-500 font-medium tracking-widest uppercase">{catProducts.length} items</span>
                  </div>

                  {/* Horizontal Scrolling Carousel */}
                  <div id={`carousel-${catName.replace(/\s+/g, '-')}`} className="flex gap-6 overflow-x-auto pb-8 pt-4 custom-scrollbar [overflow-anchor:none]">
                    {visibleCatProducts.map((prod) => (
                      <div key={prod.id} className="w-[280px] sm:w-[320px] shrink-0">
                        <ProductCard product={prod} onCartOpen={() => setCartOpen(true)} />
                      </div>
                    ))}
                    
                    {/* Load More Button at the end of carousel */}
                    {hasMoreProducts && (
                      <div key={`load-more-${catName}-${currentTier}`} className="w-[280px] sm:w-[320px] shrink-0 flex items-center justify-center">
                        <button
                          onClick={(e) => handleLoadMore(catName, e)}
                          className="px-8 py-6 border border-zinc-900 text-zinc-900 font-bold tracking-widest uppercase text-xs hover:bg-zinc-900 hover:text-white transition-all duration-300 shadow-sm hover:shadow-xl flex flex-col items-center gap-2"
                        >
                          <span>View More</span>
                          <span className="text-[10px] text-zinc-500">{catProducts.length - visibleCatProducts.length} more items</span>
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
        </div>
      </section>

      {/* Editorial Heritage Section */}
      <section className="px-6 sm:px-12 max-w-[1600px] mx-auto py-24 my-12 border-y border-zinc-200 bg-[#FDFBF7]">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-16 items-center">
          <div className="order-2 lg:order-1 space-y-8 max-w-xl pl-0 lg:pl-12">
            <h3 className="text-4xl sm:text-5xl font-serif text-zinc-900 leading-[1.1]">
              The Art of <br />
              <span className="italic font-light text-brand-700">Slow Fashion.</span>
            </h3>
            <p className="text-zinc-600 leading-loose text-lg font-medium">
              We collaborate exclusively with heritage artisans across rural Rajasthan to preserve techniques that have been passed down for centuries. From intricate block-printing to exquisite Suzani embroidery, every thread tells a story of cultural mastery.
            </p>
            <div className="pt-4">
              <a href="#categories" className="text-sm font-bold tracking-[0.2em] uppercase text-zinc-900 border-b border-zinc-900 pb-1 hover:text-brand-700 hover:border-brand-700 transition-colors">
                Discover The Craft
              </a>
            </div>
          </div>
          <div className="order-1 lg:order-2">
            <div className="aspect-[4/3] overflow-hidden bg-zinc-100">
              <img 
                src="/heritage_craft.png" 
                alt="Jaipur Artisan Craft"
                loading="lazy"
                decoding="async"
                className="w-full h-full object-cover hover:scale-105 transition-transform duration-1000"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Trust & Craftsmanship Info Grid */}
      <section className="px-6 max-w-7xl mx-auto pt-24 pb-12">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 p-10 rounded-2xl bg-[#FDFBF7] border border-[#E5DFD3] shadow-sm">
          <div className="space-y-3">
            <Truck className="h-10 w-10 text-[#6B2A2A] mb-3" />
            <h4 className="text-xl font-serif text-zinc-900 font-medium tracking-wide">Worldwide UPS Shipping</h4>
            <p className="text-sm text-zinc-600 leading-relaxed font-medium">
              We manage all port tariffs, customs clearances, and international logistic flows. Seamlessly shipped to any country in the world with full tracking and care.
            </p>
          </div>
          <div className="space-y-3 border-t md:border-t-0 md:border-l border-[#E5DFD3] pt-6 md:pt-0 md:pl-10">
            <ShieldCheck className="h-10 w-10 text-[#6B2A2A] mb-3" />
            <h4 className="text-xl font-serif text-zinc-900 font-medium tracking-wide">Secure Export Quality</h4>
            <p className="text-sm text-zinc-600 leading-relaxed font-medium">
              Every garment reflects flawless craftsmanship. Hand-checked for international quality standards before export from our Jaipur artisan center.
            </p>
          </div>
          <div className="space-y-3 border-t md:border-t-0 md:border-l border-[#E5DFD3] pt-6 md:pt-0 md:pl-10">
            <Sparkles className="h-10 w-10 text-[#6B2A2A] mb-3" />
            <h4 className="text-xl font-serif text-zinc-900 font-medium tracking-wide">Wholesale & Boutique</h4>
            <p className="text-sm text-zinc-600 leading-relaxed font-medium">
              Contact our wholesale desk for catalogs, custom sizing, or low MOQ arrangements tailored perfectly to your international boutique.
            </p>
          </div>
        </div>
      </section>

      {/* Instagram Strip */}
      <section className="w-full bg-gradient-to-r from-[#FDF8F9] via-[#FEF5ED] to-[#FDF8F9] py-16 border-t border-zinc-100">
        <div className="max-w-7xl mx-auto px-6 text-center mb-10">
          <h3 className="text-3xl sm:text-4xl font-bold text-[#1a202c] mb-3">Follow Us on Instagram</h3>
          <div className="flex items-center justify-center gap-2 mb-2">
            <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className="text-[#E1306C]">
              <rect width="20" height="20" x="2" y="2" rx="5" ry="5"/>
              <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z"/>
              <line x1="17.5" x2="17.51" y1="6.5" y2="6.5"/>
            </svg>
            <a href="https://instagram.com/textileofjaipur" target="_blank" rel="noopener noreferrer" className="text-[#E1306C] font-bold text-lg hover:underline decoration-2 underline-offset-4">
              @textileofjaipur
            </a>
          </div>
          <p className="text-sm font-semibold text-zinc-500 uppercase tracking-widest">Join over 3,000+ followers</p>
        </div>

        {/* Image Strip */}
        <div className="max-w-[1600px] mx-auto px-4 overflow-hidden mb-12">
          <div className="flex gap-4 justify-center flex-wrap sm:flex-nowrap">
            {products.slice(0, 6).map((prod, idx) => (
              <a 
                key={idx} 
                href="https://instagram.com/textileofjaipur" 
                target="_blank" 
                rel="noopener noreferrer"
                className="relative group w-[45%] sm:w-[16%] aspect-square rounded-2xl overflow-hidden bg-white shadow-sm border border-zinc-100 block shrink-0"
              >
                <img 
                  src={getOptimizedUrl(prod.images?.[0], 400)} 
                  alt="Instagram Post" 
                  loading="lazy"
                  decoding="async"
                  className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-700"
                />
                <div className="absolute inset-0 bg-black/0 group-hover:bg-black/40 transition-colors duration-300 flex items-center justify-center">
                  <svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="opacity-0 group-hover:opacity-100 transition-opacity duration-300 scale-75 group-hover:scale-100 transform">
                    <rect width="20" height="20" x="2" y="2" rx="5" ry="5"/>
                    <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z"/>
                    <line x1="17.5" x2="17.51" y1="6.5" y2="6.5"/>
                  </svg>
                </div>
              </a>
            ))}
          </div>
        </div>

        <div className="flex justify-center">
          <a 
            href="https://instagram.com/textileofjaipur" 
            target="_blank" 
            rel="noopener noreferrer"
            className="flex items-center gap-2 px-8 py-4 rounded-xl text-white font-bold tracking-wide shadow-lg hover:shadow-xl hover:-translate-y-0.5 transition-all duration-300 bg-gradient-to-r from-[#833AB4] via-[#FD1D1D] to-[#F56040]"
          >
            <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <rect width="20" height="20" x="2" y="2" rx="5" ry="5"/>
              <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z"/>
              <line x1="17.5" x2="17.51" y1="6.5" y2="6.5"/>
            </svg>
            Follow @textileofjaipur
          </a>
        </div>
      </section>

      {/* Press Mentions & Trust Stats */}
      <section className="w-full bg-zinc-950 py-16 relative overflow-hidden">
        {/* Subtle decorative background */}
        <div className="absolute inset-0 opacity-[0.03] bg-[url('/heritage_craft.png')] bg-repeat mix-blend-overlay" />
        <div className="absolute top-0 left-0 w-full h-px bg-gradient-to-r from-transparent via-brand-500/30 to-transparent" />
        <div className="absolute bottom-0 left-0 w-full h-px bg-gradient-to-r from-transparent via-brand-500/30 to-transparent" />
        
        <div className="px-6 max-w-7xl mx-auto relative z-10">
          <div className="flex items-center justify-center gap-4 mb-12">
             <div className="h-px w-12 bg-zinc-800" />
             <p className="text-center text-brand-300 text-xs font-bold tracking-[0.3em] uppercase">Trusted Globally</p>
             <div className="h-px w-12 bg-zinc-800" />
          </div>
          
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 md:gap-8 mb-4">
            {[
              { number: '3,200+', label: 'Happy Customers', icon: Globe },
              { number: '400+', label: 'Years of Craft Heritage', icon: Award },
              { number: '4.9★', label: 'Average Rating', icon: Star },
              { number: '14-Day', label: 'Easy Returns', icon: ShieldCheck },
            ].map((stat, i) => (
              <div key={stat.label} className="group flex flex-col items-center text-center p-6 bg-gradient-to-b from-zinc-900 to-zinc-900/50 rounded-2xl border border-zinc-800/50 hover:border-brand-500/30 transition-colors duration-500 hover:shadow-[0_0_30px_-10px_rgba(182,128,91,0.2)]">
                <div className="h-12 w-12 rounded-full bg-brand-500/10 flex items-center justify-center mb-4 group-hover:scale-110 transition-transform duration-500">
                  <stat.icon className="h-6 w-6 text-brand-400" strokeWidth={1.5} />
                </div>
                <span className="text-3xl font-serif font-bold text-white mb-1 group-hover:text-brand-300 transition-colors">{stat.number}</span>
                <span className="text-xs text-zinc-400 font-medium uppercase tracking-wider">{stat.label}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Why Buy From Us Section */}
      <section className="w-full bg-[#FDFBF7] border-b border-zinc-200 py-24 relative">
        {/* Decorative elements */}
        <div className="absolute top-0 left-0 w-64 h-64 bg-brand-100 rounded-full mix-blend-multiply filter blur-3xl opacity-30 pointer-events-none" />
        <div className="absolute bottom-0 right-0 w-64 h-64 bg-zinc-200 rounded-full mix-blend-multiply filter blur-3xl opacity-30 pointer-events-none" />
        
        <div className="px-6 max-w-7xl mx-auto relative z-10">
          <div className="text-center mb-16 max-w-2xl mx-auto">
            <h2 className="text-4xl md:text-5xl font-serif text-zinc-900 mb-6 leading-tight">Why Buyers Across the World Choose Us</h2>
            <p className="text-base text-zinc-500 font-medium leading-relaxed">Trusted by boutiques, stylists, and individual shoppers in 30+ countries since 2015. We bring the authentic craft of Jaipur directly to your doorstep.</p>
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 lg:gap-8">
            {[
              { icon: Truck, title: 'UPS Express Worldwide', desc: 'Fast, fully tracked delivery to every country on the globe. Full tracking number provided on dispatch.' },
              { icon: Lock, title: 'Secure Payments', desc: 'Pay by Visa, Mastercard, Amex or PayPal. All transactions are 256-bit SSL encrypted and PayPal buyer-protected.' },
              { icon: Palette, title: '14-Day Easy Returns', desc: 'Shop with confidence. Unworn items with original tags can be returned or exchanged within 14 days of delivery.' },
              { icon: FileText, title: 'Customs & Duties Handled', desc: 'Confused about import taxes? Don\'t be. We manage all export paperwork. You receive the package — we handle the rest.' },
              { icon: Scissors, title: '100% Genuinely Handcrafted', desc: 'Every product is hand-stitched, hand-embroidered, or hand-block-printed by certified artisans in Jaipur, Rajasthan.' },
              { icon: MessageCircle, title: 'Real Customer Support', desc: 'Questions before you buy? Email or WhatsApp us. We reply within 4 hours — in English, Hindi and Spanish.' },
            ].map((item) => (
              <div key={item.title} className="group bg-white rounded-3xl p-8 shadow-sm border border-zinc-100 hover:shadow-xl hover:-translate-y-1 transition-all duration-300">
                <div className="h-14 w-14 rounded-2xl bg-brand-50 border border-brand-100 flex items-center justify-center mb-6 group-hover:bg-brand-600 transition-colors duration-300">
                  <item.icon className="h-7 w-7 text-brand-700 group-hover:text-white transition-colors duration-300" strokeWidth={1.5} />
                </div>
                <h3 className="text-lg font-bold text-zinc-900 mb-3 font-serif group-hover:text-brand-700 transition-colors">{item.title}</h3>
                <p className="text-sm text-zinc-500 leading-relaxed">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* SEO Editorial Guide & Internal Category Links for Google Search & AI Overviews */}
      <section className="w-full bg-white border-b border-zinc-200 py-16">
        <div className="px-6 max-w-7xl mx-auto">
          <div className="max-w-3xl mb-10">
            <h2 className="text-2xl md:text-3xl font-serif font-bold text-zinc-900 mb-3">
              Hand-Embroidered Suzani Jackets &amp; Artisan Outerwear from Jaipur
            </h2>
            <p className="text-sm text-zinc-600 leading-relaxed">
              Textile Jaipur specializes in handcrafted, slow-fashion embroidered jackets and bohemian outerwear made by master craftspeople and family workshops in Jaipur, Rajasthan. Every piece blends centuries-old Suzani chain-stitch needlework (`aari` and `resham` embroidery) with contemporary wearable silhouettes.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-10">
            <div className="p-6 rounded-2xl bg-[#FDFBF7] border border-zinc-200/80">
              <h3 className="text-base font-serif font-bold text-zinc-900 mb-2">
                <a href="/collections/cotton-jackets" className="hover:text-brand-700 transition-colors">
                  Suzani &amp; Cotton Artisan Jackets →
                </a>
              </h3>
              <p className="text-xs text-zinc-600 leading-relaxed">
                Hand-embroidered cotton twill, quilted handloom, and TNT Suzani jackets featuring vibrant floral, pomegranate, and geometric motifs for lightweight, boho-chic layering.
              </p>
            </div>
            <div className="p-6 rounded-2xl bg-[#FDFBF7] border border-zinc-200/80">
              <h3 className="text-base font-serif font-bold text-zinc-900 mb-2">
                <a href="/collections/velvet-jackets" className="hover:text-brand-700 transition-colors">
                  Velvet &amp; Festive Embroidered Jackets →
                </a>
              </h3>
              <p className="text-xs text-zinc-600 leading-relaxed">
                Plush and stone-washed velvet Suzani jackets detailed with dense chain-stitch floral needlework, botanical borders, and soft cotton lining for statement evening and winter wear.
              </p>
            </div>
            <div className="p-6 rounded-2xl bg-[#FDFBF7] border border-zinc-200/80">
              <h3 className="text-base font-serif font-bold text-zinc-900 mb-2">
                <a href="/collections/velvet-short-kimono" className="hover:text-brand-700 transition-colors">
                  Embroidered Kimonos &amp; Corduroy Coats →
                </a>
              </h3>
              <p className="text-xs text-zinc-600 leading-relaxed">
                Relaxed open-front short and long Suzani kimonos, ribbed corduroy embroidered jackets, and sleeveless velvet vests crafted in limited editions in Jaipur.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2 pt-2">
            {[
              { href: '/collections/embroidered-jackets', label: 'All Embroidered Jackets' },
              { href: '/collections/suzani-jackets', label: 'Suzani Embroidered Jackets' },
              { href: '/collections/velvet-jackets', label: 'Velvet Suzani Jackets' },
              { href: '/collections/cotton-jackets', label: 'Cotton Suzani Jackets' },
              { href: '/collections/tnt-suzani-jacket', label: 'TNT Suzani Jackets' },
              { href: '/collections/corduroy-jacket', label: 'Corduroy Embroidered Jackets' },
              { href: '/collections/velvet-short-kimono', label: 'Velvet Short Kimonos' },
              { href: '/collections/velvet-long-suzani-kimono', label: 'Velvet Long Kimonos' },
              { href: '/collections/cotton-long-suzani-kimono', label: 'Cotton Long Kimonos' },
              { href: '/collections/cotton-suzani-dress', label: 'Cotton Suzani Dresses' },
              { href: '/collections/velvet-vest', label: 'Velvet Embroidered Vests' },
              { href: '/collections/cotton-tote-bag', label: 'Embroidered Cotton Tote Bags' },
            ].map((link) => (
              <a
                key={link.href}
                href={link.href}
                className="text-xs font-medium px-3.5 py-1.5 rounded-full bg-zinc-100 hover:bg-brand-50 text-zinc-700 hover:text-brand-800 border border-zinc-200 transition-colors"
              >
                {link.label}
              </a>
            ))}
          </div>
        </div>
      </section>

      {/* Footer Component */}
      <Footer />

      {/* Recently Viewed Section */}
      <RecentlyViewedSection />

      {/* Sidebar Cart */}
      <CartSidebar 
        isOpen={cartOpen} 
        onClose={() => setCartOpen(false)}
        onCheckout={() => { setCartOpen(false); setCheckoutOpen(true); }}
      />

      {/* Checkout Wizard */}
      <CheckoutModal 
        isOpen={checkoutOpen} 
        onClose={() => setCheckoutOpen(false)} 
      />

      <StoryDrawer
        isOpen={storyOpen}
        onClose={() => setStoryOpen(false)}
      />

      {/* Bottom Mobile Navigation */}
      <BottomNav onCartOpen={() => setCartOpen(true)} />
    </main>
  );
}

/* ---- Recently Viewed Section ---- */
function RecentlyViewedSection() {
  const [products, setProducts] = useState<{id:string;slug?:string;name:string;price_inr:number;images:string[];category:string}[]>([]);
  const { formatPrice } = useCart();

  useEffect(() => {
    try {
      const rvIds: string[] = JSON.parse(localStorage.getItem('textilejaipur_recently_viewed') || '[]');
      const rvProducts = JSON.parse(localStorage.getItem('textilejaipur_rv_products') || '{}');
      const list = rvIds.map((id: string) => rvProducts[id]).filter(Boolean).slice(0, 6);
      setProducts(list);
    } catch {}
  }, []);

  if (products.length === 0) return null;

  return (
    <section className="w-full bg-white border-t border-zinc-100 py-14">
      <div className="px-6 max-w-7xl mx-auto">
        <div className="flex items-center gap-3 mb-8">
          <Clock className="h-5 w-5 text-brand-600" />
          <h3 className="text-2xl font-serif text-zinc-900 font-bold">Recently Viewed</h3>
        </div>
        <div className="flex gap-5 overflow-x-auto pb-4 scrollbar-hide">
          {products.map((product) => (
            <a
              key={product.id}
              href={`/product/${product.slug || product.id}`}
              className="shrink-0 w-40 group"
            >
              <div className="aspect-[4/5] rounded-xl overflow-hidden bg-zinc-50 relative mb-2">
                <img
                  src={getOptimizedUrl(product.images?.[0], 400)}
                  alt={product.name}
                  loading="lazy"
                  decoding="async"
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                />
              </div>
              <p className="text-xs font-semibold text-zinc-900 line-clamp-1">{product.name}</p>
              <p className="text-xs text-brand-700 font-bold mt-0.5">{formatPrice(product.price_inr)}</p>
            </a>
          ))}
        </div>
      </div>
    </section>
  );
}







