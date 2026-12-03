'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCart } from '@/context/CartContext';
import { useAuth } from '@/context/AuthContext';
import { X, ShoppingBag, Plus, Minus, Trash2, ShieldCheck, ArrowRight, Info, Sparkles, Video, Check, RefreshCw } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { getOptimizedUrl } from '@/utils/imageUtils';
import { isItemMatchingAnyRewardCategory } from '@/utils/promoUtils';
interface CartSidebarProps {
  isOpen: boolean;
  onClose: () => void;
  onCheckout: () => void;
}

export const CartSidebar: React.FC<CartSidebarProps> = ({ isOpen, onClose, onCheckout }) => {
  const { cart, computedCart, removeFromCart, updateQuantity, formatPrice, getCartSubtotalInr, getCartTotalInr, appliedCoupon, applyCoupon, removeCoupon, comboOffer, comboEval, refreshComboOffer, isEligibleForFreeGift, eligibleCountForFreeGift, maxFreeGifts, claimedFreeGiftsCount, hasClaimedFreeGift, claimedFreeGiftId, claimedFreeGiftIds, addFreeGift, removeFreeGift } = useCart();
  const { userTier, tierDiscountPercentage } = useAuth();
  const router = useRouter();
  const [couponCode, setCouponCode] = useState('');
  const [couponMsg, setCouponMsg] = useState({ type: '', text: '' });
  const [checkoutError, setCheckoutError] = useState('');
  const [showGiftPicker, setShowGiftPicker] = useState(false);

  const handleCheckoutClick = () => {
    const paidToteBagsCount = computedCart.reduce((sum, item) => {
      if (!item.isFreeGift && item.category?.toUpperCase() === 'COTTON TOTE BAG') {
        return sum + item.quantity;
      }
      return sum;
    }, 0);

    const hasOtherItems = computedCart.some(item => !item.isFreeGift && item.category?.toUpperCase() !== 'COTTON TOTE BAG');

    if (paidToteBagsCount > 0 && paidToteBagsCount < 3 && !hasOtherItems) {
      setCheckoutError('Due to high international shipping costs, minimum order quantity for Cotton Tote Bags is 3 bags (unless purchased with a jacket or other items). Please add more bags to your cart.');
      return;
    }

    setCheckoutError('');
    onCheckout();
  };
  const [suggestedProducts, setSuggestedProducts] = useState<any[]>([]);
  const [shippingConfig, setShippingConfig] = useState<{ standard_price: number; is_free_shipping: boolean } | null>(null);
  const [rewardProducts, setRewardProducts] = useState<any[]>([]);
  const [rewardLoading, setRewardLoading] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    refreshComboOffer();
    fetch('/api/shipping-config')
      .then(res => res.json())
      .then(data => setShippingConfig(data))
      .catch(console.error);
  }, [isOpen, refreshComboOffer]);

  const rewardCategoriesKey = (comboEval?.allowedRewardCategories || []).join('|');

  // Fetch all active, in-stock reward products directly per reward category (never cut off by catalog display_rank)
  useEffect(() => {
    if (!isOpen) return;
    const rewardCats = Array.from(
      new Set((comboEval?.allowedRewardCategories || []).map((c) => c.trim()).filter(Boolean))
    );
    if (comboEval?.isActive && rewardCats.length > 0) {
      let cancelled = false;
      setRewardLoading(true);
      Promise.all(
        rewardCats.map((rc) =>
          supabase
            .from('products')
            .select('id, name, price, stock, stock_quantity, display_rank, categories!inner(name), product_images(url, is_primary, display_order)')
            .ilike('categories.name', rc)
            .order('display_rank', { ascending: true, nullsFirst: false })
            .limit(50)
        )
      )
        .then((results) => {
          if (cancelled) return;
          const seenIds = new Set<string>();
          const combined: any[] = [];
          for (const res of results) {
            if (res.data && !res.error) {
              for (const row of res.data as any[]) {
                if (row?.id && !seenIds.has(row.id)) {
                  seenIds.add(row.id);
                  combined.push(row);
                }
              }
            }
          }

          const matching = combined.filter((p) => {
            const qty = p.stock_quantity ?? p.stock ?? 1;
            return qty > 0;
          });

          const mappedData = matching.map((p: any) => {
            const validImgs = (p.product_images || [])
              .filter((img: any) => img?.url && !/\.(mp4|webm|mov|ogg)(\?.*)?$/i.test(img.url))
              .sort((a: any, b: any) => {
                if (a.is_primary && !b.is_primary) return -1;
                if (!a.is_primary && b.is_primary) return 1;
                return (a.display_order || 0) - (b.display_order || 0);
              })
              .map((img: any) => img.url);

            const catObj = Array.isArray(p.categories) ? p.categories[0] : p.categories;
            return {
              id: p.id,
              name: p.name,
              sku: `HT-${p.id.slice(0, 8).toUpperCase()}`,
              price: p.price,
              categories: catObj,
              images: validImgs,
            };
          });
          setRewardProducts(mappedData);
          setRewardLoading(false);
        })
        .catch(() => {
          if (!cancelled) setRewardLoading(false);
        });
      return () => {
        cancelled = true;
      };
    } else {
      setRewardProducts([]);
    }
  }, [comboEval?.isActive, rewardCategoriesKey, isOpen]);

  const goToProduct = (id: string) => {
    onClose();
    router.push(`/product/${id}`);
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[110] overflow-hidden">
      {/* Backdrop */}
      <div 
        onClick={onClose}
        className="absolute inset-0 bg-black/60 backdrop-blur-xs transition-opacity" 
      />

      <div className="absolute inset-y-0 right-0 max-w-full flex pl-0 sm:pl-10">
        <div className="w-screen max-w-md">
          <div className="h-full flex flex-col bg-zinc-950 border-l border-zinc-800 shadow-2xl">
            {/* Header */}
            <div className="p-4 sm:p-6 border-b border-zinc-800 flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2">
                <ShoppingBag className="h-5 w-5 text-gold" />
                <h3 className="text-lg font-serif font-medium text-white">Your Cart</h3>
                <span className="bg-brand-900/30 text-gold text-xs px-2.5 py-0.5 rounded font-semibold border border-brand-800/30">
                  {cart.reduce((a, b) => a + b.quantity, 0)}
                </span>
              </div>
              <button 
                onClick={onClose}
                aria-label="Close Cart"
                className="text-zinc-400 hover:text-white transition-colors p-1"
              >
                <X className="h-6 w-6" />
              </button>
            </div>

            {/* Combo Offer Gift Section - fixed above cart items */}
            {cart.length > 0 && comboEval?.isActive && (isEligibleForFreeGift || Boolean(comboEval.progressHint)) && (() => {
              const hint = comboEval.progressHint;
              const isPickerExpanded = !hasClaimedFreeGift || showGiftPicker;
              const moreGiftsToPick = Math.max(0, (maxFreeGifts || 1) - claimedFreeGiftsCount);

              let headerText = 'Choose Your Complimentary Gift!';
              if (isEligibleForFreeGift) {
                if (hasClaimedFreeGift) {
                  headerText =
                    maxFreeGifts > 1
                      ? `${claimedFreeGiftsCount} Complimentary Gifts Selected!`
                      : 'Complimentary Gift Selected!';
                } else if (claimedFreeGiftsCount > 0 && moreGiftsToPick > 0) {
                  headerText = `Pick ${moreGiftsToPick} More Complimentary Gift${moreGiftsToPick > 1 ? 's' : ''}!`;
                } else if (maxFreeGifts > 1) {
                  headerText = `Choose Your ${maxFreeGifts} Complimentary Gifts!`;
                }
              } else if (hint) {
                headerText = `Add ${hint.remainingQty} more ${hint.categoryLabel} to unlock a free gift!`;
              }

              return (
                <div className="px-3 sm:px-4 py-2 sm:py-3 border-b border-zinc-800 bg-zinc-950 shrink-0 max-h-[42vh] overflow-y-auto">
                  <div className="bg-gradient-to-r from-pink-950/40 to-zinc-900/60 border border-pink-500/20 rounded-xl p-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <Sparkles className="h-3.5 w-3.5 text-pink-400 shrink-0" />
                        <h4 className="text-xs font-bold text-pink-100 truncate">
                          {headerText}
                        </h4>
                      </div>
                      {isEligibleForFreeGift && claimedFreeGiftsCount > 0 && (
                        <div className="flex items-center gap-1.5 shrink-0">
                          {hasClaimedFreeGift && (
                            <button
                              type="button"
                              onClick={() => setShowGiftPicker((prev) => !prev)}
                              className="px-2 py-1 rounded bg-pink-600/20 hover:bg-pink-600/35 border border-pink-500/30 text-[10px] font-bold text-pink-200 transition-colors flex items-center gap-1"
                            >
                              <RefreshCw className="h-2.5 w-2.5" />
                              {showGiftPicker ? 'Hide' : 'Change'}
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              removeFreeGift();
                              setShowGiftPicker(false);
                            }}
                            className="px-2 py-1 rounded bg-zinc-900 hover:bg-red-950/50 border border-zinc-700 hover:border-red-500/40 text-[10px] font-semibold text-zinc-300 hover:text-red-300 transition-colors"
                          >
                            Deselect
                          </button>
                        </div>
                      )}
                    </div>

                    {isPickerExpanded && (
                      <div className="flex overflow-x-auto gap-2 pb-1 mt-2.5 snap-x hide-scrollbar">
                        {rewardProducts.length > 0 ? rewardProducts.map(p => {
                          const isSelectedGift = Boolean(
                            (claimedFreeGiftIds && claimedFreeGiftIds.includes(p.id)) ||
                            (claimedFreeGiftId && claimedFreeGiftId === p.id)
                          );
                          return (
                            <div
                              key={p.id}
                              className={`min-w-[104px] max-w-[104px] bg-zinc-950 rounded-lg overflow-hidden snap-start flex flex-col border transition-colors ${
                                isSelectedGift
                                  ? 'border-pink-500 ring-1 ring-pink-500/50'
                                  : 'border-zinc-800'
                              }`}
                            >
                              <img
                                src={getOptimizedUrl(p.images?.[0], 200)}
                                alt={p.name}
                                className={`h-20 w-full object-cover ${!isEligibleForFreeGift ? 'opacity-40 grayscale' : ''}`}
                              />
                              <div className="p-1.5 flex-1 flex flex-col justify-between">
                                <p className={`text-[9px] line-clamp-2 font-medium mb-1.5 ${isEligibleForFreeGift ? 'text-white' : 'text-zinc-500'}`}>
                                  {p.name}
                                </p>
                                {isEligibleForFreeGift ? (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      if (isSelectedGift && (maxFreeGifts <= 1 || hasClaimedFreeGift)) {
                                        removeFreeGift(p.id);
                                      } else {
                                        addFreeGift({
                                          id: p.id,
                                          sku: p.sku,
                                          name: p.name,
                                          price_inr: p.price || 0,
                                          images: p.images || [],
                                          category: p.categories?.name || comboEval.primaryRewardCategory
                                        });
                                        if (claimedFreeGiftsCount + 1 >= (maxFreeGifts || 1)) {
                                          setShowGiftPicker(false);
                                        }
                                      }
                                    }}
                                    className={`w-full py-1 text-[9px] font-bold rounded flex items-center justify-center gap-0.5 transition-colors ${
                                      isSelectedGift
                                        ? 'bg-emerald-600 hover:bg-red-600 text-white'
                                        : 'bg-pink-600 hover:bg-pink-500 text-white'
                                    }`}
                                    title={isSelectedGift ? 'Click to deselect this free gift' : 'Select this complimentary gift'}
                                  >
                                    {isSelectedGift ? (
                                      <>
                                        <Check className="h-2.5 w-2.5" /> Selected
                                      </>
                                    ) : hasClaimedFreeGift ? (
                                      <>
                                        <RefreshCw className="h-2.5 w-2.5" /> Swap
                                      </>
                                    ) : (
                                      <>
                                        <Plus className="h-2.5 w-2.5" /> FREE
                                      </>
                                    )}
                                  </button>
                                ) : (
                                  <div className="w-full py-1 bg-zinc-800 text-zinc-600 text-[9px] font-bold rounded flex items-center justify-center">
                                    🔒
                                  </div>
                                )}
                              </div>
                            </div>
                          );
                        }) : rewardLoading ? (
                          Array.from({ length: 4 }).map((_, i) => (
                            <div key={i} className="min-w-[100px] max-w-[100px] bg-zinc-950 border border-zinc-800 rounded-lg overflow-hidden snap-start flex flex-col animate-pulse">
                              <div className="h-20 w-full bg-zinc-800" />
                              <div className="p-1.5 flex-1 flex flex-col justify-between">
                                <div className="h-2.5 bg-zinc-800 rounded w-full mb-1" />
                                <div className="h-2.5 bg-zinc-800 rounded w-2/3 mb-1.5" />
                                <div className="h-5 bg-zinc-800 rounded w-full" />
                              </div>
                            </div>
                          ))
                        ) : (
                          <p className="text-[11px] text-zinc-400 py-2">No complimentary gifts currently in stock.</p>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              );
            })()}

            {/* Cart Items - scrollable */}
            <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-3 sm:space-y-4 min-h-0">
              {cart.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center">
                  <ShoppingBag className="h-16 w-16 text-zinc-700 mb-4 stroke-[1.5]" />
                  <p className="text-zinc-400 font-medium">Your cart is empty</p>
                  <p className="text-zinc-600 text-xs mt-1">Explore our premium textiles to add items</p>
                </div>
              ) : (
                <>
                  {computedCart.map((item) => (
                    <div 
                      key={`${item.id}-${item.isFreeGift ? 'free-gift' : 'paid'}`}
                      className={`flex gap-4 p-3 rounded-lg relative group border ${
                        item.isFreeGift
                          ? 'bg-pink-950/20 border-pink-500/30'
                          : 'bg-zinc-900/40 border-zinc-800/40'
                      }`}
                    >
                    {/* Item Image - clickable to product page */}
                    <button onClick={() => goToProduct(item.id)} className="h-20 w-20 rounded-md overflow-hidden bg-zinc-800 shrink-0 block hover:opacity-80 transition-opacity cursor-pointer">
                      <img 
                        src={getOptimizedUrl(item.images?.[0], 200)} 
                        alt={item.name}
                        className="h-full w-full object-cover"
                        onError={(e) => { (e.target as HTMLImageElement).src = 'https://via.placeholder.com/80'; }}
                      />
                    </button>

                    {/* Item Info */}
                    <div className="flex-1 flex flex-col justify-between py-0.5">
                      <div>
                        <button onClick={() => goToProduct(item.id)} className="text-sm font-semibold text-white line-clamp-1 pr-6 hover:text-amber-300 transition-colors block text-left w-full">{item.name}</button>
                        <span className="text-[10px] text-zinc-500 font-mono tracking-wider">{item.sku}</span>
                      </div>

                      <div className="flex items-center justify-between mt-2">
                        {/* Quantity controls or Free Gift controls */}
                        {!item.isFreeGift ? (
                          <div className="flex items-center border border-zinc-800 bg-zinc-950 rounded-md">
                            <button
                              onClick={() => updateQuantity(item.id, item.quantity - 1)}
                              aria-label="Decrease Quantity"
                              className="p-1 text-zinc-500 hover:text-white transition-colors"
                            >
                              <Minus className="h-3.5 w-3.5" />
                            </button>
                            <span className="px-2 text-xs font-semibold text-white">{item.quantity}</span>
                            <button
                              onClick={() => updateQuantity(item.id, item.quantity + 1)}
                              aria-label="Increase Quantity"
                              className="p-1 text-zinc-500 hover:text-white transition-colors"
                            >
                              <Plus className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        ) : (
                          <div className="flex items-center gap-1.5">
                            <span className="text-[10px] font-bold tracking-wider text-pink-400 bg-pink-500/10 px-2 py-1 rounded border border-pink-500/20 uppercase">
                              Free Gift
                            </span>
                            {rewardProducts.length > 1 && (
                              <button
                                type="button"
                                onClick={() => setShowGiftPicker((prev) => !prev)}
                                className="text-[10px] font-semibold text-zinc-300 hover:text-white bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 px-2 py-1 rounded transition-colors"
                              >
                                {showGiftPicker ? 'Done' : 'Change'}
                              </button>
                            )}
                          </div>
                        )}

                        {/* Price */}
                        <span className={`text-sm font-bold ${item.isFreeGift ? 'text-pink-400' : 'text-white'}`}>
                          {item.isFreeGift ? 'FREE' : formatPrice(item.price_inr * item.quantity)}
                        </span>
                      </div>
                    </div>

                    {/* Remove button (works for both paid items and free gift!) */}
                    <button
                      onClick={() => {
                        if (item.isFreeGift) {
                          removeFreeGift();
                          setShowGiftPicker(false);
                        } else {
                          removeFromCart(item.id, false);
                        }
                      }}
                      className="absolute top-2.5 right-2.5 p-1 text-zinc-500 hover:text-red-500 transition-colors bg-zinc-900 rounded-md"
                      aria-label={item.isFreeGift ? 'Remove free gift' : 'Remove item'}
                      title={item.isFreeGift ? 'Deselect free gift' : 'Remove item'}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
                </>
              )}
            </div>

            {/* Footer Summary */}
            {cart.length > 0 && (
              <div className="p-6 border-t border-zinc-800 bg-zinc-950/60 backdrop-blur-md space-y-4">
                <div className="space-y-1.5">
                  <div className="flex justify-between text-xs text-zinc-400">
                    <span>Subtotal</span>
                    <span>{formatPrice(getCartSubtotalInr())}</span>
                  </div>
                  {appliedCoupon && (
                    <div className="flex justify-between text-xs text-amber-500 font-bold">
                      <span className="flex items-center gap-2">
                        Discount ({appliedCoupon.code})
                        <button onClick={removeCoupon} className="text-zinc-500 hover:text-zinc-300 text-[10px] underline">Remove</button>
                      </span>
                      <span>-{appliedCoupon.type === 'percent' ? `${appliedCoupon.value}%` : formatPrice(appliedCoupon.value)}</span>
                    </div>
                  )}
                  {tierDiscountPercentage > 0 && (
                    <div className="flex justify-between text-xs text-brand-400 font-bold">
                      <span>VIP {userTier} Discount ({tierDiscountPercentage}%)</span>
                      <span>-{formatPrice(getCartSubtotalInr() * (tierDiscountPercentage / 100))}</span>
                    </div>
                  )}

                  
                  {/* Promo Code Input */}
                  <div className="py-2 border-t border-zinc-800/50 mt-2">
                    <div className="flex gap-2">
                      <input 
                        type="text" 
                        value={couponCode} 
                        onChange={(e) => {
                          setCouponCode(e.target.value.toUpperCase());
                          if (couponMsg.text) setCouponMsg({ type: '', text: '' });
                        }}
                        placeholder="Promo Code"
                        className="bg-zinc-900 border border-zinc-700 rounded px-3 py-1.5 text-xs text-white w-full uppercase placeholder-zinc-500 focus:outline-none focus:border-amber-500 transition-colors"
                      />
                      <button 
                        onClick={async () => {
                          if(!couponCode) return;
                          setSuggestedProducts([]);
                          const res = await applyCoupon(couponCode);
                          setCouponMsg({ type: res.success ? 'success' : 'error', text: res.message });
                          if(res.success) {
                            setCouponCode('');
                          } else if (res.shortfallInr) {
                            // Fetch 2 products roughly around or slightly above the shortfall price
                            const { data } = await supabase
                              .from('products')
                              .select('id, name, price, product_images(url, is_primary)')
                              .gte('price', res.shortfallInr)
                              .order('price', { ascending: true })
                              .limit(2);
                            if (data) setSuggestedProducts(data);
                          }
                        }}
                        className="bg-zinc-800 hover:bg-zinc-700 text-white px-3 py-1.5 rounded text-xs font-bold transition-colors"
                      >
                        Apply
                      </button>
                    </div>
                    {couponMsg.text && (
                      <div className="mt-1.5">
                        <p className={`text-[10px] ${couponMsg.type === 'success' ? 'text-amber-500' : 'text-red-400'}`}>
                          {couponMsg.text}
                        </p>
                        {suggestedProducts.length > 0 && couponMsg.type === 'error' && (
                          <div className="mt-3 bg-zinc-900 border border-zinc-800 rounded-lg p-2.5">
                            <p className="text-[10px] text-zinc-400 mb-2 font-medium flex items-center gap-1">
                              <Sparkles className="h-3 w-3 text-gold" /> Suggested Add-ons:
                            </p>
                            <div className="flex flex-col gap-2">
                              {suggestedProducts.map(sp => {
                                const imgUrl = sp.product_images?.find((img: any) => img.is_primary)?.url || sp.product_images?.[0]?.url;
                                return (
                                  <div key={sp.id} onClick={() => goToProduct(sp.id)} className="flex items-center gap-2.5 bg-zinc-950 p-1.5 rounded cursor-pointer hover:bg-zinc-800 transition-colors border border-zinc-800 hover:border-zinc-700">
                                    <div className="h-10 w-8 rounded overflow-hidden bg-zinc-800 shrink-0">
                                      {imgUrl && <img src={getOptimizedUrl(imgUrl, 200)} alt={sp.name} className="h-full w-full object-cover" />}
                                    </div>
                                    <div className="flex-1 min-w-0">
                                      <p className="text-[10px] text-zinc-200 truncate font-medium">{sp.name}</p>
                                      <p className="text-[10px] text-gold">{formatPrice(sp.price)}</p>
                                    </div>
                                    <ArrowRight className="h-3 w-3 text-zinc-600 mr-1" />
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="flex justify-between text-base font-serif font-semibold text-white pt-2 border-t border-zinc-800">
                    <span>Total Amount</span>
                    <span className="text-gold font-bold">
                      {formatPrice(getCartTotalInr())}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2 text-[10px] text-zinc-500 bg-zinc-900/30 p-2.5 rounded border border-zinc-800">
                  <ShieldCheck className="h-4 w-4 text-gold shrink-0" />
                  <span>Cross-Border Direct Garment Export. Certified Origin & PCI Secure Checkout.</span>
                </div>

                {checkoutError && (
                  <div className="p-3 bg-red-900/30 border border-red-800 rounded text-red-200 text-xs text-center leading-relaxed font-medium">
                    {checkoutError}
                  </div>
                )}

                <button
                  onClick={handleCheckoutClick}
                  className="w-full py-3 px-4 rounded text-sm font-semibold text-zinc-950 btn-premium flex items-center justify-center gap-2 shadow-lg"
                >
                  Proceed to Checkout
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
