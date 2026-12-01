import { NextRequest, NextResponse } from 'next/server';
import { verifyAdminRequest } from '@/lib/adminSecurity';
import { enforceBotAndRateLimit } from '@/lib/rateLimit';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const rl = enforceBotAndRateLimit(req, 'admin_backup_export', 5, 300_000);
  if (rl) return rl;

  const auth = await verifyAdminRequest(req, {
    actionLabel: 'Downloaded encrypted/HTTPS full store backup JSON',
  });
  if (!auth.ok) return auth.response;

  try {
    const sb = auth.supabaseAdmin;
    const [
      { data: products },
      { data: productImages },
      { data: categories },
      { data: coupons },
      { data: blogs },
      { data: banners },
      { data: settings },
      { data: orders },
    ] = await Promise.all([
      sb.from('products').select('*').order('display_rank', { ascending: true }),
      sb.from('product_images').select('*'),
      sb.from('categories').select('*'),
      sb.from('coupons').select('*'),
      sb.from('blogs').select('*'),
      sb.from('banners').select('*'),
      sb
        .from('site_settings')
        .select('key, value, updated_at')
        .neq('key', 'SYS_ADMIN_SECURITY_VAULT'),
      sb
        .from('orders')
        .select('id, order_number, status, payment_status, total, subtotal, guest_email, tracking_number, shipping_provider, created_at')
        .order('created_at', { ascending: false })
        .limit(1000),
    ]);

    const payload = {
      exportedAt: new Date().toISOString(),
      exportedBy: auth.user.email,
      store: 'Textile Jaipur (https://www.textilejaipur.com)',
      counts: {
        products: products?.length || 0,
        categories: categories?.length || 0,
        coupons: coupons?.length || 0,
        blogs: blogs?.length || 0,
        orders: orders?.length || 0,
      },
      data: {
        categories: categories || [],
        products: products || [],
        product_images: productImages || [],
        coupons: coupons || [],
        blogs: blogs || [],
        banners: banners || [],
        site_settings: settings || [],
        orders: orders || [],
      },
    };

    const dateStamp = new Date().toISOString().slice(0, 10);
    return new NextResponse(JSON.stringify(payload, null, 2), {
      status: 200,
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Content-Disposition': `attachment; filename="textilejaipur-backup-${dateStamp}.json"`,
        'Cache-Control': 'no-store',
      },
    });
  } catch (err: any) {
    console.error('[AdminBackup] Export failed:', err);
    return NextResponse.json({ error: err.message || 'Backup export failed' }, { status: 500 });
  }
}
