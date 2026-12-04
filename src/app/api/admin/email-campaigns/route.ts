import { NextRequest, NextResponse } from 'next/server';
import nodemailer from 'nodemailer';
import { verifyAdminRequest } from '@/lib/adminSecurity';
import { enforceBotAndRateLimit } from '@/lib/rateLimit';
import {
  buildCheckoutRecoveryEmail,
  buildNewsletterCollectorEmail,
  NewsletterProductCard,
} from '@/lib/marketingEmails';
import { createRecoveryToken } from '@/app/api/orders/resume/route';

export const dynamic = 'force-dynamic';

const HISTORY_KEY = 'SYS_EMAIL_CAMPAIGN_HISTORY';
const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || 'https://www.textilejaipur.com';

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

interface CampaignHistory {
  checkoutSent: Record<string, { email: string; sentAt: string }>;
  newsletterSent: Record<string, { sentAt: string }>;
}

function createMailer() {
  const host = process.env.SMTP_HOST || 'smtp.gmail.com';
  const port = parseInt(process.env.SMTP_PORT || '587', 10);
  const user = process.env.SMTP_USER || '';
  const pass = process.env.SMTP_PASS || '';
  if (!user || !pass) {
    throw new Error('SMTP email credentials are missing in environment variables');
  }
  return {
    user,
    transporter: nodemailer.createTransport({
      host,
      port,
      secure: false,
      auth: { user, pass },
    }),
  };
}

function isPlaceholderEmail(email: string): boolean {
  const clean = String(email || '').trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(clean)) return true;
  return /@(domain\.com|example\.com|test\.com|invalid\.com)$/i.test(clean);
}

async function loadHistory(sb: any): Promise<CampaignHistory> {
  const { data } = await sb
    .from('site_settings')
    .select('value')
    .eq('key', HISTORY_KEY)
    .maybeSingle();
  return {
    checkoutSent: data?.value?.checkoutSent || {},
    newsletterSent: data?.value?.newsletterSent || {},
  };
}

async function saveHistory(sb: any, history: CampaignHistory): Promise<void> {
  await sb.from('site_settings').upsert(
    {
      key: HISTORY_KEY,
      value: history,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'key' }
  );
}

async function fetchFeaturedNewsletterProducts(sb: any): Promise<NewsletterProductCard[]> {
  const { data: rows } = await sb
    .from('products')
    .select('id, name, display_rank, categories(name), product_images(url, is_primary, display_order)')
    .order('display_rank', { ascending: true, nullsFirst: false })
    .limit(18);

  const valid = ((rows as any[]) || []).filter((p) => {
    const catName = String(
      Array.isArray(p.categories) ? p.categories[0]?.name : p.categories?.name || ''
    ).toLowerCase();
    return !catName.includes('bag');
  });

  return valid.slice(0, 4).map((p) => {
    const imgs = ((p.product_images as any[]) || [])
      .filter((im) => im?.url && !/\.(mp4|webm|mov|ogg)(\?.*)?$/i.test(im.url))
      .sort((a, b) => {
        if (a.is_primary && !b.is_primary) return -1;
        if (!a.is_primary && b.is_primary) return 1;
        return (a.display_order || 0) - (b.display_order || 0);
      })
      .map((im) => im.url);

    return {
      id: p.id,
      name: p.name,
      imageUrl: imgs[0] || '',
    };
  });
}

async function buildOrderEmailData(sb: any, orderId: string, customNote?: string) {
  const { data: order, error } = await sb
    .from('orders')
    .select(
      `id, order_number, user_id, guest_email, status, payment_status, subtotal, total, shipping_cost, display_currency, total_display_currency,
       shipping_addresses(full_name, city, country),
       order_items(id, product_id, quantity, price_at_time, products(name, product_images(url, is_primary, display_order)))`
    )
    .eq('id', orderId)
    .maybeSingle();

  if (error || !order) throw new Error('Order not found');

  let email = String(order.guest_email || '').trim().toLowerCase();
  if (!email && order.user_id) {
    const { data: u } = await sb.auth.admin.getUserById(order.user_id);
    email = String(u?.user?.email || '').trim().toLowerCase();
  }

  const ship = Array.isArray(order.shipping_addresses)
    ? order.shipping_addresses[0]
    : (order.shipping_addresses as any);
  const fullName = String(ship?.full_name || '').trim();
  const firstName = fullName.split(/\s+/)[0] || 'there';

  const items = ((order.order_items as any[]) || [])
    .filter((oi) => Number(oi.price_at_time) > 0)
    .map((oi) => {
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
        name: prod?.name || 'Handcrafted Artisan Jacket',
        quantity: oi.quantity || 1,
        imageUrl: imgs[0] || '',
      };
    });

  const curr = String(order.display_currency || 'USD').toUpperCase();
  const fx = FX_RATES[curr] || FX_RATES.USD;
  const totalInr = Number(order.total) || 6200;
  const totalAmount =
    Number(order.total_display_currency) > 0
      ? Number(Number(order.total_display_currency).toFixed(2))
      : Number((totalInr * fx).toFixed(2));

  const token = createRecoveryToken(order.id);
  const resumeUrl = `${SITE_URL}/pay/${order.id}?token=${encodeURIComponent(token)}`;

  const rendered = buildCheckoutRecoveryEmail({
    firstName,
    orderNumber: order.order_number || order.id.slice(0, 8).toUpperCase(),
    city: ship?.city || '',
    country: ship?.country || '',
    currency: curr,
    totalAmount,
    resumeUrl,
    items,
    customPersonalNote: customNote,
  });

  return {
    order,
    recipientEmail: email,
    firstName,
    resumeUrl,
    ...rendered,
  };
}

export async function GET(req: NextRequest) {
  const rl = enforceBotAndRateLimit(req, 'admin_email_campaigns_get', 30, 60_000);
  if (rl) return rl;

  const auth = await verifyAdminRequest(req);
  if (!auth.ok) return auth.response;

  try {
    const sb = auth.supabaseAdmin;
    const history = await loadHistory(sb);
    const featured = await fetchFeaturedNewsletterProducts(sb);

    const newsletterSample = buildNewsletterCollectorEmail({
      subscriberEmail: 'reader@example.com',
      featuredProducts: featured,
    });

    const { data: sampleUnpaid } = await sb
      .from('orders')
      .select('id')
      .neq('payment_status', 'paid')
      .neq('payment_status', 'completed')
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    let checkoutSample: { subject: string; html: string } | null = null;
    if (sampleUnpaid?.id) {
      const built = await buildOrderEmailData(sb, sampleUnpaid.id);
      checkoutSample = { subject: built.subject, html: built.html };
    } else {
      checkoutSample = buildCheckoutRecoveryEmail({
        firstName: 'Sarah',
        orderNumber: 'TJ-849201',
        city: 'London',
        country: 'United Kingdom',
        currency: 'USD',
        totalAmount: 65.05,
        resumeUrl: `${SITE_URL}/collection`,
        items: [
          {
            name: 'Hand-Embroidered Velvet Suzani Statement Jacket',
            quantity: 1,
            imageUrl: featured[0]?.imageUrl || '',
          },
        ],
      });
    }

    return NextResponse.json(
      {
        history,
        checkoutPreview: checkoutSample,
        newsletterPreview: newsletterSample,
      },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (err: any) {
    console.error('[EmailCampaigns GET] Error:', err);
    return NextResponse.json({ error: err.message || 'Failed to load email studio' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const rl = enforceBotAndRateLimit(req, 'admin_email_campaigns_post', 20, 60_000);
  if (rl) return rl;

  try {
    const body = await req.json();
    const action = String(body?.action || '');

    if (action === 'preview') {
      const auth = await verifyAdminRequest(req);
      if (!auth.ok) return auth.response;

      const sb = auth.supabaseAdmin;
      if (body.type === 'checkout') {
        let targetOrderId = String(body.orderId || '').trim();
        if (!targetOrderId) {
          const { data: latest } = await sb
            .from('orders')
            .select('id')
            .neq('payment_status', 'paid')
            .neq('payment_status', 'completed')
            .order('created_at', { ascending: false })
            .limit(1)
            .maybeSingle();
          targetOrderId = latest?.id || '';
        }
        if (targetOrderId) {
          const built = await buildOrderEmailData(sb, targetOrderId, body.customNote);
          return NextResponse.json({ subject: built.subject, html: built.html, resumeUrl: built.resumeUrl });
        }
      }

      const featured = await fetchFeaturedNewsletterProducts(sb);
      const nl = buildNewsletterCollectorEmail({
        subscriberEmail: 'reader@example.com',
        subjectLine: body.subjectLine,
        headline: body.headline,
        customIntro: body.customIntro,
        featuredProducts: featured,
      });
      return NextResponse.json(nl);
    }

    if (action === 'send_checkout_single') {
      const orderId = String(body?.orderId || '').trim();
      const testEmail = String(body?.testEmail || '').trim().toLowerCase();

      const auth = await verifyAdminRequest(req, {
        actionLabel: testEmail
          ? `Sent test studio note to ${testEmail}`
          : `Sent 1-click personal studio note for unpaid order ${orderId.slice(0, 8)}`,
      });
      if (!auth.ok) return auth.response;

      if (!orderId) {
        return NextResponse.json({ error: 'Order ID is required' }, { status: 400 });
      }

      const sb = auth.supabaseAdmin;
      const built = await buildOrderEmailData(sb, orderId, body?.customNote);
      const toEmail = testEmail || built.recipientEmail;

      if (!toEmail || isPlaceholderEmail(toEmail)) {
        return NextResponse.json(
          { error: 'This order does not have a valid customer email address.' },
          { status: 400 }
        );
      }

      const { user: smtpUser, transporter } = createMailer();
      await transporter.sendMail({
        from: `"Textile Jaipur Team" <${smtpUser}>`,
        to: toEmail,
        subject: testEmail ? `[TEST] ${built.subject}` : built.subject,
        html: built.html,
      });

      if (!testEmail) {
        const history = await loadHistory(sb);
        history.checkoutSent[orderId] = {
          email: toEmail,
          sentAt: new Date().toISOString(),
        };
        await saveHistory(sb, history);
      }

      return NextResponse.json({
        success: true,
        sentTo: toEmail,
        sentAt: new Date().toISOString(),
        resumeUrl: built.resumeUrl,
      });
    }

    if (action === 'send_checkout_bulk') {
      const resendAlreadySent = Boolean(body?.resendAlreadySent);

      const auth = await verifyAdminRequest(req, {
        actionLabel: 'Sent 1-click personal studio notes to unpaid checkouts',
      });
      if (!auth.ok) return auth.response;

      const sb = auth.supabaseAdmin;
      const history = await loadHistory(sb);

      const { data: allOrders, error } = await sb
        .from('orders')
        .select('id, order_number, guest_email, user_id, payment_status, created_at')
        .order('created_at', { ascending: false })
        .limit(200);

      if (error) throw error;

      const paidEmails = new Set<string>();
      for (const o of allOrders || []) {
        if (o.payment_status === 'paid' || o.payment_status === 'completed') {
          const em = String(o.guest_email || '').trim().toLowerCase();
          if (em) paidEmails.add(em);
        }
      }

      const seenUnpaidEmails = new Set<string>();
      const candidateOrderIds: string[] = [];
      let skippedAlreadyPaid = 0;
      let skippedAlreadySent = 0;

      for (const o of allOrders || []) {
        if (o.payment_status === 'paid' || o.payment_status === 'completed') continue;
        const em = String(o.guest_email || '').trim().toLowerCase();
        if (!em || isPlaceholderEmail(em)) continue;

        if (paidEmails.has(em)) {
          skippedAlreadyPaid++;
          continue;
        }
        if (seenUnpaidEmails.has(em)) continue;
        seenUnpaidEmails.add(em);

        const alreadyEmailedThisPerson =
          Boolean(history.checkoutSent[o.id]) ||
          Object.values(history.checkoutSent).some((entry) => entry.email?.toLowerCase() === em);

        if (!resendAlreadySent && alreadyEmailedThisPerson) {
          skippedAlreadySent++;
          continue;
        }

        candidateOrderIds.push(o.id);
      }

      const { user: smtpUser, transporter } = createMailer();
      let sentCount = 0;
      let failedCount = 0;

      for (const oid of candidateOrderIds.slice(0, 40)) {
        try {
          const built = await buildOrderEmailData(sb, oid, body?.customNote);
          if (!built.recipientEmail || isPlaceholderEmail(built.recipientEmail)) continue;

          await transporter.sendMail({
            from: `"Textile Jaipur Team" <${smtpUser}>`,
            to: built.recipientEmail,
            subject: built.subject,
            html: built.html,
          });

          history.checkoutSent[oid] = {
            email: built.recipientEmail,
            sentAt: new Date().toISOString(),
          };
          sentCount++;
        } catch (e) {
          console.error('[BulkCheckoutRecovery] Failed for order', oid, e);
          failedCount++;
        }
      }

      await saveHistory(sb, history);
      return NextResponse.json({
        success: true,
        sentCount,
        failedCount,
        skippedAlreadyPaid,
        skippedAlreadySent,
        history,
      });
    }

    if (action === 'send_newsletter_single' || action === 'send_newsletter_bulk') {
      const testEmail = String(body?.testEmail || '').trim().toLowerCase();
      const targetEmail = String(body?.email || '').trim().toLowerCase();
      const resendAlreadySent = Boolean(body?.resendAlreadySent);

      const auth = await verifyAdminRequest(req, {
        actionLabel:
          action === 'send_newsletter_bulk'
            ? 'Sent 1-click Jaipur Courtyard artisan letter to newsletter subscribers'
            : `Sent Jaipur Courtyard artisan letter to ${testEmail || targetEmail}`,
      });
      if (!auth.ok) return auth.response;

      const sb = auth.supabaseAdmin;
      const featured = await fetchFeaturedNewsletterProducts(sb);
      const history = await loadHistory(sb);
      const { user: smtpUser, transporter } = createMailer();

      if (action === 'send_newsletter_single') {
        const recipient = testEmail || targetEmail;
        if (!recipient || isPlaceholderEmail(recipient)) {
          return NextResponse.json({ error: 'Valid recipient email is required' }, { status: 400 });
        }

        const rendered = buildNewsletterCollectorEmail({
          subscriberEmail: recipient,
          subjectLine: body?.subjectLine,
          headline: body?.headline,
          customIntro: body?.customIntro,
          featuredProducts: featured,
        });

        await transporter.sendMail({
          from: `"Textile Jaipur Team" <${smtpUser}>`,
          to: recipient,
          subject: testEmail ? `[TEST] ${rendered.subject}` : rendered.subject,
          html: rendered.html,
        });

        if (!testEmail) {
          history.newsletterSent[recipient] = {
            sentAt: new Date().toISOString(),
          };
          await saveHistory(sb, history);
        }

        return NextResponse.json({
          success: true,
          sentTo: recipient,
          sentAt: new Date().toISOString(),
          history,
        });
      }

      const { data: subs, error: subsErr } = await sb
        .from('newsletters')
        .select('email')
        .order('created_at', { ascending: false });

      if (subsErr) throw subsErr;

      const uniqueSubscribers = Array.from(
        new Set(
          ((subs as any[]) || [])
            .map((s) => String(s.email || '').trim().toLowerCase())
            .filter((em) => !isPlaceholderEmail(em))
        )
      );

      let sentCount = 0;
      let skippedAlreadySent = 0;
      let failedCount = 0;

      for (const em of uniqueSubscribers.slice(0, 150)) {
        if (!resendAlreadySent && history.newsletterSent[em]) {
          skippedAlreadySent++;
          continue;
        }
        try {
          const rendered = buildNewsletterCollectorEmail({
            subscriberEmail: em,
            subjectLine: body?.subjectLine,
            headline: body?.headline,
            customIntro: body?.customIntro,
            featuredProducts: featured,
          });

          await transporter.sendMail({
            from: `"Textile Jaipur Team" <${smtpUser}>`,
            to: em,
            subject: rendered.subject,
            html: rendered.html,
          });

          history.newsletterSent[em] = {
            sentAt: new Date().toISOString(),
          };
          sentCount++;
        } catch (e) {
          console.error('[NewsletterBulk] Failed for', em, e);
          failedCount++;
        }
      }

      await saveHistory(sb, history);
      return NextResponse.json({
        success: true,
        sentCount,
        skippedAlreadySent,
        failedCount,
        history,
      });
    }

    return NextResponse.json({ error: 'Unknown campaign action' }, { status: 400 });
  } catch (err: any) {
    console.error('[EmailCampaigns POST] Error:', err);
    return NextResponse.json({ error: err.message || 'Email campaign failed' }, { status: 500 });
  }
}
