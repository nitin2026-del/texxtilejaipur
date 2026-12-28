import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';
import { createClient } from '@supabase/supabase-js';
import { handlePaymentSuccess } from '@/lib/paymentSuccessHandler';

const supabaseAdmin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL || '',
  process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || ''
);

function verifyCashfreeSignature(rawBody: string, timestamp: string | null, signature: string | null, secretKey: string): boolean {
  if (!timestamp || !signature || !secretKey) return false;
  const signedPayload = timestamp + rawBody;
  const expectedSignature = crypto
    .createHmac('sha256', secretKey)
    .update(signedPayload)
    .digest('base64');
  try {
    return crypto.timingSafeEqual(
      Buffer.from(expectedSignature),
      Buffer.from(signature)
    );
  } catch {
    return false;
  }
}

export async function POST(req: NextRequest) {
  try {
    const secretKey = (process.env.CASHFREE_SECRET_KEY || '').trim();
    const rawBody = await req.text();
    const timestamp = req.headers.get('x-webhook-timestamp');
    const signature = req.headers.get('x-webhook-signature');

    if (!verifyCashfreeSignature(rawBody, timestamp, signature, secretKey)) {
      console.error('[Cashfree Webhook] Invalid signature');
      return NextResponse.json({ error: 'Invalid signature' }, { status: 400 });
    }

    const body = JSON.parse(rawBody);
    const eventType = String(body?.type || '');
    const cfOrder = body?.data?.order;
    const cfPayment = body?.data?.payment;
    const cfOrderId = cfOrder?.order_id;
    const supabaseOrderId = cfOrder?.order_tags?.supabase_order_id;

    if (
      eventType === 'PAYMENT_SUCCESS_WEBHOOK' &&
      String(cfPayment?.payment_status || '').toUpperCase() === 'SUCCESS'
    ) {
      // Small delay so customer's browser redirect to /payment/success runs first with live cookies
      await new Promise((resolve) => setTimeout(resolve, 5000));

      let targetOrderId: string | null = supabaseOrderId || null;
      if (!targetOrderId && cfOrderId) {
        const { data: orderRow } = await supabaseAdmin
          .from('orders')
          .select('id')
          .eq('payment_id', cfOrderId)
          .maybeSingle();
        targetOrderId = orderRow?.id || null;
      }

      if (targetOrderId) {
        const { data: ord } = await supabaseAdmin
          .from('orders')
          .select('id, payment_status')
          .eq('id', targetOrderId)
          .maybeSingle();

        if (ord && ord.payment_status !== 'paid' && ord.payment_status !== 'completed') {
          await supabaseAdmin
            .from('payments')
            .update({ status: 'completed' })
            .eq('order_id', ord.id)
            .eq('gateway', 'cashfree');
          await handlePaymentSuccess(ord.id, supabaseAdmin, { isWebhook: true });
        }
      }
    }

    return NextResponse.json({ received: true }, { status: 200 });
  } catch (err: any) {
    console.error('[Cashfree Webhook] Error:', err);
    return NextResponse.json({ error: 'Webhook processing error' }, { status: 500 });
  }
}
