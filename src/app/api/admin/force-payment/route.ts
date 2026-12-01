import { NextRequest, NextResponse } from 'next/server';
import { handlePaymentSuccess } from '@/lib/paymentSuccessHandler';
import { verifyAdminRequest } from '@/lib/adminSecurity';
import { enforceBotAndRateLimit } from '@/lib/rateLimit';

export async function POST(req: NextRequest) {
  const rl = enforceBotAndRateLimit(req, 'admin_force_payment', 10, 60_000);
  if (rl) return rl;

  try {
    const { orderId } = await req.json();

    const auth = await verifyAdminRequest(req, {
      actionLabel: `Manual admin payment override for order ${String(orderId || '').slice(0, 12)}`,
    });
    if (!auth.ok) return auth.response;

    if (!orderId) {
      return NextResponse.json({ error: 'Order ID is required' }, { status: 400 });
    }

    // Call fulfillment logic with skipCapi: true to prevent polluting Meta conversion metrics
    await handlePaymentSuccess(orderId, auth.supabaseAdmin, { skipCapi: true });

    await auth.supabaseAdmin.from('payments').insert({
      order_id: orderId,
      gateway: 'admin_override',
      amount: 0,
      status: 'completed',
    });

    return NextResponse.json({ success: true, message: 'Payment success simulated!' });
  } catch (error: any) {
    console.error('Force payment API error:', error);
    return NextResponse.json({ error: error.message || 'Internal Server Error' }, { status: 500 });
  }
}
