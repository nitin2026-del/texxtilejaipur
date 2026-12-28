import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { handlePaymentSuccess } from '@/lib/paymentSuccessHandler';
import { getCookieFromHeader } from '@/lib/metaVault';

const CASHFREE_API_VERSION = '2025-01-01';

const supabaseAdmin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL || '',
  process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || ''
);

function getCashfreeConfig() {
  const appId = (process.env.CASHFREE_APP_ID || '').trim();
  const secretKey = (process.env.CASHFREE_SECRET_KEY || '').trim();
  const envRaw = (process.env.CASHFREE_ENV || 'production').trim().toLowerCase();
  const isSandbox = envRaw === 'sandbox' || envRaw === 'test';
  const baseUrl = isSandbox
    ? 'https://sandbox.cashfree.com/pg'
    : 'https://api.cashfree.com/pg';
  const mode: 'sandbox' | 'production' = isSandbox ? 'sandbox' : 'production';
  return { appId, secretKey, baseUrl, mode };
}

function cleanPhone(raw?: string | null): string {
  const digits = String(raw || '').replace(/\D/g, '');
  if (digits.length >= 10 && digits.length <= 15) return digits;
  if (digits.length > 15) return digits.slice(-12);
  return '9999999999';
}

function cleanCustomerId(orderId: string, userId?: string | null): string {
  const raw = userId || orderId;
  return String(raw).replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 45) || 'guest_buyer';
}

export async function POST(req: NextRequest) {
  try {
    const { appId, secretKey, baseUrl, mode } = getCashfreeConfig();
    if (!appId || !secretKey) {
      return NextResponse.json(
        { error: 'Cashfree is not configured yet. Please add CASHFREE_APP_ID and CASHFREE_SECRET_KEY in Vercel.' },
        { status: 500 }
      );
    }

    const body = await req.json();
    const {
      action,
      orderId,
      cashfreeOrderId,
      currency,
      fbp,
      fbc,
      eventSourceUrl: clientEventSourceUrl,
      testEventCode,
    } = body;

    const cfHeaders = {
      Accept: 'application/json',
      'Content-Type': 'application/json',
      'x-api-version': CASHFREE_API_VERSION,
      'x-client-id': appId,
      'x-client-secret': secretKey,
    };

    // ─── VERIFY PAYMENT AFTER REDIRECT ───
    if (action === 'verify') {
      if (!orderId) {
        return NextResponse.json({ error: 'Missing orderId for Cashfree verification' }, { status: 400 });
      }

      const { data: existingOrder } = await supabaseAdmin
        .from('orders')
        .select('id, order_number, payment_id, payment_status, guest_email, user_id, total, display_currency, total_display_currency, shipping_addresses (full_name, phone, country, postal_code, city, state), order_items (product_id, quantity)')
        .eq('id', orderId)
        .single();

      if (!existingOrder) {
        return NextResponse.json({ error: 'Order not found' }, { status: 404 });
      }

      const targetCfOrderId = String(cashfreeOrderId || existingOrder.payment_id || '').trim();
      if (!targetCfOrderId) {
        return NextResponse.json({ error: 'Missing Cashfree order reference' }, { status: 400 });
      }

      const verifyRes = await fetch(
        `${baseUrl}/orders/${encodeURIComponent(targetCfOrderId)}/payments`,
        {
          method: 'GET',
          headers: cfHeaders,
          cache: 'no-store',
        }
      );
      const paymentsList = await verifyRes.json();
      if (!verifyRes.ok) {
        console.error('[Cashfree Verify] Error:', paymentsList);
        return NextResponse.json(
          { error: paymentsList?.message || 'Could not verify Cashfree payment status' },
          { status: 400 }
        );
      }

      const txArray = Array.isArray(paymentsList) ? paymentsList : [];
      const successTx = txArray.find((t: any) => String(t?.payment_status || '').toUpperCase() === 'SUCCESS');
      const isAlreadyPaid =
        existingOrder.payment_status === 'paid' || existingOrder.payment_status === 'completed';

      if (!successTx && !isAlreadyPaid) {
        const pendingTx = txArray.find((t: any) => String(t?.payment_status || '').toUpperCase() === 'PENDING');
        return NextResponse.json(
          {
            success: false,
            status: pendingTx ? 'PENDING' : 'FAILED',
            error: pendingTx
              ? 'Payment is still being confirmed by your bank. Please wait a moment.'
              : 'Payment was not completed.',
          },
          { status: 400 }
        );
      }

      await supabaseAdmin
        .from('payments')
        .update({ status: 'completed' })
        .eq('order_id', orderId)
        .eq('gateway', 'cashfree');

      const rawIp = req.headers.get('x-forwarded-for') || req.headers.get('x-real-ip');
      const clientIp = typeof rawIp === 'string' ? rawIp.split(',')[0].trim() : undefined;
      const userAgent = req.headers.get('user-agent') || undefined;
      const cookieHeader = req.headers.get('cookie');
      const resolvedFbp = fbp || getCookieFromHeader(cookieHeader, '_fbp');
      const resolvedFbc = fbc || getCookieFromHeader(cookieHeader, '_fbc');
      const rawTrackingAmount = Number(existingOrder.total_display_currency) || Number(existingOrder.total) || 0;

      const metaData = {
        fbp: resolvedFbp,
        fbc: resolvedFbc,
        clientIp: typeof clientIp === 'string' ? clientIp : undefined,
        userAgent,
        trackingCurrency: String(existingOrder.display_currency || 'INR').toUpperCase(),
        trackingAmount: Number(rawTrackingAmount.toFixed(2)),
        testEventCode,
      };

      await handlePaymentSuccess(orderId, supabaseAdmin, metaData);

      let email = existingOrder.guest_email || '';
      if (!email && existingOrder.user_id) {
        const { data: userData } = await supabaseAdmin.auth.admin.getUserById(existingOrder.user_id);
        email = userData?.user?.email || '';
      }
      const shipAddr = (Array.isArray(existingOrder.shipping_addresses)
        ? existingOrder.shipping_addresses[0]
        : existingOrder.shipping_addresses) as any || {};

      return NextResponse.json(
        {
          success: true,
          status: 'SUCCESS',
          order_number: existingOrder.order_number || orderId,
          order_total: Number(rawTrackingAmount.toFixed(2)),
          currency: String(existingOrder.display_currency || 'INR').toUpperCase(),
          items: existingOrder.order_items || [],
          customer: {
            email,
            name: shipAddr?.full_name || '',
            phone: shipAddr?.phone || '',
            country: shipAddr?.country || '',
            zip: shipAddr?.postal_code || '',
            city: shipAddr?.city || '',
            state: shipAddr?.state || '',
          },
        },
        { status: 200 }
      );
    }

    // ─── CREATE CASHFREE ORDER (REDIRECT CHECKOUT) ───
    if (!orderId) {
      return NextResponse.json({ error: 'Missing required orderId' }, { status: 400 });
    }

    const { data: order } = await supabaseAdmin
      .from('orders')
      .select(
        `id, order_number, user_id, total, display_currency, total_display_currency, guest_email,
         shipping_addresses (full_name, phone, city, state, postal_code, country)`
      )
      .eq('id', orderId)
      .single();

    if (!order) {
      return NextResponse.json({ error: 'Order not found' }, { status: 404 });
    }

    // Always charge server-verified INR amount (works for both Indian UPI/Cards & international cards when enabled).
    const secureTotalInr = Number((Number(order.total || 0)).toFixed(2));
    if (secureTotalInr < 1) {
      return NextResponse.json({ error: 'Invalid order amount for Cashfree' }, { status: 400 });
    }

    let buyerEmail = String(order.guest_email || '').trim().toLowerCase();
    if (!buyerEmail && order.user_id) {
      try {
        const { data: userData } = await supabaseAdmin.auth.admin.getUserById(order.user_id);
        buyerEmail = String(userData?.user?.email || '').trim().toLowerCase();
      } catch {
        // non-blocking
      }
    }
    if (!buyerEmail || !buyerEmail.includes('@')) {
      buyerEmail = 'textileofrajasthan.info@gmail.com';
    }

    const ship = (Array.isArray(order.shipping_addresses)
      ? order.shipping_addresses[0]
      : order.shipping_addresses) as any || {};

    const cfOrderId = `cf_${String(order.order_number || order.id.slice(0, 8)).replace(/[^a-zA-Z0-9_-]/g, '')}_${Date.now().toString().slice(-6)}`;
    const siteUrl = 'https://www.textilejaipur.com';

    const cfPayload = {
      order_id: cfOrderId,
      order_amount: secureTotalInr,
      order_currency: 'INR',
      customer_details: {
        customer_id: cleanCustomerId(order.id, order.user_id),
        customer_name: String(ship?.full_name || 'Guest Customer').trim().slice(0, 100) || 'Guest Customer',
        customer_email: buyerEmail,
        customer_phone: cleanPhone(ship?.phone),
      },
      order_meta: {
        return_url: `${siteUrl}/payment/success?provider=cashfree&order_id=${encodeURIComponent(orderId)}&cf_order_id=${encodeURIComponent(cfOrderId)}`,
        notify_url: `${siteUrl}/api/webhooks/cashfree`,
      },
      order_note: `Textile Jaipur Order ${order.order_number || order.id}`,
      order_tags: {
        supabase_order_id: orderId,
      },
    };

    const cfRes = await fetch(`${baseUrl}/orders`, {
      method: 'POST',
      headers: cfHeaders,
      body: JSON.stringify(cfPayload),
    });
    const cfData = await cfRes.json();

    if (!cfRes.ok || !cfData?.payment_session_id) {
      console.error('[Cashfree CreateOrder] Error:', cfData);
      return NextResponse.json(
        { error: cfData?.message || 'Failed to initiate Cashfree payment' },
        { status: 400 }
      );
    }

    // Update Supabase order reference
    await supabaseAdmin
      .from('orders')
      .update({
        payment_id: cfOrderId,
        payment_method: 'cashfree',
      })
      .eq('id', orderId);

    // Save Meta attribution snapshot so webhook or redirect return always preserves _fbc/_fbp/IP/UA
    const rawIp = req.headers.get('x-forwarded-for') || req.headers.get('x-real-ip');
    const clientIp = typeof rawIp === 'string' ? rawIp.split(',')[0].trim() : undefined;
    const userAgent = req.headers.get('user-agent') || undefined;
    const cookieHeader = req.headers.get('cookie');
    const resolvedFbp = fbp || getCookieFromHeader(cookieHeader, '_fbp');
    const resolvedFbc = fbc || getCookieFromHeader(cookieHeader, '_fbc');
    const cookieLanding = getCookieFromHeader(cookieHeader, '_tj_landing');
    const eventSourceUrl = clientEventSourceUrl || cookieLanding || req.headers.get('referer') || undefined;
    const displayCurr = String(order.display_currency || currency || 'INR').toUpperCase();
    const displayAmt = Number(order.total_display_currency) || secureTotalInr;

    const metaJson = JSON.stringify({
      fbp: resolvedFbp,
      fbc: resolvedFbc,
      clientIp,
      userAgent,
      eventSourceUrl,
      trackingCurrency: displayCurr,
      trackingAmount: Number(displayAmt.toFixed(2)),
      ...(testEventCode ? { testEventCode } : {}),
    });

    await supabaseAdmin.from('payments').insert({
      order_id: orderId,
      gateway: 'cashfree',
      provider: 'cashfree',
      provider_transaction_id: cfOrderId,
      amount: secureTotalInr,
      currency: 'INR',
      status: 'pending',
      razorpay_order_id: metaJson,
    });

    return NextResponse.json(
      {
        paymentSessionId: cfData.payment_session_id,
        cashfreeOrderId: cfOrderId,
        mode,
      },
      { status: 200 }
    );
  } catch (err: any) {
    console.error('[Cashfree API] Error:', err);
    return NextResponse.json(
      { error: err?.message || 'Cashfree payment initialization failed' },
      { status: 500 }
    );
  }
}
