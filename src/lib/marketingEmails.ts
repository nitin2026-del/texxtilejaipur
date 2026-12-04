export interface CheckoutEmailItem {
  name: string;
  quantity: number;
  imageUrl?: string;
}

export interface CheckoutRecoveryEmailParams {
  firstName: string;
  orderNumber: string;
  city?: string;
  country?: string;
  currency: string;
  totalAmount: number;
  resumeUrl: string;
  items: CheckoutEmailItem[];
  customPersonalNote?: string;
}

export interface NewsletterProductCard {
  id: string;
  name: string;
  imageUrl: string;
  category?: string;
}

export interface NewsletterEmailParams {
  subscriberEmail: string;
  subjectLine?: string;
  headline?: string;
  customIntro?: string;
  featuredProducts: NewsletterProductCard[];
}

const CURRENCY_SYMBOLS: Record<string, string> = {
  INR: '₹',
  USD: '$',
  EUR: '€',
  GBP: '£',
  AED: 'AED ',
  AUD: 'A$',
  NZD: 'NZ$',
  CAD: 'C$',
  MXN: 'MX$',
};

function escapeHtml(str: string): string {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function toProxyImg(url?: string, width = 360): string {
  const clean = String(url || '').trim();
  if (!clean) return '';
  if (clean.includes('images.weserv.nl')) return clean;
  return `https://images.weserv.nl/?url=${encodeURIComponent(clean)}&w=${width}&q=85&output=jpg`;
}

/**
 * EMAIL #1 — PERSONAL STUDIO NOTE FOR UNPAID CHECKOUTS
 * Zero discounts, zero promo codes, zero sales banners.
 * Reads like a warm, genuine personal note from the Textile Jaipur artisans & studio team,
 * sharing what makes their hand-embroidered piece truly one-of-a-kind and offering personal help
 * (daylight videos, exact measurements, or 1-click saved checkout if a payment screen error occurred).
 */
export function buildCheckoutRecoveryEmail(params: CheckoutRecoveryEmailParams): {
  subject: string;
  html: string;
} {
  const firstName = escapeHtml(params.firstName || 'there');
  const sym = CURRENCY_SYMBOLS[params.currency] || '$';
  const totalStr = `${sym}${Number(params.totalAmount).toFixed(2)} ${escapeHtml(params.currency)}`;
  const firstItemName = params.items[0]?.name || 'hand-embroidered jacket';

  const subject = `A personal note from our Jaipur studio (${params.orderNumber})`;

  const itemsRowsHtml = (params.items || [])
    .map((item) => {
      const img = toProxyImg(item.imageUrl, 240);
      return `
        <tr>
          <td style="padding: 12px 0; border-bottom: 1px solid #ede6da; width: 74px; vertical-align: middle;">
            ${
              img
                ? `<img src="${img}" alt="${escapeHtml(item.name)}" width="62" height="76" style="display:block; width:62px; height:76px; object-fit:cover; border-radius:6px; border:1px solid #e2dacb;" />`
                : ''
            }
          </td>
          <td style="padding: 12px 10px; border-bottom: 1px solid #ede6da; vertical-align: middle;">
            <div style="font-family: Georgia, serif; font-size: 15px; color: #26221e; line-height: 1.4;">
              ${escapeHtml(item.name)}
            </div>
            <div style="font-family: Arial, sans-serif; font-size: 12px; color: #78716c; margin-top: 3px;">
              Qty: ${item.quantity} · One-of-a-kind artisan needlework
            </div>
          </td>
        </tr>
      `;
    })
    .join('');

  const destinationPhrase = params.country
    ? `to ${escapeHtml(params.city ? `${params.city}, ${params.country}` : params.country)}`
    : 'worldwide';

  const customNoteHtml = params.customPersonalNote
    ? `<p style="font-size: 15px; color: #292524; line-height: 1.8; margin: 0 0 18px;">${escapeHtml(params.customPersonalNote)}</p>`
    : '';

  const html = `
<!DOCTYPE html>
<html>
<body style="margin:0; padding:24px 12px; background-color:#f7f4ee;">
  <div style="max-width:580px; margin:0 auto; background-color:#ffffff; border:1px solid #e6dfd3; border-radius:8px; padding:36px 34px; font-family:Georgia, serif; color:#292524;">
    
    <div style="border-bottom:1px solid #ebe4d8; padding-bottom:16px; margin-bottom:26px;">
      <span style="font-size:16px; letter-spacing:2px; color:#26221e; text-transform:uppercase;">Textile Jaipur</span>
      <span style="font-family:Arial, sans-serif; font-size:11px; color:#8c8275; display:block; margin-top:4px;">
        Artisan Hand-Embroidery Studio · Jaipur, Rajasthan
      </span>
    </div>

    <p style="font-size:16px; color:#1c1917; margin:0 0 18px;">
      Hello ${firstName},
    </p>

    <p style="font-family:Arial, sans-serif; font-size:14px; color:#3f3a34; line-height:1.8; margin:0 0 16px;">
      Thank you so much for visiting our studio and appreciating <strong>${escapeHtml(firstItemName)}</strong>. Seeing people from around the world connect with traditional Rajasthani handwork truly means a great deal to our makers.
    </p>

    <p style="font-family:Arial, sans-serif; font-size:14px; color:#3f3a34; line-height:1.8; margin:0 0 18px;">
      What makes our pieces special is the quiet human time inside every garment: our master family artisans here in Jaipur spend <strong>3 to 7 full days</strong> guiding every motif stitch by stitch using heritage <em>aari</em> chain-stitch and Suzani needlework, finished with soft, breathable pure cotton lining. Because nothing is computer-stamped on a factory line, every jacket carries its own character and no two pieces in the world are ever identical.
    </p>

    ${customNoteHtml}

    <!-- Subtle Piece Reference -->
    <div style="background-color:#fcfaf6; border:1px solid #ebe4d8; border-radius:8px; padding:14px 18px; margin:22px 0;">
      <div style="font-family:Arial, sans-serif; font-size:11px; color:#8c8275; text-transform:uppercase; letter-spacing:1px; margin-bottom:4px;">
        The Piece You Selected · ${escapeHtml(params.orderNumber)}
      </div>
      <table style="width:100%; border-collapse:collapse;">
        ${itemsRowsHtml}
      </table>
      <div style="font-family:Arial, sans-serif; font-size:12px; color:#57534e; padding-top:10px;">
        Includes complimentary tracked UPS Express delivery ${destinationPhrase} (5–9 business days), with all customs and export paperwork taken care of on our side.
      </div>
    </div>

    <p style="font-family:Arial, sans-serif; font-size:14px; color:#3f3a34; line-height:1.8; margin:0 0 18px;">
      We noticed the payment step didn’t complete earlier, so we wanted to check in gently — <strong>did a payment or card error get in your way, or was there anything you were unsure about?</strong>
    </p>

    <p style="font-family:Arial, sans-serif; font-size:14px; color:#3f3a34; line-height:1.8; margin:0 0 22px;">
      If you would like <strong>exact garment measurements</strong>, <strong>close-up videos of this piece in natural daylight</strong>, or personal help with payment, just <strong>reply directly to this email</strong> (or message us on <a href="https://wa.me/918764655537" style="color:#26221e; text-decoration:underline;">WhatsApp</a>) and we will be happy to share them with you.
    </p>

    <p style="font-family:Arial, sans-serif; font-size:14px; color:#3f3a34; line-height:1.8; margin:0 0 18px;">
      And if it was simply a technical hiccup and you’d still like to make this piece yours, we kept your delivery details saved here (${totalStr}) so you don’t need to fill out the form again:
    </p>

    <div style="margin:24px 0 26px;">
      <a href="${params.resumeUrl}" style="display:inline-block; background-color:#26221e; color:#ffffff; text-decoration:none; font-family:Arial, sans-serif; font-size:13px; font-weight:bold; letter-spacing:0.8px; padding:13px 26px; border-radius:6px;">
        View Your Saved Selection →
      </a>
    </div>

    <p style="font-family:Arial, sans-serif; font-size:14px; color:#57534e; line-height:1.8; margin:0 0 24px;">
      If you simply decided to wait, please don’t worry at all — thank you sincerely just for valuing handmade Indian craft.
    </p>

    <div style="border-top:1px solid #ebe4d8; padding-top:18px; font-family:Arial, sans-serif; font-size:13px; color:#44403c; line-height:1.6;">
      Warmest regards,<br/>
      <strong style="color:#1c1917;">Textile Jaipur Team</strong><br/>
      <span style="font-size:12px; color:#8c8275;">Jaipur, Rajasthan · <a href="https://www.textilejaipur.com" style="color:#6b5b45; text-decoration:none;">textilejaipur.com</a></span>
    </div>

  </div>
</body>
</html>
  `.trim();

  return { subject, html };
}

/**
 * EMAIL #2 — NEWSLETTER ARTISAN STORY LETTER ("NOTES FROM OUR JAIPUR COURTYARD")
 * Completely different design, layout, and story from the Checkout note — and ZERO coupons,
 * ZERO discounts, ZERO promotional language!
 * Connects deeply with textile & embroidery lovers about the craft, natural fabrics, and
 * human artistry behind Textile Jaipur.
 */
export function buildNewsletterCollectorEmail(params: NewsletterEmailParams): {
  subject: string;
  html: string;
} {
  const subject =
    params.subjectLine?.trim() ||
    'Notes from our Jaipur Courtyard: The Hands Behind Every Stitch';

  const headline =
    params.headline?.trim() ||
    'Why No Two Jackets Leaving Our Rajasthan Courtyard Are Ever Alike';

  const intro =
    params.customIntro?.trim() ||
    'Every morning in our Jaipur workshop begins not with machines, but with sunlight across wooden tables, skeins of dyed thread, and artisans whose families have practiced Suzani, Aari chain-stitch, and hand-block printing for generations.';

  const cards = (params.featuredProducts || []).slice(0, 4);
  const productRows: string[] = [];
  for (let i = 0; i < cards.length; i += 2) {
    const left = cards[i];
    const right = cards[i + 1];

    const renderCell = (item?: NewsletterProductCard) => {
      if (!item) return `<td style="width:50%; padding:8px;"></td>`;
      const img = toProxyImg(item.imageUrl, 360);
      const url = `https://www.textilejaipur.com/product/${encodeURIComponent(item.id)}`;
      return `
        <td style="width:50%; padding:8px; vertical-align:top;">
          <div style="background:#ffffff; border:1px solid #e7ddd0; border-radius:8px; overflow:hidden;">
            <a href="${url}" style="text-decoration:none; display:block;">
              ${
                img
                  ? `<img src="${img}" alt="${escapeHtml(item.name)}" width="250" height="290" style="width:100%; height:225px; object-fit:cover; display:block;" />`
                  : `<div style="width:100%; height:225px; background:#f3ece1;"></div>`
              }
            </a>
            <div style="padding:12px 14px 14px;">
              <div style="font-family:Georgia, serif; font-size:14px; color:#26221e; line-height:1.4; min-height:38px;">
                ${escapeHtml(item.name)}
              </div>
              <div style="margin-top:8px;">
                <a href="${url}" style="font-family:Arial, sans-serif; font-size:12px; color:#7c3a27; text-decoration:underline;">
                  See the embroidery details →
                </a>
              </div>
            </div>
          </div>
        </td>
      `;
    };

    productRows.push(`<tr>${renderCell(left)}${renderCell(right)}</tr>`);
  }

  const html = `
<!DOCTYPE html>
<html>
<body style="margin:0; padding:24px 12px; background-color:#f2ebe1;">
  <div style="max-width:610px; margin:0 auto; background-color:#fcf9f4; border:1px solid #e3d7c6; font-family:Georgia, serif; color:#292524;">
    
    <!-- Warm Terracotta-Sandstone Story Header -->
    <div style="background-color:#4a251d; padding:32px 30px; text-align:center; color:#ffffff;">
      <div style="font-family:Arial, sans-serif; font-size:10px; letter-spacing:3px; text-transform:uppercase; color:#e6ccb2; margin-bottom:8px;">
        NOTES FROM OUR COURTYARD · JAIPUR, RAJASTHAN
      </div>
      <h1 style="margin:0; font-size:26px; letter-spacing:2.5px; font-weight:normal; color:#ffffff;">
        TEXTILE JAIPUR
      </h1>
    </div>

    <!-- Artisan Essay Body -->
    <div style="padding:34px 32px 22px;">
      <h2 style="margin:0 0 16px; font-size:22px; color:#1c1917; line-height:1.4; font-weight:normal;">
        ${escapeHtml(headline)}
      </h2>

      <p style="font-family:Arial, sans-serif; font-size:14px; color:#44403c; line-height:1.85; margin:0 0 16px;">
        ${escapeHtml(intro)}
      </p>

      <p style="font-family:Arial, sans-serif; font-size:14px; color:#44403c; line-height:1.85; margin:0 0 22px;">
        When you hold a truly hand-embroidered piece, you can feel the difference immediately — the raised texture of dense silk and cotton embroidery threads, the warmth of plush winter velvet or quilted cotton, and the gentle variations of a human hand guiding the needle for days.
      </p>

      <!-- Our 3 Craft Specialties -->
      <div style="background-color:#f5ede1; border-left:3px solid #7c3a27; padding:18px 20px; margin:22px 0; font-family:Arial, sans-serif; font-size:13px; color:#3f3a34; line-height:1.7;">
        <div style="font-family:Georgia, serif; font-size:15px; color:#26221e; font-weight:bold; margin-bottom:10px;">
          What Defines Every Piece From Our Atelier:
        </div>
        <div style="margin-bottom:8px;">
          <strong>• Generational Suzani &amp; Aari Needlework:</strong> Hand-guided motif by motif over 3 to 7 days by master Rajasthani <em>karigars</em>.
        </div>
        <div style="margin-bottom:8px;">
          <strong>• Pure Breathable Cotton Comfort:</strong> Lined inside with soft Indian cotton so rich embroidered outerwear feels light and natural on the skin.
        </div>
        <div>
          <strong>• Small-Batch Wearable Art:</strong> Crafted in tiny artisan batches — made to be cherished for decades, never mass-repeated.
        </div>
      </div>
    </div>

    <!-- Quiet Studio Gallery (4 Handcrafted Pieces) -->
    ${
      productRows.length > 0
        ? `
    <div style="padding:0 22px 26px;">
      <div style="text-align:center; font-family:Arial, sans-serif; font-size:11px; letter-spacing:2px; text-transform:uppercase; color:#78716c; margin-bottom:10px;">
        Recent Handcrafted Works From the Loom &amp; Needle
      </div>
      <table style="width:100%; border-collapse:collapse;">
        ${productRows.join('')}
      </table>
    </div>`
        : ''
    }

    <!-- Personal Closing -->
    <div style="padding:6px 32px 32px;">
      <p style="font-family:Arial, sans-serif; font-size:14px; color:#44403c; line-height:1.8; margin:0 0 20px;">
        Whenever you are curious about how a particular motif is stitched, how a silhouette drapes, or what our artisans are working on next, simply reply to this letter — we love hearing from fellow lovers of handmade textiles.
      </p>

      <div style="margin:20px 0 24px;">
        <a href="https://www.textilejaipur.com/collection" style="display:inline-block; background-color:#4a251d; color:#ffffff; text-decoration:none; font-family:Arial, sans-serif; font-size:13px; letter-spacing:0.8px; padding:12px 24px; border-radius:6px;">
          Visit the Atelier Archive →
        </a>
      </div>

      <div style="border-top:1px solid #e3d7c6; padding-top:16px; font-family:Arial, sans-serif; font-size:13px; color:#57534e; line-height:1.6;">
        With gratitude from Jaipur,<br/>
        <strong style="color:#26221e;">Textile Jaipur Team</strong>
      </div>
    </div>

    <!-- Footer -->
    <div style="background-color:#ede4d7; padding:16px 28px; text-align:center; font-family:Arial, sans-serif; font-size:11px; color:#78716c;">
      Sent to ${escapeHtml(params.subscriberEmail)} as a reader of our Textile Jaipur studio notes · Jaipur, Rajasthan, India
    </div>
  </div>
</body>
</html>
  `.trim();

  return { subject, html };
}
