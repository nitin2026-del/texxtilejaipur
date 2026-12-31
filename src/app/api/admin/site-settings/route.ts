import { NextRequest, NextResponse } from 'next/server';
import { verifyAdminRequest } from '@/lib/adminSecurity';
import { enforceBotAndRateLimit } from '@/lib/rateLimit';

const ALLOWED_KEYS = new Set([
  'SYS_BANNER_CONFIG',
  'SYS_FREE_RING_IMAGES',
  'SYS_VIDEO_LOOKS',
  'SYS_ARTISAN_VIDEO',
  'SYS_CATEGORY_DESCRIPTIONS',
  'SYS_COMBO_OFFER',
  'SYS_STYLE_RECOMMENDATIONS',
]);

export async function POST(req: NextRequest) {
  const rl = enforceBotAndRateLimit(req, 'admin_site_settings', 30, 60_000);
  if (rl) return rl;

  try {
    const body = await req.json();
    const key = String(body?.key || '').trim();
    const value = body?.value;

    if (!ALLOWED_KEYS.has(key)) {
      return NextResponse.json({ error: 'Disallowed settings key' }, { status: 400 });
    }

    const auth = await verifyAdminRequest(req, {
      actionLabel: `Updated store setting: ${key}`,
    });
    if (!auth.ok) return auth.response;

    const { error } = await auth.supabaseAdmin.from('site_settings').upsert(
      {
        key,
        value,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'key' }
    );

    if (error) throw error;
    return NextResponse.json({ success: true });
  } catch (err: any) {
    console.error('[AdminSiteSettings] Save failed:', err);
    return NextResponse.json({ error: err.message || 'Failed to save setting' }, { status: 500 });
  }
}
