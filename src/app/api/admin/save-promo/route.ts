import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

export const dynamic = 'force-dynamic';

function getSupabaseClient(preferServiceRole = true) {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
  const key = preferServiceRole
    ? (process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '')
    : (process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '');
  if (!supabaseUrl || !key) return null;
  return createClient(supabaseUrl, key);
}

export async function GET() {
  try {
    const supabase = getSupabaseClient(true);
    if (!supabase) {
      return NextResponse.json({ config: null }, { headers: { 'Cache-Control': 'no-store' } });
    }
    const { data, error } = await supabase
      .from('site_settings')
      .select('value')
      .eq('key', 'SYS_COMBO_OFFER')
      .maybeSingle();

    if (error) throw error;
    return NextResponse.json(
      { config: data?.value || null },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (error: any) {
    console.error('Fetch promo config error:', error);
    return NextResponse.json({ config: null }, { headers: { 'Cache-Control': 'no-store' } });
  }
}

export async function POST(request: NextRequest) {
  try {
    const payload = await request.json();
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
    const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
    if (!supabaseUrl || !supabaseServiceKey) {
      return NextResponse.json({ error: 'Missing environment variables' }, { status: 500 });
    }
    const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey);

    // If Authorization header is present, verify admin role
    const authHeader = request.headers.get('Authorization');
    if (authHeader) {
      const token = authHeader.replace(/^Bearer\s+/i, '').trim();
      if (token) {
        const { data: { user }, error: authErr } = await supabaseAdmin.auth.getUser(token);
        if (authErr || !user) {
          return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
        }
        const { data: profile } = await supabaseAdmin
          .from('profiles')
          .select('role')
          .eq('id', user.id)
          .single();
        if (profile?.role !== 'admin') {
          return NextResponse.json({ error: 'Forbidden: Admin access required' }, { status: 403 });
        }
      }
    }

    const sanitized = {
      is_active: Boolean(payload?.is_active),
      required_qty: Math.max(1, parseInt(String(payload?.required_qty ?? '2'), 10) || 2),
      required_category: String(payload?.required_category ?? '').trim(),
      reward_category: String(payload?.reward_category ?? '').trim(),
    };

    if (sanitized.is_active && !sanitized.reward_category) {
      return NextResponse.json(
        { error: 'Please select a Free Reward Category before enabling the promotion.' },
        { status: 400 }
      );
    }

    const { error } = await supabaseAdmin.from('site_settings').upsert({
      key: 'SYS_COMBO_OFFER',
      value: sanitized,
      updated_at: new Date().toISOString()
    }, { onConflict: 'key' });
    if (error) throw error;
    return NextResponse.json({ success: true, config: sanitized });
  } catch (error: any) {
    console.error('Save promo error:', error);
    return NextResponse.json({ error: error.message || 'Failed to save promo config' }, { status: 500 });
  }
}
