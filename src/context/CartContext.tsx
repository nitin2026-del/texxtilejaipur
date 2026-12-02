'use client';

import React, { createContext, useContext, useState, useEffect } from 'react';
import { useAuth } from './AuthContext';
import { trackMetaEvent } from '@/utils/metaTracking';
import { supabase } from '@/lib/supabase';
import {
  ComboEvaluationResult,
  evaluateComboOffer,
  isItemMatchingAnyRewardCategory,
  normalizeComboOfferConfig,
} from '@/utils/promoUtils';

export interface CartItem {
  id: string;
  sku: string;
  name: string;
  price_inr: number;
  images: string[];
  quantity: number;
  category?: string;
  isFreeGift?: boolean;
}

export interface Coupon {
  id: string;
  code: string;
  type: 'percent' | 'fixed';
  value: number;
}

export interface CartContextProduct {
  id: string;
  sku: string;
  name: string;
  price_inr: number;
  images: string[];
  category?: string;
}

export type Currency = 'INR' | 'USD' | 'EUR' | 'GBP' | 'AED' | 'AUD' | 'NZD' | 'CAD' | 'MXN';

export const FX_RATES: Record<Currency, number> = {
  INR: 1,
  USD: 0.0104,
  EUR: 0.0091,
  GBP: 0.0079,
  AED: 0.039480, // Scaled proportionally
  AUD: 0.016150, // Scaled proportionally
  NZD: 0.020000, // Scaled proportionally (~130 NZD)
  CAD: 0.016500,
  MXN: 0.193648, // 1 USD = 18.62 MXN (0.0104 * 18.62)
};

const CURRENCY_SYMBOLS: Record<Currency, string> = {
  INR: '₹',
  USD: '$',
  EUR: '€',
  GBP: '£',
  AED: 'د.إ',
  AUD: 'A$',
  NZD: 'NZ$',
  CAD: 'C$',
  MXN: '$',
};

interface CartContextType {
  cart: CartItem[];
  currency: Currency;
  currencySymbol: string;
  addToCart: (product: CartContextProduct, quantity?: number) => void;
  removeFromCart: (productId: string, isFreeGift?: boolean) => void;
  updateQuantity: (productId: string, quantity: number) => void;
  clearCart: () => void;
  setCurrency: (currency: Currency) => void;
  formatPrice: (priceInr: number) => string;
  getCartSubtotalInr: () => number;
  getCartTotalInr: () => number;
  getCartTotalDisplay: () => number;
  appliedCoupon: Coupon | null;
  applyCoupon: (code: string) => Promise<{ success: boolean; message: string; shortfallInr?: number }>;
  removeCoupon: () => void;
  comboOffer: any;
  comboEval: ComboEvaluationResult;
  refreshComboOffer: () => Promise<void>;
  computedCart: CartItem[];
  eligibleCountForFreeGift: number;
  isEligibleForFreeGift: boolean;
  maxFreeGifts: number;
  claimedFreeGiftsCount: number;
  hasClaimedFreeGift: boolean;
  claimedFreeGiftId: string | null;
  claimedFreeGiftIds: string[];
  addFreeGift: (product: CartContextProduct) => void;
  removeFreeGift: (productId?: string) => void;
}

const CartContext = createContext<CartContextType | undefined>(undefined);

export const CartProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { tierDiscountPercentage, user, profile } = useAuth();
  const [cart, setCart] = useState<CartItem[]>([]);
  const [currency, setCurrencyState] = useState<Currency>('USD'); // Default to international USD
  const [appliedCoupon, setAppliedCoupon] = useState<Coupon | null>(null);
  const [comboOffer, setComboOffer] = useState<any>(null);
  const [comboOfferLoaded, setComboOfferLoaded] = useState(false);

  const refreshComboOffer = React.useCallback(async () => {
    try {
      const res = await fetch('/api/admin/save-promo', { cache: 'no-store' });
      if (res.ok) {
        const json = await res.json();
        const normalized = normalizeComboOfferConfig(json?.config);
        if (normalized?.is_active && normalized.rules.some((r) => r.is_active && r.reward_category)) {
          setComboOffer(normalized);
        } else {
          setComboOffer(null);
        }
        setComboOfferLoaded(true);
        return;
      }
    } catch {
      // Fallback to direct Supabase query below
    }

    try {
      const { data } = await supabase
        .from('site_settings')
        .select('value')
        .eq('key', 'SYS_COMBO_OFFER')
        .maybeSingle();
      const normalized = normalizeComboOfferConfig(data?.value);
      if (normalized?.is_active && normalized.rules.some((r) => r.is_active && r.reward_category)) {
        setComboOffer(normalized);
      } else {
        setComboOffer(null);
      }
    } catch {
      // Non-blocking
    } finally {
      setComboOfferLoaded(true);
    }
  }, []);

  useEffect(() => {
    // Load combo offer
    refreshComboOffer();

    // Load guest cart from localStorage
    const savedCart = localStorage.getItem('textilejaipur_cart');
    if (savedCart) {
      try {
        setCart(JSON.parse(savedCart));
      } catch (e) {
        console.error('Error loading cart', e);
      }
    }

    // Geolocation detection mock
    const detectCurrency = async () => {
      try {
        const userLocale = navigator.language;
        if (userLocale.includes('IN')) {
          setCurrencyState('INR');
        } else if (userLocale.includes('GB')) {
          setCurrencyState('GBP');
        } else if (userLocale.includes('AE')) {
          setCurrencyState('AED');
        } else if (userLocale.includes('AU')) {
          setCurrencyState('AUD');
        } else if (userLocale.includes('NZ')) {
          setCurrencyState('NZD');
        } else if (userLocale.includes('CA')) {
          setCurrencyState('CAD');
        } else if (userLocale.includes('MX') || userLocale.includes('es-MX')) {
          setCurrencyState('MXN');
        } else if (userLocale.includes('EU') || userLocale.includes('FR') || userLocale.includes('DE')) {
          setCurrencyState('EUR');
        } else {
          setCurrencyState('USD');
        }
      } catch {
        setCurrencyState('USD');
      }
    };

    // Check if URL explicitly specifies ?currency= (e.g. Googlebot / Merchant Feed landings)
    try {
      const urlCurrency = new URLSearchParams(window.location.search).get('currency')?.toUpperCase() as Currency | undefined;
      if (urlCurrency && FX_RATES[urlCurrency]) {
        setCurrencyState(urlCurrency);
        return;
      }
    } catch {}

    // Check if user has a saved preference first
    const savedCurrency = localStorage.getItem('textilejaipur_currency') as Currency;
    if (savedCurrency && FX_RATES[savedCurrency]) {
      setCurrencyState(savedCurrency);
    } else {
      detectCurrency();
    }
  }, []);

  const saveCart = (newCart: CartItem[]) => {
    setCart(newCart);
    localStorage.setItem('textilejaipur_cart', JSON.stringify(newCart));
    localStorage.setItem('textilejaipur_cart_updated_at', Date.now().toString());
  };

  const addToCart = (product: CartContextProduct, quantity = 1) => {
    const parsedPriceInr = typeof product.price_inr === 'string' ? parseFloat(product.price_inr) : product.price_inr;

    // Never merge a paid purchase into a free gift entry of the same product ID
    const existing = cart.find((item) => item.id === product.id && !item.isFreeGift);
    if (existing) {
      const updated = cart.map((item) =>
        item.id === product.id && !item.isFreeGift
          ? { ...item, quantity: item.quantity + quantity, category: product.category || item.category }
          : item
      );
      saveCart(updated);
    } else {
      const newItem: CartItem = {
        id: product.id,
        sku: product.sku,
        name: product.name,
        price_inr: parsedPriceInr,
        images: product.images,
        quantity: quantity,
        category: product.category,
        isFreeGift: false,
      };
      saveCart([...cart, newItem]);
    }
    
    // Fire AddToCart event (whether new or existing)
    const productPrice = Number((parsedPriceInr * quantity * FX_RATES[currency]).toFixed(2));
    const fullNameParts = (profile?.full_name || '').trim().split(/\s+/);
    trackMetaEvent('AddToCart', {
      content_ids: [product.id],
      contents: [{ id: product.id, quantity }],
      content_name: product.name,
      quantity: quantity,
      content_type: 'product',
      value: productPrice,
      currency: currency
    }, undefined, false, {
      email: profile?.email || user?.email,
      phone: profile?.phone || undefined,
      firstName: fullNameParts[0] || undefined,
      lastName: fullNameParts.length > 1 ? fullNameParts.slice(1).join(' ') : undefined
    });
  };

  const comboEval = React.useMemo(() => evaluateComboOffer(cart, comboOffer), [cart, comboOffer]);

  const addFreeGift = (product: CartContextProduct) => {
    const allowedMax = Math.max(1, comboEval.maxFreeGifts || 1);

    // Single-gift mode: toggle if same product clicked, swap if different product clicked
    if (allowedMax <= 1) {
      const alreadySelectedSame = cart.some((item) => item.isFreeGift && item.id === product.id);
      if (alreadySelectedSame) {
        saveCart(cart.filter((item) => !item.isFreeGift));
        return;
      }
      const newItem: CartItem = {
        id: product.id,
        sku: product.sku,
        name: product.name,
        price_inr: 0,
        images: product.images,
        quantity: 1,
        category: product.category || comboEval.primaryRewardCategory,
        isFreeGift: true,
      };
      const filteredCart = cart.filter((item) => !item.isFreeGift);
      saveCart([...filteredCart, newItem]);
      return;
    }

    // Multi-gift mode (when stacking or reward_qty > 1)
    const currentGiftCount = cart
      .filter((item) => item.isFreeGift)
      .reduce((sum, item) => sum + item.quantity, 0);

    const existingGift = cart.find((item) => item.isFreeGift && item.id === product.id);
    if (existingGift && currentGiftCount >= allowedMax) {
      // Clicking an already-selected gift when slots are full removes 1 unit of it so customer can swap
      const next = cart
        .map((item) =>
          item.isFreeGift && item.id === product.id
            ? { ...item, quantity: item.quantity - 1 }
            : item
        )
        .filter((item) => item.quantity > 0);
      saveCart(next);
      return;
    }

    if (currentGiftCount >= allowedMax) {
      // Replace the oldest free gift unit with the newly chosen one
      const nonGifts = cart.filter((item) => !item.isFreeGift);
      const gifts = cart.filter((item) => item.isFreeGift);
      if (gifts.length > 0) {
        if (gifts[0].quantity > 1) {
          gifts[0] = { ...gifts[0], quantity: gifts[0].quantity - 1 };
        } else {
          gifts.shift();
        }
      }
      const mergedIdx = gifts.findIndex((g) => g.id === product.id);
      if (mergedIdx >= 0) {
        gifts[mergedIdx] = { ...gifts[mergedIdx], quantity: gifts[mergedIdx].quantity + 1 };
      } else {
        gifts.push({
          id: product.id,
          sku: product.sku,
          name: product.name,
          price_inr: 0,
          images: product.images,
          quantity: 1,
          category: product.category || comboEval.primaryRewardCategory,
          isFreeGift: true,
        });
      }
      saveCart([...nonGifts, ...gifts]);
      return;
    }

    if (existingGift) {
      saveCart(
        cart.map((item) =>
          item.isFreeGift && item.id === product.id
            ? { ...item, quantity: item.quantity + 1, price_inr: 0 }
            : item
        )
      );
    } else {
      saveCart([
        ...cart,
        {
          id: product.id,
          sku: product.sku,
          name: product.name,
          price_inr: 0,
          images: product.images,
          quantity: 1,
          category: product.category || comboEval.primaryRewardCategory,
          isFreeGift: true,
        },
      ]);
    }
  };

  const removeFreeGift = (productId?: string) => {
    if (productId) {
      saveCart(cart.filter((item) => !(item.isFreeGift && item.id === productId)));
      return;
    }
    saveCart(cart.filter((item) => !item.isFreeGift));
  };

  const removeFromCart = (productId: string, isFreeGift = false) => {
    const updated = cart.filter((item) =>
      isFreeGift
        ? !(item.isFreeGift && item.id === productId)
        : !(!item.isFreeGift && item.id === productId)
    );
    saveCart(updated);
  };

  const updateQuantity = (productId: string, quantity: number) => {
    if (quantity <= 0) {
      removeFromCart(productId, false);
      return;
    }
    const updated = cart.map((item) =>
      item.id === productId && !item.isFreeGift ? { ...item, quantity } : item
    );
    saveCart(updated);
  };

  const clearCart = () => {
    saveCart([]);
  };

  const setCurrency = (curr: Currency) => {
    setCurrencyState(curr);
    localStorage.setItem('textilejaipur_currency', curr);
  };

  const formatPrice = (priceInr: number) => {
    const rate = FX_RATES[currency];
    const converted = priceInr * rate;
    const symbol = CURRENCY_SYMBOLS[currency];
    return `${symbol}${converted.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  };

  // Hydrate missing category names for cart items (e.g. items added via Reels or older saved carts)
  useEffect(() => {
    const missingIds = Array.from(
      new Set(
        cart
          .filter((item) => !item.category || item.category === 'Ethnic Wear')
          .map((item) => item.id)
          .filter(Boolean)
      )
    );
    if (missingIds.length === 0) return;

    let cancelled = false;
    supabase
      .from('products')
      .select('id, categories(name)')
      .in('id', missingIds)
      .then(({ data }) => {
        if (cancelled || !Array.isArray(data) || data.length === 0) return;
        const catMap = new Map<string, string>();
        for (const row of data as any[]) {
          const catName = Array.isArray(row.categories) ? row.categories[0]?.name : row.categories?.name;
          if (row.id && catName) catMap.set(row.id, catName);
        }
        if (catMap.size === 0) return;
        setCart((prev) => {
          let changed = false;
          const next = prev.map((item) => {
            const resolved = catMap.get(item.id);
            if (resolved && item.category !== resolved) {
              changed = true;
              return { ...item, category: resolved };
            }
            return item;
          });
          if (changed) {
            localStorage.setItem('textilejaipur_cart', JSON.stringify(next));
          }
          return changed ? next : prev;
        });
      });
    return () => {
      cancelled = true;
    };
  }, [cart]);

  const eligibleCountForFreeGift = comboEval.totalMatchingItems;
  const isEligibleForFreeGift = comboEval.isEligible;
  const maxFreeGifts = comboEval.maxFreeGifts;

  const computedCart = React.useMemo(() => {
    if (!comboEval.isActive || !comboEval.isEligible || comboEval.maxFreeGifts <= 0) {
      return cart.filter((item) => !item.isFreeGift);
    }

    let remainingGiftSlots = comboEval.maxFreeGifts;
    const result: CartItem[] = [];
    for (const item of cart) {
      if (item.isFreeGift) {
        if (remainingGiftSlots <= 0) continue;
        if (
          item.category &&
          comboEval.allowedRewardCategories.length > 0 &&
          !isItemMatchingAnyRewardCategory(item.category, comboEval.allowedRewardCategories)
        ) {
          continue;
        }
        const approvedQty = Math.min(Math.max(1, item.quantity || 1), remainingGiftSlots);
        remainingGiftSlots -= approvedQty;
        result.push({ ...item, price_inr: 0, quantity: approvedQty, isFreeGift: true });
      } else {
        result.push(item);
      }
    }
    return result;
  }, [cart, comboEval]);

  // Prune stale/ineligible free gift entries from persisted cart state so ghost gifts never get stuck in localStorage
  useEffect(() => {
    if (!comboOfferLoaded) return;
    const freeGiftsInRawCart = cart.filter((item) => item.isFreeGift);
    if (freeGiftsInRawCart.length === 0) return;

    const shouldRemoveAll = !comboEval.isActive || !comboEval.isEligible || comboEval.maxFreeGifts <= 0;
    if (shouldRemoveAll) {
      saveCart(cart.filter((item) => !item.isFreeGift));
      return;
    }

    let remainingSlots = comboEval.maxFreeGifts;
    let needsCleanup = false;
    const cleaned: CartItem[] = [];
    for (const item of cart) {
      if (!item.isFreeGift) {
        cleaned.push(item);
        continue;
      }
      const catMismatch = Boolean(
        item.category &&
          comboEval.allowedRewardCategories.length > 0 &&
          !isItemMatchingAnyRewardCategory(item.category, comboEval.allowedRewardCategories)
      );
      if (remainingSlots <= 0 || catMismatch) {
        needsCleanup = true;
        continue;
      }
      const approvedQty = Math.min(Math.max(1, item.quantity || 1), remainingSlots);
      remainingSlots -= approvedQty;
      if (item.quantity !== approvedQty || item.price_inr !== 0) {
        needsCleanup = true;
        cleaned.push({ ...item, quantity: approvedQty, price_inr: 0, isFreeGift: true });
      } else {
        cleaned.push(item);
      }
    }
    if (needsCleanup) {
      saveCart(cleaned);
    }
  }, [cart, comboOfferLoaded, comboEval]);

  const claimedFreeGifts = React.useMemo(
    () => computedCart.filter((item) => item.isFreeGift),
    [computedCart]
  );
  const claimedFreeGiftsCount = React.useMemo(
    () => claimedFreeGifts.reduce((sum, item) => sum + item.quantity, 0),
    [claimedFreeGifts]
  );
  const hasClaimedFreeGift =
    comboEval.maxFreeGifts > 0 && claimedFreeGiftsCount >= comboEval.maxFreeGifts;
  const claimedFreeGiftId = claimedFreeGifts[0]?.id || null;
  const claimedFreeGiftIds = React.useMemo(
    () => claimedFreeGifts.map((g) => g.id),
    [claimedFreeGifts]
  );

  const getCartSubtotalInr = () => {
    return computedCart.reduce((acc, item) => acc + item.price_inr * item.quantity, 0);
  };



  const getCartTotalInr = () => {
    let subtotal = getCartSubtotalInr();
    
    // 1. Apply Tier Discount first
    if (tierDiscountPercentage > 0) {
      subtotal = subtotal - (subtotal * (tierDiscountPercentage / 100));
    }

    if (!appliedCoupon) return Math.max(0, subtotal);
    
    // 2. Apply Promo Code Discount
    let total = subtotal;
    if (appliedCoupon.type === 'percent') {
      total = subtotal - (subtotal * (appliedCoupon.value / 100));
    } else {
      total = subtotal - appliedCoupon.value;
    }
    return Math.max(0, total);
  };

  const getCartTotalDisplay = () => {
    const rate = FX_RATES[currency];
    return getCartTotalInr() * rate;
  };

  const applyCoupon = async (code: string) => {
    const cleanCode = code.trim().toUpperCase();
    
    try {
      if (cleanCode.startsWith('SYS_')) {
        return { success: false, message: 'Invalid or expired promo code.' };
      }

      const { data: couponData, error } = await supabase
        .from('coupons')
        .select('*')
        .eq('code', cleanCode)
        .eq('is_active', true)
        .single();

      if (error || !couponData) {
        return { success: false, message: 'Invalid or expired promo code.' };
      }

      // Check minimum order value
      if (couponData.min_order_value && getCartSubtotalInr() < couponData.min_order_value) {
        const shortfall = couponData.min_order_value - getCartSubtotalInr();
        const formattedShortfall = formatPrice(shortfall);
        return { success: false, message: `Add ${formattedShortfall} more to use this coupon!`, shortfallInr: shortfall };
      }

      const coupon: Coupon = {
        id: couponData.id,
        code: couponData.code,
        type: couponData.discount_type === 'percentage' ? 'percent' : 'fixed',
        value: couponData.discount_value
      };

      setAppliedCoupon(coupon);
      return { success: true, message: 'Coupon applied successfully!' };
    } catch (e) {
      console.error('Error validating coupon:', e);
      return { success: false, message: 'Error applying coupon. Please try again.' };
    }
  };

  const removeCoupon = () => {
    setAppliedCoupon(null);
  };

  return (
    <CartContext.Provider
      value={{
        cart: computedCart,
        currency,
        currencySymbol: CURRENCY_SYMBOLS[currency],
        addToCart,
        removeFromCart,
        updateQuantity,
        clearCart,
        setCurrency,
        formatPrice,
        getCartSubtotalInr,
        getCartTotalInr,
        getCartTotalDisplay,
        appliedCoupon,
        applyCoupon,
        removeCoupon,
        comboOffer,
        comboEval,
        refreshComboOffer,
        computedCart,
        eligibleCountForFreeGift,
        isEligibleForFreeGift,
        maxFreeGifts,
        claimedFreeGiftsCount,
        hasClaimedFreeGift,
        claimedFreeGiftId,
        claimedFreeGiftIds,
        addFreeGift,
        removeFreeGift,
      }}
    >
      {children}
    </CartContext.Provider>
  );
};

export const useCart = () => {
  const context = useContext(CartContext);
  if (!context) {
    throw new Error('useCart must be used within a CartProvider');
  }
  return context;
};
