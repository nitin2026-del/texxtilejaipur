'use client';

import React, { useEffect, useState, Suspense } from 'react';
import { useParams, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { PayPalPaymentForm } from '@/components/PayPalPaymentForm';
import { getOptimizedUrl } from '@/utils/imageUtils';
import {
  ShieldCheck,
  CheckCircle2,
  Loader2,
  MapPin,
  ArrowLeft,
} from 'lucide-react';

const CURRENCY_SYMBOLS: Record<string, string> = {
  INR: '₹',
  USD: '$',
  EUR: '€',
  GBP: '£',
  AED: 'د.إ',
  AUD: 'A$',
  NZD: 'NZ$',
  CAD: 'C$',
  MXN: 'MX$',
};

function ExpressOrderResumeInner() {
  const params = useParams();
  const searchParams = useSearchParams();
  const orderId = String(params?.orderId || '');
  const token = String(searchParams?.get('token') || '');

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [payError, setPayError] = useState('');
  const [orderInfo, setOrderInfo] = useState<any>(null);

  useEffect(() => {
    if (!orderId || !token) {
      setError('This saved selection link is incomplete.');
      setLoading(false);
      return;
    }
    fetch(
      `/api/orders/resume?orderId=${encodeURIComponent(orderId)}&token=${encodeURIComponent(token)}`,
      { cache: 'no-store' }
    )
      .then(async (r) => {
        const data = await r.json();
        if (!r.ok) throw new Error(data.error || 'Unable to load your saved selection');
        setOrderInfo(data);
      })
      .catch((e: any) => setError(e.message || 'Unable to load your saved selection'))
      .finally(() => setLoading(false));
  }, [orderId, token]);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#FAF6EE] flex flex-col items-center justify-center p-6 text-zinc-900">
        <Loader2 className="h-10 w-10 animate-spin text-stone-700 mb-3" />
        <p className="text-sm font-serif text-zinc-700">Loading your saved selection…</p>
      </div>
    );
  }

  if (error || !orderInfo) {
    return (
      <div className="min-h-screen bg-[#FAF6EE] flex flex-col items-center justify-center p-6 text-center">
        <div className="max-w-md bg-white rounded-2xl border border-stone-200 p-8 shadow-sm space-y-4">
          <h1 className="text-2xl font-serif text-zinc-900">Selection Unavailable</h1>
          <p className="text-xs text-zinc-600 leading-relaxed">
            {error || 'We could not find this saved selection.'}
          </p>
          <Link
            href="/collection"
            className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-zinc-900 text-white text-xs font-bold uppercase tracking-wider"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Visit Atelier Collection
          </Link>
        </div>
      </div>
    );
  }

  const sym = CURRENCY_SYMBOLS[orderInfo.currency] || '$';

  if (orderInfo.alreadyPaid) {
    return (
      <div className="min-h-screen bg-[#FAF6EE] flex flex-col items-center justify-center p-6 text-center">
        <div className="max-w-md bg-white rounded-2xl border border-emerald-200 p-8 shadow-sm space-y-4">
          <CheckCircle2 className="h-14 w-14 text-emerald-600 mx-auto" />
          <h1 className="text-2xl font-serif text-zinc-900">Thank You — Order Confirmed!</h1>
          <p className="text-xs text-zinc-600 leading-relaxed">
            Order <strong>{orderInfo.orderNumber}</strong> is already confirmed and our Jaipur artisans are preparing your piece.
          </p>
          <Link
            href="/collection"
            className="inline-flex items-center justify-center px-6 py-3 rounded-xl bg-zinc-900 text-white text-xs font-bold uppercase tracking-wider"
          >
            Continue Exploring
          </Link>
        </div>
      </div>
    );
  }

  return (
    <main className="min-h-screen bg-[#FAF6EE] py-10 px-4 sm:px-6 text-zinc-900">
      <div className="max-w-lg mx-auto space-y-5">
        <div className="text-center space-y-1.5">
          <Link href="/" className="inline-block text-xs tracking-[0.25em] uppercase text-stone-600 font-semibold">
            Textile Jaipur · Rajasthan
          </Link>
          <h1 className="text-2xl sm:text-3xl font-serif text-zinc-900">
            Your Saved Selection, {orderInfo.firstName}
          </h1>
          {orderInfo.city && (
            <p className="text-xs text-zinc-500 flex items-center justify-center gap-1">
              <MapPin className="h-3.5 w-3.5 text-stone-600" />
              Delivery details saved for {orderInfo.city}
              {orderInfo.country ? `, ${orderInfo.country}` : ''}
            </p>
          )}
        </div>

        <div className="bg-white rounded-2xl border border-stone-200/90 shadow-md p-5 sm:p-7 space-y-5">
          <div className="space-y-3 border-b border-stone-200 pb-4">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-stone-500">
              Reference · {orderInfo.orderNumber}
            </div>

            {(orderInfo.items || []).map((item: any, idx: number) => (
              <div key={`${item.id}-${idx}`} className="flex items-center gap-3.5">
                {item.image ? (
                  <img
                    src={getOptimizedUrl(item.image, 200)}
                    alt={item.name}
                    className="h-16 w-14 rounded-lg object-cover border border-stone-200 shrink-0"
                  />
                ) : (
                  <div className="h-16 w-14 rounded-lg bg-stone-100 border border-stone-200 shrink-0" />
                )}
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-serif text-zinc-900 line-clamp-2">{item.name}</p>
                  <p className="text-xs text-zinc-500">
                    Qty: {item.quantity} · Hand-embroidered in Jaipur
                  </p>
                </div>
              </div>
            ))}
          </div>

          <div className="bg-stone-50 rounded-xl p-4 border border-stone-200/80 space-y-1.5">
            <div className="flex items-center justify-between text-xs text-stone-600">
              <span>Tracked Worldwide UPS Express Shipping</span>
              <span className="font-semibold text-emerald-700">Complimentary</span>
            </div>
            <div className="flex items-center justify-between text-base font-bold text-zinc-900 pt-1.5 border-t border-stone-200">
              <span>Total</span>
              <span>
                {sym}
                {Number(orderInfo.finalAmount).toFixed(2)} {orderInfo.currency}
              </span>
            </div>
          </div>

          {payError && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 font-medium">
              {payError}
            </div>
          )}

          <div className="bg-zinc-950 rounded-2xl p-4">
            <PayPalPaymentForm
              orderId={orderInfo.orderId}
              amount={Number(orderInfo.finalAmount)}
              currency={orderInfo.currency}
              onSuccess={() => {
                window.location.href = `/payment/success?order_id=${orderInfo.orderId}`;
              }}
              onError={(msg) => setPayError(msg)}
            />
          </div>

          <div className="text-center space-y-1.5 pt-1">
            <p className="text-[11px] text-zinc-500 flex items-center justify-center gap-1.5">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
              14-Day Return Policy · All Customs Handled by Our Jaipur Team
            </p>
            <p className="text-[11px] text-zinc-500">
              Would you like measurements, daylight videos, or payment assistance?{' '}
              <a
                href={`https://wa.me/918764655537?text=${encodeURIComponent(
                  `Hello Textile Jaipur team, I had a question regarding my piece (${orderInfo.orderNumber}).`
                )}`}
                target="_blank"
                rel="noopener noreferrer"
                className="text-stone-800 font-semibold underline"
              >
                Message our Studio on WhatsApp →
              </a>
            </p>
          </div>
        </div>
      </div>
    </main>
  );
}

export default function ExpressOrderResumePage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#FAF6EE] flex flex-col items-center justify-center p-6 text-zinc-900">
          <Loader2 className="h-10 w-10 animate-spin text-stone-700 mb-3" />
          <p className="text-sm font-serif text-zinc-700">Loading your saved selection…</p>
        </div>
      }
    >
      <ExpressOrderResumeInner />
    </Suspense>
  );
}
