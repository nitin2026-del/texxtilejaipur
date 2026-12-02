import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { verifyAdminRequest } from '@/lib/adminSecurity';
import { enforceBotAndRateLimit } from '@/lib/rateLimit';
import { normalizeComboOfferConfig } from '@/utils/promoUtils';

export const dynamic = 'force-dynamic';

function getSupabaseClient(preferServiceRole = true) {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
  const key = preferServiceRole
    ? process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || ''
    : process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';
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
    const normalized = data?.value ? normalizeComboOfferConfig(data.value) : null;
    return NextResponse.json(
      { config: normalized },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (error: any) {
    console.error('Fetch promo config error:', error);
    return NextResponse.json({ config: null }, { headers: { 'Cache-Control': 'no-store' } });
  }
}

export async function POST(request: NextRequest) {
  const rl = enforceBotAndRateLimit(request, 'admin_save_promo', 25, 60_000);
  if (rl) return rl;

  try {
    const payload = await request.json();
    const normalized = normalizeComboOfferConfig(payload);

    if (!normalized) {
      return NextResponse.json({ error: 'Invalid promotion payload' }, { status: 400 });
    }

    const activeRules = normalized.rules.filter((r) => r.is_active);
    if (normalized.is_active) {
      if (activeRules.length === 0) {
        return NextResponse.json(
          { error: 'Please add and enable at least 1 promotion rule before turning on Promotions.' },
          { status: 400 }
        );
      }
      const missingReward = activeRules.find((r) => !r.reward_category.trim());
      if (missingReward) {
        return NextResponse.json(
          { error: 'Every enabled promotion rule must have a Free Reward Category selected.' },
          { status: 400 }
        );
      }
    }

    const ruleSummary = activeRules
      .map(
        (r) =>
          `Buy ${r.required_qty} (${r.required_categories.join('+') || 'Any'}) → ${r.reward_qty} Free ${r.reward_category}`
      )
      .join('; ');

    const auth = await verifyAdminRequest(request, {
      actionLabel: `Updated Promotions (${normalized.is_active ? 'Enabled' : 'Disabled'}: ${ruleSummary || 'No active rules'})`,
    });
    if (!auth.ok) return auth.response;

    const { error } = await auth.supabaseAdmin.from('site_settings').upsert(
      {
        key: 'SYS_COMBO_OFFER',
        value: normalized,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'key' }
    );
    if (error) throw error;
    return NextResponse.json({ success: true, config: normalized });
  } catch (error: any) {
    console.error('Save promo error:', error);
    return NextResponse.json({ error: error.message || 'Failed to save promo config' }, { status: 500 });
  }
}
