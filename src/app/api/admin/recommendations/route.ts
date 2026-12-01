import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { verifyAdminRequest } from '@/lib/adminSecurity';
import { enforceBotAndRateLimit } from '@/lib/rateLimit';

const SETTINGS_KEY = 'SYS_STYLE_RECOMMENDATIONS';

export async function GET() {
  try {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
    const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';
    if (!supabaseUrl || !supabaseAnonKey) {
      return NextResponse.json({ rules: {} });
    }
    const supabase = createClient(supabaseUrl, supabaseAnonKey);
    const { data } = await supabase
      .from('site_settings')
      .select('value')
      .eq('key', SETTINGS_KEY)
      .maybeSingle();

    return NextResponse.json({ rules: data?.value || {} });
  } catch (error: any) {
    console.error('Fetch recommendations error:', error);
    return NextResponse.json({ rules: {} });
  }
}

export async function POST(request: NextRequest) {
  const rl = enforceBotAndRateLimit(request, 'admin_recommendations', 20, 60_000);
  if (rl) return rl;

  try {
    const auth = await verifyAdminRequest(request, {
      actionLabel: 'Updated Style Finder recommendation rules',
    });
    if (!auth.ok) return auth.response;

    const payload = await request.json();
    const { error } = await auth.supabaseAdmin.from('site_settings').upsert(
      {
        key: SETTINGS_KEY,
        value: payload.rules || payload,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'key' }
    );

    if (error) throw error;
    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error('Save recommendations error:', error);
    return NextResponse.json({ error: error.message || 'Failed to save recommendations' }, { status: 500 });
  }
}
