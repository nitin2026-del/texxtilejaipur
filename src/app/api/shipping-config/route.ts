import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { verifyAdminRequest } from '@/lib/adminSecurity';
import { enforceBotAndRateLimit } from '@/lib/rateLimit';

const supabaseAdmin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL || '',
  process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || ''
);

const CONFIG_CODE = 'SYS_SHIPPING_CONFIG';

export async function GET() {
  try {
    const { data, error } = await supabaseAdmin
      .from('coupons')
      .select('*')
      .eq('code', CONFIG_CODE)
      .single();

    if (error || !data) {
      return NextResponse.json({
        standard_price: 0,
        express_price: 10,
        is_free_shipping: true,
      });
    }

    return NextResponse.json({
      standard_price: data.min_order_value || 0,
      express_price: data.discount_value || 0,
      is_free_shipping: data.usage_limit === 1,
    });
  } catch {
    return NextResponse.json({
      standard_price: 0,
      express_price: 10,
      is_free_shipping: true,
    });
  }
}

export async function POST(req: NextRequest) {
  const rl = enforceBotAndRateLimit(req, 'admin_shipping_config', 20, 60_000);
  if (rl) return rl;

  try {
    const { standard_price, express_price, is_free_shipping } = await req.json();

    const auth = await verifyAdminRequest(req, {
      actionLabel: `Updated global shipping rates (Free: ${Boolean(is_free_shipping)}, Std: ${standard_price}, Exp: ${express_price})`,
    });
    if (!auth.ok) return auth.response;

    const { data: existing } = await auth.supabaseAdmin
      .from('coupons')
      .select('id')
      .eq('code', CONFIG_CODE)
      .maybeSingle();

    const payload = {
      code: CONFIG_CODE,
      discount_type: 'fixed',
      discount_value: Number(express_price) || 0,
      min_order_value: Number(standard_price) || 0,
      usage_limit: is_free_shipping ? 1 : 0,
      is_active: false,
    };

    if (existing) {
      await auth.supabaseAdmin.from('coupons').update(payload).eq('id', existing.id);
    } else {
      await auth.supabaseAdmin.from('coupons').insert([payload]);
    }

    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
