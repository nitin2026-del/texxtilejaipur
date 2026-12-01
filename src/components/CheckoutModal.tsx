'use client';

import React, { useState, useEffect, useRef } from 'react';
import { useCart, FX_RATES } from '@/context/CartContext';
import { useAuth } from '@/context/AuthContext';
import { supabase } from '@/lib/supabase';
import { X, CreditCard, ShoppingBag, ShieldCheck, User, MapPin, Loader2, CheckCircle2 } from 'lucide-react';
import confetti from 'canvas-confetti';
import { trackMetaEvent, getMetaCookie, getMetaLandingUrl, saveMetaUserData } from '@/utils/metaTracking';
import { PayPalPaymentForm } from './PayPalPaymentForm';
import { FreeRingWidget } from './FreeRingWidget';
import { getOptimizedUrl } from '@/utils/imageUtils';

interface CheckoutModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const COUNTRIES = ["Afghanistan","Albania","Algeria","Andorra","Angola","Antigua and Barbuda","Argentina","Armenia","Australia","Austria","Azerbaijan","Bahamas","Bahrain","Bangladesh","Barbados","Belarus","Belgium","Belize","Benin","Bhutan","Bolivia","Bosnia and Herzegovina","Botswana","Brazil","Brunei","Bulgaria","Burkina Faso","Burundi","Cabo Verde","Cambodia","Cameroon","Canada","Central African Republic","Chad","Chile","China","Colombia","Comoros","Congo","Costa Rica","Croatia","Cuba","Cyprus","Czech Republic","Denmark","Djibouti","Dominica","Dominican Republic","Ecuador","Egypt","El Salvador","Equatorial Guinea","Eritrea","Estonia","Eswatini","Ethiopia","Fiji","Finland","France","Gabon","Gambia","Georgia","Germany","Ghana","Greece","Grenada","Guatemala","Guinea","Guyana","Haiti","Honduras","Hungary","Iceland","India","Indonesia","Iran","Iraq","Ireland","Israel","Italy","Jamaica","Japan","Jordan","Kazakhstan","Kenya","Kiribati","Kuwait","Kyrgyzstan","Laos","Latvia","Lebanon","Lesotho","Liberia","Libya","Liechtenstein","Lithuania","Luxembourg","Madagascar","Malawi","Malaysia","Maldives","Mali","Malta","Mauritania","Mauritius","Mexico","Moldova","Monaco","Mongolia","Montenegro","Morocco","Mozambique","Myanmar","Namibia","Nepal","Netherlands","New Zealand","Nicaragua","Niger","Nigeria","Norway","Oman","Pakistan","Palau","Panama","Papua New Guinea","Paraguay","Peru","Philippines","Poland","Portugal","Qatar","Romania","Rwanda","Saudi Arabia","Senegal","Serbia","Seychelles","Sierra Leone","Singapore","Slovakia","Slovenia","Somalia","South Africa","Spain","Sri Lanka","Sudan","Suriname","Sweden","Switzerland","Syria","Taiwan","Tajikistan","Tanzania","Thailand","Togo","Tonga","Trinidad and Tobago","Tunisia","Turkey","Turkmenistan","Uganda","Ukraine","United Arab Emirates","United Kingdom","United States","Uruguay","Uzbekistan","Vanuatu","Venezuela","Vietnam","Yemen","Zambia","Zimbabwe"];

export const CheckoutModal: React.FC<CheckoutModalProps> = ({ isOpen, onClose }) => {
  const { cart, formatPrice, getCartSubtotalInr, getCartTotalInr, getCartTotalDisplay, currency, setCurrency, clearCart, appliedCoupon } = useCart();
  const { user, profile, userTier, tierDiscountPercentage } = useAuth();

  const [step, setStep] = useState<'shipping' | 'payment' | 'success'>('shipping');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Shipping form fields
  const [fullName, setFullName] = useState('');
  const [addressLine1, setAddressLine1] = useState('');
  const [addressLine2, setAddressLine2] = useState('');
  const [city, setCity] = useState('');
  const [state, setState] = useState('');
  const [postalCode, setPostalCode] = useState('');
  const [country, setCountry] = useState('United States');
  const [countrySearch, setCountrySearch] = useState('');
  const [showCountryDropdown, setShowCountryDropdown] = useState(false);
  const [phone, setPhone] = useState('');

  // Auth fields (for quick register/login inside checkout)
  const [authTab, setAuthTab] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [hasSentCartEmail, setHasSentCartEmail] = useState(false);

  const [createdOrderId, setCreatedOrderId] = useState<string | null>(null);
  const [confirmedOrderNumber, setConfirmedOrderNumber] = useState<string | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<'paypal'>('paypal');
  const [isInstagramBrowser, setIsInstagramBrowser] = useState(false);

  useEffect(() => {
    if (typeof navigator !== 'undefined') {
      setIsInstagramBrowser(/Instagram|FBAN|FBAV/i.test(navigator.userAgent));
    }
  }, []);
  const [shippingMethod, setShippingMethod] = useState<'standard' | 'express'>('standard');
  const [selectedGlobalRing, setSelectedGlobalRing] = useState<string | null>(null);
  
  // Shipping configuration from DB
  const [shippingConfig, setShippingConfig] = useState({
    standard_price: 0,
    express_price: 10,
    is_free_shipping: true
  });

  const baseStandardUsd = shippingConfig.is_free_shipping ? 0 : shippingConfig.standard_price;
  const baseExpressUsd = shippingConfig.express_price;
  
  const shippingCostInUsd = shippingMethod === 'express' ? baseExpressUsd : baseStandardUsd;
  
  // Convert shipping cost to INR using FX rate if needed, or stick to USD equivalent
  const USD_RATE = 0.0104;
  const shippingCostInr = shippingCostInUsd / USD_RATE;

  const effectiveInr = getCartTotalInr() + shippingCostInr;
  const paypalUsdAmount = Number((effectiveInr * USD_RATE).toFixed(2));

  // Reset createdOrderId and step on every open to avoid stale state (BUG-006)
  useEffect(() => {
    if (isOpen) {
      setCreatedOrderId(null);
      setError('');
      setStep('shipping');
      if (currency === 'MXN') {
        setCountry('Mexico');
      }
      if (user) {
        if (profile) {
          setFullName(profile.full_name || '');
          setPhone(profile.phone || '');
        }
      }
      
      // Fetch dynamic shipping config
      fetch('/api/shipping-config')
        .then(res => res.json())
        .then(data => setShippingConfig(data))
        .catch(console.error);
    }
  }, [isOpen, user, profile]);

  const hasTrackedCheckout = useRef(false);

  useEffect(() => {
    if (isOpen && cart.length > 0 && !hasTrackedCheckout.current) {
      hasTrackedCheckout.current = true;
      const activeCurrency = currency || 'USD';
      trackMetaEvent('InitiateCheckout', {
        value: Number((getCartTotalInr() * (FX_RATES[activeCurrency] || FX_RATES['USD'])).toFixed(2)),
        currency: activeCurrency,
        content_ids: cart.map(item => item.id),
        contents: cart.map(item => ({ id: item.id, quantity: item.quantity })),
        content_type: 'product',
        num_items: cart.reduce((sum, item) => sum + item.quantity, 0)
      }, undefined, false, {
        email: profile?.email || user?.email,
        phone: profile?.phone || undefined,
        firstName: (profile?.full_name || '').trim().split(/\s+/)[0] || undefined,
        lastName: (profile?.full_name || '').trim().split(/\s+/).slice(1).join(' ') || undefined
      });
    } else if (!isOpen) {
      // Reset so it tracks again if they reopen the modal
      hasTrackedCheckout.current = false;
    }
  }, [isOpen, cart, getCartTotalInr, currency]);

  if (!isOpen) return null;

  const syncEarlyCheckoutVault = (nextEmail?: string, nextPhone?: string) => {
    try {
      const cleanEm = (nextEmail ?? email ?? user?.email ?? '').trim();
      const cleanPh = (nextPhone ?? phone ?? '').trim();
      const nameParts = (fullName || '').trim().split(/\s+/);
      saveMetaUserData({
        email: cleanEm || undefined,
        phone: cleanPh || undefined,
        firstName: nameParts[0] || undefined,
        lastName: nameParts.length > 1 ? nameParts.slice(1).join(' ') : undefined,
        city: city || undefined,
        state: state || undefined,
        zip: postalCode || undefined,
        country: country || undefined,
      });
      const fbc = getMetaCookie('_fbc');
      const fbp = getMetaCookie('_fbp');
      if (fbc && (cleanEm.includes('@') || cleanPh.replace(/\D/g, '').length >= 8)) {
        fetch('/api/orders/attribution', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'vault',
            fbc,
            fbp,
            email: cleanEm || undefined,
            phone: cleanPh || undefined,
            landingUrl: getMetaLandingUrl(),
          }),
          keepalive: true,
        }).catch(() => {});
      }
    } catch {}
  };

  const handleShippingSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    // Check Cotton Tote Bag rule
    const paidToteBagsCount = cart.reduce((sum, item) => {
      if (!item.isFreeGift && item.category?.toUpperCase() === 'COTTON TOTE BAG') {
        return sum + item.quantity;
      }
      return sum;
    }, 0);
    const hasOtherItems = cart.some(item => !item.isFreeGift && item.category?.toUpperCase() !== 'COTTON TOTE BAG');

    if (paidToteBagsCount > 0 && paidToteBagsCount < 3 && !hasOtherItems) {
      setError('Due to high international shipping costs, minimum order quantity for Cotton Tote Bags is 3 bags (unless purchased with a jacket or other items). Please add more bags to your cart.');
      setLoading(false);
      return;
    }

    try {
      const finalUserId = user?.id;
      const cleanEmail = email.trim();
      if (!user && (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(cleanEmail) || /@(domain\.com|example\.com|test\.com|invalid\.com)$/i.test(cleanEmail))) { setError('Please enter a valid email address.'); setLoading(false); return; }

      // Guest checkout — no account creation, just use email for order confirmation

      const { data: { session } } = await supabase.auth.getSession();
      const token = session?.access_token;

      // We pass the RAW cart total (including tier/coupon) to the backend.
      // The backend will independently verify this total, but we send it for logging/fallback.
      const orderTotalInr = effectiveInr;
      const orderTotalDisplay = Number((effectiveInr * (FX_RATES[currency] || FX_RATES['USD'])).toFixed(2));

      // Inject the globally selected ring to the first item (so the backend picks it up)
      const checkoutItems = cart.map(item => ({ ...item })) as any[];
      if (checkoutItems.length > 0 && selectedGlobalRing) {
        checkoutItems[0].selectedRingUrl = selectedGlobalRing;
      }

      const checkoutFbc = getMetaCookie('_fbc');
      const checkoutFbp = getMetaCookie('_fbp');
      const landingUrl = getMetaLandingUrl();

      // 1. Create order via our API (including Meta attribution so it is saved atomically on the server)
      const orderRes = await fetch('/api/orders', {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          ...(token ? { 'Authorization': `Bearer ${token}` } : {})
        },
        body: JSON.stringify({
          user_id: finalUserId,
          guest_email: cleanEmail,
          items: checkoutItems,
          coupon_code: appliedCoupon?.code,
          total_inr: orderTotalInr,
          display_currency: currency,
          total_display_currency: orderTotalDisplay, // this is the display currency before JaiCoins
          shipping_method: shippingMethod, // pass selected shipping method
          fbp: checkoutFbp || undefined,
          fbc: checkoutFbc || undefined,
          event_source_url: landingUrl || (typeof window !== 'undefined' ? window.location.href : undefined),
          shipping_address: {
            full_name: fullName,
            address_line1: addressLine1,
            address_line2: addressLine2,
            city,
            state,
            postal_code: postalCode,
            country,
            phone
          }
        })
      });

      const orderData = await orderRes.json();
      if (!orderRes.ok) throw new Error(orderData.error);
      const orderId = orderData.orderId;
      if (orderData.orderNumber) setConfirmedOrderNumber(orderData.orderNumber);
      setCreatedOrderId(orderId);

      // Save Meta attribution (fbc/fbp) to DB right now at order creation  the EARLIEST capture point.
      // Even if the customer leaves and returns days later without cookies, fbc is safe in the DB.
      try {
        if (checkoutFbc || checkoutFbp) {
          const attrJson = JSON.stringify({
            fbp: checkoutFbp || undefined,
            fbc: checkoutFbc || undefined,
            capturedAt: 'checkout_shipping_submit',
            eventSourceUrl: landingUrl || (typeof window !== 'undefined' ? window.location.href : undefined),
            userAgent: typeof navigator !== 'undefined' ? navigator.userAgent : undefined,
            trackingCurrency: currency || 'USD',
            trackingAmount: orderTotalDisplay
          });
          fetch('/api/orders/attribution', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ orderId, attrJson }),
            keepalive: true
          }).catch(() => {});
        }
      } catch { /* non-critical */ }

      // 2. Initialize Payment Intent via API (Removed Stripe logic)

        // Track AddPaymentInfo with full user data for EMQ
        const targetEmail = (user?.email || cleanEmail).trim();
        const targetName = (user?.user_metadata?.full_name || fullName || name || '').trim();
        const targetNameParts = targetName.split(/\s+/);
        const activeCurrency = currency || 'USD';
        trackMetaEvent('AddPaymentInfo', {
          value: orderTotalDisplay,
          currency: activeCurrency,
          content_ids: cart.map(item => item.id),
          contents: cart.map(item => ({ id: item.id, quantity: item.quantity })),
          content_type: 'product'
        }, undefined, false, {
          email: targetEmail,
          phone: phone,
          firstName: targetNameParts[0] || undefined,
          lastName: targetNameParts.length > 1 ? targetNameParts.slice(1).join(' ') : undefined,
          city: city,
          state: state,
          zip: postalCode,
          country: country
        });

        // Send Welcome Email
        if (targetEmail && targetEmail.includes('@')) {
          fetch('/api/auth/welcome', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email: targetEmail, name: targetName }),
            keepalive: true
          }).catch(e => console.error('Welcome email failed', e));
        }

        setStep('payment');
    } catch (err: any) {
      setError(err.message || 'Failed to initialize checkout');
    } finally {
      setLoading(false);
    }
  };



  const handlePaymentSuccess = async (orderId: string) => {
    // Free order handling - securely process via backend
    const coinsEarned = 0;
    const coinsUsed = 0;
    
    setLoading(true);
    try {
      await fetch('/api/payments/free-order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderId, coinsUsed, coinsEarned })
      });
      
      const activeCurrency = currency || 'USD';
      trackMetaEvent('Purchase', {
        value: 0,
        currency: activeCurrency,
        content_ids: cart.map(item => item.id),
        contents: cart.map(item => ({ id: item.id, quantity: item.quantity })),
        content_type: 'product',
        order_id: orderId
      }, orderId, true);
      
      confetti({ particleCount: 150, spread: 80, origin: { y: 0.6 } });
      setStep('success');
      clearCart();
    } catch(err) {
      setError("Failed to confirm free order. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm overflow-y-auto pt-10 pb-10">
      <div className="relative w-full max-w-lg rounded-lg glass-card p-8 border-zinc-200 shadow-2xl overflow-hidden flex flex-col my-auto">
        {/* Close Button */}
        <button 
          onClick={onClose}
          className="absolute right-4 top-4 text-zinc-600 hover:text-zinc-900 transition-colors"
        >
          <X className="h-5 w-5" />
        </button>

        {/* Modal Header */}
        <div className="mb-6 shrink-0 border-b border-zinc-300 pb-4">
          <h2 className="text-2xl font-serif font-bold text-zinc-900 tracking-wide">Checkout</h2>
          <p className="text-gold text-xs mt-1 tracking-wider uppercase font-light">Textile Jaipur Secure Export Gateway</p>
        </div>

        {/* Error notification */}
        {error && (
          <div className="mb-4 rounded bg-red-950/30 border border-red-900/50 p-3 text-xs text-red-400 shrink-0">
            <span>{error}</span>
          </div>
        )}

        {/* Steps container */}
        <div className="flex-1 overflow-y-auto pr-1">
          {/* STEP 1: SHIPPING DETAILS */}
          {step === 'shipping' && (
            <form onSubmit={handleShippingSubmit} className="space-y-4">
              <h3 className="text-sm font-semibold text-zinc-800 flex items-center gap-1.5 mb-2 font-serif">
                <MapPin className="h-4 w-4 text-gold" /> Delivery Details
              </h3>


              <div>
                <label className="block text-xs font-semibold text-zinc-600 mb-1">Full Name</label>
                <input
                  type="text"
                  required
                  placeholder="Sarah Mitchell"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full bg-white border border-zinc-300 rounded py-2 px-3 text-sm text-zinc-900 placeholder-zinc-500 focus:outline-none focus:border-gold"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-zinc-600 mb-1">Address Line 1</label>
                <input
                  type="text"
                  required
                  placeholder="123 Export Avenue, Apt 4B"
                  value={addressLine1}
                  onChange={(e) => setAddressLine1(e.target.value)}
                  className="w-full bg-white border border-zinc-300 rounded py-2 px-3 text-sm text-zinc-900 placeholder-zinc-500 focus:outline-none focus:border-gold"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-zinc-600 mb-1">Address Line 2 (Optional)</label>
                  <input
                    type="text"
                    placeholder="Suite, unit, etc."
                    value={addressLine2}
                    onChange={(e) => setAddressLine2(e.target.value)}
                    className="w-full bg-white border border-zinc-300 rounded py-2 px-3 text-sm text-zinc-900 placeholder-zinc-500 focus:outline-none focus:border-gold"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-zinc-600 mb-1">Phone Number</label>
                  <input
                    type="tel"
                    required
                    placeholder="+1 555-0199"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    onBlur={(e) => syncEarlyCheckoutVault(undefined, e.target.value)}
                    className="w-full bg-white border border-zinc-300 rounded py-2 px-3 text-sm text-zinc-900 placeholder-zinc-500 focus:outline-none focus:border-gold"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-zinc-600 mb-1">City</label>
                  <input
                    type="text"
                    required
                    placeholder="New York"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    className="w-full bg-white border border-zinc-300 rounded py-2 px-3 text-sm text-zinc-900 placeholder-zinc-500 focus:outline-none focus:border-gold"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-zinc-600 mb-1">State / Province</label>
                  <input
                    type="text"
                    required
                    placeholder="New York"
                    value={state}
                    onChange={(e) => setState(e.target.value)}
                    className="w-full bg-white border border-zinc-300 rounded py-2 px-3 text-sm text-zinc-900 placeholder-zinc-500 focus:outline-none focus:border-gold"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-zinc-600 mb-1">Postal / Zip Code</label>
                  <input
                    type="text"
                    required
                    placeholder="10001"
                    value={postalCode}
                    onChange={(e) => setPostalCode(e.target.value)}
                    className="w-full bg-white border border-zinc-300 rounded py-2 px-3 text-sm text-zinc-900 placeholder-zinc-500 focus:outline-none focus:border-gold"
                  />
                </div>
                
                <div className="relative">
                  <label className="block text-xs font-semibold text-zinc-600 mb-1">Country</label>
                  <div 
                    onClick={() => setShowCountryDropdown(!showCountryDropdown)}
                    className="w-full bg-white border border-zinc-300 rounded py-2 px-3 text-sm text-zinc-900 cursor-pointer flex justify-between items-center focus-within:border-gold"
                  >
                    <span>{country || 'Select Country'}</span>
                    <span className="text-zinc-400 text-xs">▼</span>
                  </div>
                  
                  {showCountryDropdown && (
                    <div className="absolute z-20 w-full mt-1 bg-white border border-zinc-300 rounded shadow-2xl max-h-48 flex flex-col overflow-hidden">
                      <input 
                        type="text" 
                        autoFocus
                        placeholder="Search country..." 
                        value={countrySearch}
                        onChange={(e) => setCountrySearch(e.target.value)}
                        className="w-full border-b border-zinc-200 py-2 px-3 text-sm text-zinc-900 focus:outline-none bg-zinc-50"
                      />
                      <div className="overflow-y-auto">
                        {COUNTRIES.filter(c => c.toLowerCase().includes(countrySearch.toLowerCase())).map(c => (
                          <div 
                            key={c}
                            onClick={() => {
                              setCountry(c);
                              if (c === 'Mexico') setCurrency('MXN');
                              setShowCountryDropdown(false);
                              setCountrySearch('');
                            }}
                            className="py-2 px-3 text-sm text-zinc-800 hover:bg-gold/10 hover:text-gold cursor-pointer transition-colors"
                          >
                            {c}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {!user && (
                <div className="mb-4">
                  <label className="block text-xs font-semibold text-zinc-600 mb-1">Email Address <span className="text-zinc-400">(for order confirmation & tracking)</span></label>
                  <input
                    type="email"
                    required
                    placeholder="Enter your email address"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    onBlur={(e) => syncEarlyCheckoutVault(e.target.value, undefined)}
                    className="w-full bg-white border border-zinc-300 rounded py-2 px-3 text-sm text-zinc-900 placeholder-zinc-500 focus:outline-none focus:border-gold"
                  />
                  <p className="text-[10px] text-zinc-400 mt-1">We'll send your order summary and tracking link here.</p>
                </div>
              )}

              <div className="mt-4">
                <label className="block text-xs font-semibold text-zinc-600 mb-2">Select Shipping Method</label>
                <div className="flex flex-col gap-3">
                  <label className={`flex items-center justify-between border rounded p-3 cursor-pointer transition-colors ${shippingMethod === 'standard' ? 'border-gold bg-gold/5' : 'border-zinc-200 hover:border-gold/50'}`}>
                    <div className="flex items-center gap-3">
                      <input 
                        type="radio" 
                        name="shipping" 
                        value="standard" 
                        checked={shippingMethod === 'standard'} 
                        onChange={() => setShippingMethod('standard')}
                        className="accent-gold h-4 w-4" 
                      />
                      <div className="flex flex-col">
                        <span className="text-sm font-bold text-zinc-900">Standard Shipping</span>
                        <span className="text-[10px] text-zinc-500">Delivery in 7-10 business days</span>
                      </div>
                    </div>
                    <span className={`text-sm font-bold ${baseStandardUsd === 0 ? 'text-emerald-600' : 'text-zinc-900'}`}>
                      {baseStandardUsd === 0 ? 'Free' : formatPrice(baseStandardUsd / USD_RATE)}
                    </span>
                  </label>
                  
                  <label className={`flex items-center justify-between border rounded p-3 cursor-pointer transition-colors ${shippingMethod === 'express' ? 'border-gold bg-gold/5' : 'border-zinc-200 hover:border-gold/50'}`}>
                    <div className="flex items-center gap-3">
                      <input 
                        type="radio" 
                        name="shipping" 
                        value="express" 
                        checked={shippingMethod === 'express'} 
                        onChange={() => setShippingMethod('express')}
                        className="accent-gold h-4 w-4" 
                      />
                      <div className="flex flex-col">
                        <span className="text-sm font-bold text-zinc-900">UPS Express Delivery</span>
                        <span className="text-[10px] text-zinc-500">Priority processing, 3-5 business days</span>
                      </div>
                    </div>
                    <span className="text-sm font-bold text-zinc-900">{formatPrice(baseExpressUsd / USD_RATE)}</span>
                  </label>
                </div>
              </div>

              <div className="mt-4 pt-2 border-t border-zinc-100">
                <label className="block text-xs font-semibold text-zinc-600 mb-2">Select Payment Method</label>
                <div className="flex gap-4">
                  <label className={`flex-1 border rounded py-3 px-2 cursor-pointer transition-colors border-gold bg-gold/10`}>
                    <input type="radio" name="payment" value="paypal" checked={true} readOnly className="hidden" />
                    <div className="flex flex-col items-center justify-center text-center">
                      <div className="text-sm font-bold text-zinc-900">Credit / Debit Card & PayPal</div>
                      <div className="text-[10px] text-zinc-600 mt-1 font-medium">All major cards accepted securely</div>
                    </div>
                  </label>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 rounded text-xs font-bold text-zinc-950 btn-premium mt-4"
              >
                {loading ? <Loader2 className="h-4 w-4 animate-spin mx-auto" /> : 'Continue to Payment'}
              </button>
            </form>
          )}

          {/* STEP 3: PAYMENT */}
          {step === 'payment' && createdOrderId && (
            <div className="space-y-4">
              <h3 className="text-sm font-semibold text-zinc-800 flex items-center gap-1.5 mb-2 font-serif">
                <CreditCard className="h-4 w-4 text-gold" /> Secure Checkout
              </h3>

              <div className="rounded border border-zinc-300 bg-white p-4 space-y-3 mb-4">
                
                <FreeRingWidget selectedRingUrl={selectedGlobalRing} onSelectRing={setSelectedGlobalRing} />

                {/* Product List Summary */}
                <div className="space-y-2 border-b border-zinc-300 pb-3 mb-3">
                  <h4 className="text-xs font-bold text-zinc-800 uppercase tracking-wider mb-2">Order Items</h4>
                  {cart.map((item, idx) => (
                    <div key={`${item.id}-${item.isFreeGift ? 'free' : 'paid'}-${idx}`} className="flex items-center justify-between gap-3 text-sm mb-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <img 
                          src={getOptimizedUrl(item.images?.[0] || '', 100)} 
                          alt={item.name} 
                          className="w-10 h-10 rounded object-cover shadow-sm flex-shrink-0 border border-zinc-200 bg-zinc-50" 
                        />
                        <div className="min-w-0">
                          <span className="text-zinc-800 leading-tight block truncate">{item.quantity}x {item.name}</span>
                          {item.isFreeGift && (
                            <span className="inline-block mt-0.5 text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded bg-pink-100 text-pink-700 border border-pink-200">
                              Complimentary Gift
                            </span>
                          )}
                        </div>
                      </div>
                      <span className={`text-xs font-bold shrink-0 ${item.isFreeGift ? 'text-pink-600' : 'text-zinc-700'}`}>
                        {item.isFreeGift ? 'FREE' : formatPrice(item.price_inr * item.quantity)}
                      </span>
                    </div>
                  ))}
                  
                  {selectedGlobalRing && (
                    <div className="flex items-center gap-3 mt-3 bg-rose-50/50 p-2 rounded-md border border-rose-100">
                       <img src={selectedGlobalRing} alt="Free Gift" className="w-8 h-8 rounded object-cover shadow-sm" />
                       <div className="flex flex-col">
                         <span className="text-xs font-bold text-rose-700">1x Selected Free Gift</span>
                         <span className="text-[10px] text-rose-600 font-medium">Included with your order</span>
                       </div>
                    </div>
                  )}
                </div>

                <div className="flex justify-between text-sm text-zinc-800">
                  <span>Cart Items Count</span>
                  <span className="text-zinc-900 font-medium">{cart.reduce((a, b) => a + b.quantity, 0)}</span>
                </div>
                <div className="flex justify-between text-sm text-zinc-800">
                  <span>Subtotal</span>
                  <span className="text-zinc-900 font-medium">{formatPrice(getCartSubtotalInr())}</span>
                </div>
                {appliedCoupon && (
                  <div className="flex justify-between text-xs text-amber-500 font-bold">
                    <span>Discount ({appliedCoupon.code})</span>
                    <span>-{appliedCoupon.type === 'percent' ? `${appliedCoupon.value}%` : formatPrice(appliedCoupon.value)}</span>
                  </div>
                )}
                {tierDiscountPercentage > 0 && (
                  <div className="flex justify-between text-xs text-brand-400 font-bold">
                    <span>VIP {userTier} Discount ({tierDiscountPercentage}%)</span>
                    <span>-{formatPrice(getCartSubtotalInr() * (tierDiscountPercentage / 100))}</span>
                  </div>
                )}
                  <div className="flex justify-between text-xs text-zinc-600">
                    <span>{shippingMethod === 'express' ? 'Worldwide UPS Express Shipping' : 'Standard Shipping'}</span>
                    <span className={`font-bold ${shippingMethod === 'standard' && baseStandardUsd === 0 ? 'text-emerald-600' : 'text-zinc-900'}`}>
                      {shippingMethod === 'standard' && baseStandardUsd === 0 ? 'Free' : formatPrice(shippingCostInr)}
                    </span>
                  </div>
                <div className="flex justify-between text-sm font-bold text-zinc-900 border-t border-zinc-300 pt-2 mt-2 font-serif">
                  <span>Total Charges</span>
                  <span className="text-gold">
                    {formatPrice(effectiveInr)}
                  </span>
                </div>
              </div>



              {isInstagramBrowser && (
                <div className="bg-amber-50 border border-amber-200 rounded-lg p-2.5 text-[11px] text-amber-900 flex items-start gap-2 mb-3">
                  <span className="text-sm">💡</span>
                  <span>
                    <strong>Instagram Browser Tip:</strong> For easiest card payment, tap <strong>⋯</strong> in the top-right and select <strong>&quot;Open in Safari / Chrome&quot;</strong>.
                  </span>
                </div>
              )}

              {country === 'Mexico' && (
                <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 text-[11px] text-amber-900 leading-relaxed mb-3">
                  <strong>🇲🇽 Mexico Card Payment Note:</strong> Due to Mexican banking regulations, PayPal requires attaching an email and password to online card payments. You do <strong>not</strong> need a prior PayPal account — on the next screen, simply select <strong>&quot;Create an account&quot;</strong>, enter your debit/credit card details (and digital CVV if required by your bank app), and choose any password to complete your order.
                </div>
              )}

              {paymentMethod === 'paypal' && (() => {
                return (
                  <PayPalPaymentForm 
                    orderId={createdOrderId} 
                    amount={Number((effectiveInr * (FX_RATES[currency] || FX_RATES['USD'])).toFixed(2))}
                    currency={currency}
                    onSuccess={handlePaymentSuccess} 
                    onError={setError} 
                  />
                );
              })()}

              {/* Payment help */}
              <div className="mt-4 space-y-2">
                <div className="flex items-center gap-1.5 justify-center text-[10px] text-zinc-500">
                  <ShieldCheck className="h-4 w-4 text-gold" />
                  <span>Encrypted &amp; Protected by 3D-Secure 2.0</span>
                </div>
                <p className="text-center text-[10px] text-zinc-400 leading-relaxed">
                  Having trouble paying?{' '}
                  <a href="mailto:textileofrajasthan.info@gmail.com" className="text-amber-500 underline underline-offset-2 hover:text-amber-400">
                    Write to us
                  </a>{' '}or{' '}
                  <a href="https://wa.me/918764655537" target="_blank" rel="noopener noreferrer" className="text-green-500 underline underline-offset-2 hover:text-green-400">
                    WhatsApp us
                  </a>
                  {' '}— we handle all payment issues personally.
                </p>
              </div>
            </div>
          )}

          {/* STEP 4: ORDER SUCCESS */}
          {step === 'success' && (
            <div className="text-center py-6 space-y-4">
              <div className="h-16 w-16 bg-emerald-50 border-2 border-emerald-400 rounded-full flex items-center justify-center mx-auto mb-2">
                <CheckCircle2 className="h-8 w-8 text-emerald-500" />
              </div>
              <h3 className="text-xl font-bold text-zinc-900 font-serif">Order Confirmed! 🎉</h3>
              <div className="text-xs text-zinc-600 space-y-1">
                <p className="font-medium">Thank you for shopping with Textile Jaipur!</p>
                <p className="mt-1 text-zinc-500">Order Number: <span className="font-mono text-zinc-800 font-bold text-sm">{confirmedOrderNumber || createdOrderId}</span></p>
                <p className="text-zinc-500">Your order has been received and our Jaipur team will dispatch it shortly.</p>
                <p className="text-zinc-500 mt-1">📧 A confirmation email with your order summary has been sent to <strong>{user?.email || email}</strong></p>
              </div>



              <div className="bg-zinc-50 border border-zinc-200 p-4 rounded text-left max-w-sm mx-auto text-xs space-y-2">
                <div className="flex justify-between">
                  <span className="text-zinc-500">Delivery to:</span>
                  <span className="text-zinc-800 font-medium text-right">{city}, {country}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-zinc-500">Track Order:</span>
                  <a 
                    href={`/track-order?order=${encodeURIComponent(confirmedOrderNumber || '')}&email=${encodeURIComponent(user?.email || email)}`}
                    className="text-amber-600 font-semibold underline"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Track My Order →
                  </a>
                </div>
              </div>

              {/* Support note */}
              <div className="bg-blue-50 border border-blue-100 rounded-lg p-3 text-xs text-blue-700 leading-relaxed">
                <p className="font-semibold mb-1">💬 Need help with your order?</p>
                <p>If you face any issue — wrong item, delay, or payment concern — just reach out to us directly. We&apos;ll take care of everything from our side.</p>
                <div className="flex gap-3 mt-2 justify-center">
                  <a href="mailto:textileofrajasthan.info@gmail.com" className="text-blue-600 underline underline-offset-2 font-medium">Email Us</a>
                  <span className="text-blue-300">|</span>
                  <a href="https://wa.me/918764655537" target="_blank" rel="noopener noreferrer" className="text-green-600 underline underline-offset-2 font-medium">WhatsApp</a>
                </div>
              </div>

              <button
                onClick={onClose}
                className="py-2.5 px-6 rounded text-xs font-bold text-zinc-950 btn-premium mt-2"
              >
                Continue Shopping
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
