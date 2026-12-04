import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseServiceClient, hmacSign } from '@/lib/adminSecurity';
import { enforceBotAndRateLimit } from '@/lib/rateLimit';

export const dynamic = 'force-dynamic';

const FX_RATES: Record<string, number> = {
  INR: 1,
  USD: 0.0104,
  EUR: 0.0091,
  GBP: 0.0079,
  AED: 0.03948,
  AUD: 0.01615,
  NZD: 0.02,
  CAD: 0.0165,
  MXN: 0.193648,
};

export function createRecoveryToken(orderId: string): string {
  return hmacSign(`saved-selection:${orderId}`).slice(0, 32);
}

export function verifyRecoveryToken(orderId: string, token: string): boolean {
  const clean = String(token || '').trim();
  if (clean.length !== 32) return false;
  const expected = createRecoveryToken(orderId);
  try {
    return crypto.timingSafeEqual(Buffer.from(clean, 'utf8'), Buffer.from(expected, 'utf8'));
  } catch {
    return false;
  }
}

export async function GET(req: NextRequest) {
  const rl = enforceBotAndRateLimit(req, 'public_order_resume', 25, 300_000);
  if (rl) return rl;

  try {
    const { searchParams } = new URL(req.url);
    const orderId = String(searchParams.get('orderId') || '').trim();
    const token = String(searchParams.get('token') || '').trim();

    if (!orderId || !/^[0-9a-f-]{36}$/i.test(orderId)) {
      return NextResponse.json({ error: 'Invalid order link' }, { status: 400 });
    }

    if (!verifyRecoveryToken(orderId, token)) {
      return NextResponse.json({ error: 'Invalid or expired link' }, { status: 403 });
    }

    const sb = getSupabaseServiceClient();
    const { data: order, error } = await sb
      .from('orders')
      .select(
        `id, order_number, status, payment_status, subtotal, shipping_cost, total, display_currency, total_display_currency,
         shipping_addresses(full_name, city, country),
         order_items(id, product_id, quantity, price_at_time, products(id, name, product_images(url, is_primary, display_order)))`
      )
      .eq('id', orderId)
      .maybeSingle();

    if (error || !order) {
      return NextResponse.json({ error: 'Order not found' }, { status: 404 });
    }

    const alreadyPaid =
      order.payment_status === 'paid' || order.payment_status === 'completed';

    const items = ((order.order_items as any[]) || []).map((oi) => {
      const prod = Array.isArray(oi.products) ? oi.products[0] : oi.products;
      const imgs = ((prod?.product_images as any[]) || [])
        .filter((im) => im?.url && !/\.(mp4|webm|mov|ogg)(\?.*)?$/i.test(im.url))
        .sort((a, b) => {
          if (a.is_primary && !b.is_primary) return -1;
          if (!a.is_primary && b.is_primary) return 1;
          return (a.display_order || 0) - (b.display_order || 0);
        })
        .map((im) => im.url);

      return {
        id: oi.product_id,
        name: prod?.name || 'Handcrafted Artisan Garment',
        quantity: oi.quantity || 1,
        price_inr: Number(oi.price_at_time) || 0,
        image: imgs[0] || '',
        isFreeGift: Number(oi.price_at_time) === 0,
      };
    });

    const curr = String(order.display_currency || 'USD').toUpperCase();
    const fx = FX_RATES[curr] || FX_RATES.USD;
    const totalInr = Number(order.total) || 0;
    const finalDisplayAmount =
      Number(order.total_display_currency) > 0
        ? Number(Number(order.total_display_currency).toFixed(2))
        : Number((totalInr * fx).toFixed(2));

    const ship = Array.isArray(order.shipping_addresses)
      ? order.shipping_addresses[0]
      : (order.shipping_addresses as any);
    const firstName = String(ship?.full_name || '').trim().split(/\s+/)[0] || 'Friend';

    return NextResponse.json({
      orderId: order.id,
      orderNumber: order.order_number,
      alreadyPaid,
      firstName,
      city: ship?.city || '',
      country: ship?.country || '',
      currency: curr,
      finalAmount: finalDisplayAmount,
      items,
    });
  } catch (err: any) {
    console.error('[OrderResumeAPI] Error:', err);
    return NextResponse.json({ error: 'Unable to load saved selection' }, { status: 500 });
  }
}
