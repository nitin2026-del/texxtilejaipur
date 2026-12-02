import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { getCookieFromHeader, saveAdClickToVault, lookupAdClickFromVault } from '@/lib/metaVault';
import { evaluateComboOffer, isItemMatchingAnyRewardCategory } from '@/utils/promoUtils';

// Initialize a server-side Supabase client for admin operations
const supabaseAdmin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL || '',
  process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || ''
);

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { items, total_inr, display_currency, total_display_currency, user_id, shipping_address, guest_email, coupon_code, shipping_method, fbp, fbc, event_source_url } = body;

    const authHeader = req.headers.get('Authorization');
    let supabaseClient = supabaseAdmin;
    let finalUserId = null; // Only trust the secure token, never the client payload

    if (authHeader) {
      const token = authHeader.replace('Bearer ', '');
      
      const { data: { user } } = await supabaseAdmin.auth.getUser(token);
      if (user) {
        finalUserId = user.id; // securely override user_id from trusted token
      }
    }

    if (!items || items.length === 0) {
      return NextResponse.json({ error: 'Cart is empty' }, { status: 400 });
    }

    let addressId = null;

    // Append chosen rings to address_line2 so admin can see them easily
    if (shipping_address) {
      const chosenRings = items.map((i: any) => i.selectedRingUrl).filter(Boolean);
      if (chosenRings.length > 0) {
        const ringFilenames = chosenRings.map((url: string) => url.split('/').pop());
        const ringText = `[Free Rings: ${ringFilenames.join(', ')}]`;
        shipping_address.address_line2 = shipping_address.address_line2 
          ? `${shipping_address.address_line2} ${ringText}`
          : ringText;
      }
    }

    // 1. Check or Insert Shipping Address if provided
    if (shipping_address) {
      // Deduplicate address
      let query = supabaseAdmin
        .from('shipping_addresses')
        .select('id')
        .eq('full_name', shipping_address.full_name)
        .eq('address_line1', shipping_address.address_line1)
        .eq('city', shipping_address.city)
        .eq('state', shipping_address.state)
        .eq('postal_code', shipping_address.postal_code)
        .eq('country', shipping_address.country)
        .limit(1);

      if (finalUserId) {
        query = query.eq('user_id', finalUserId);
      } else {
        query = query.is('user_id', null);
      }

      const { data: existingAddress } = await query.maybeSingle();

      if (existingAddress) {
        addressId = existingAddress.id;
      } else {
        const { data: addressData, error: addressError } = await supabaseAdmin
          .from('shipping_addresses')
          .insert({
            user_id: finalUserId,
            full_name: shipping_address.full_name,
            address_line1: shipping_address.address_line1,
            address_line2: shipping_address.address_line2,
            city: shipping_address.city,
            state: shipping_address.state,
            postal_code: shipping_address.postal_code,
            country: shipping_address.country,
            phone: shipping_address.phone
          })
          .select('id')
          .single();
          
        if (addressError) {
          console.error('Failed to create address:', addressError);
          return NextResponse.json({ error: `Failed to save address: ${addressError.message}` }, { status: 500 });
        }
        addressId = addressData.id;
      }
    }

    // 2. Fetch real product prices & categories from DB to prevent client forgery
    const productIds = Array.from(new Set(items.map((i: any) => i.id).filter(Boolean)));
    const { data: realProducts, error: prodError } = await supabaseAdmin
      .from('products')
      .select('id, name, price, sale_price, category:category_id(name)')
      .in('id', productIds);

    if (prodError) {
      console.error('Failed to fetch real products:', prodError);
      return NextResponse.json({ error: 'Failed to verify products' }, { status: 500 });
    }

    // Fetch Combo Offer Settings for secure backend validation (supports multiple category rules)
    const { data: comboSetting } = await supabaseAdmin.from('site_settings').select('value').eq('key', 'SYS_COMBO_OFFER').maybeSingle();
    const comboOffer = comboSetting?.value;

    const evaluatablePaidItems = items
      .filter((item: any) => !item.isFreeGift)
      .map((item: any) => {
        const realProduct = realProducts?.find((p) => p.id === item.id);
        if (!realProduct) return null;
        const catName = Array.isArray(realProduct.category) ? realProduct.category[0]?.name : (realProduct.category as any)?.name;
        const qty = Math.max(1, parseInt(String(item.quantity ?? '1'), 10) || 1);
        return {
          id: realProduct.id,
          category: catName,
          name: realProduct.name,
          quantity: qty,
          isFreeGift: false,
        };
      })
      .filter(Boolean) as any[];

    const comboEval = evaluateComboOffer(evaluatablePaidItems, comboOffer);

    let realSubtotalInr = 0;
    let claimedFreeGifts = 0;
    const secureOrderItems: Array<{
      product_id: string;
      quantity: number;
      price_at_time: number;
      selectedRingUrl?: string;
    }> = [];

    for (const item of items) {
      const realProduct = realProducts?.find((p) => p.id === item.id);

      if (!realProduct) {
        if (item.isFreeGift) {
          // Never crash or bill for an obsolete/deleted free gift item
          continue;
        }
        throw new Error(`Product pricing error for item ID: ${item.id}`);
      }

      const catName = Array.isArray(realProduct.category) ? realProduct.category[0]?.name : (realProduct.category as any)?.name;

      // Handle Free Gift items strictly: NEVER silently convert a free gift into a paid charge
      if (item.isFreeGift) {
        const requestedGiftQty = Math.max(1, parseInt(String(item.quantity ?? '1'), 10) || 1);
        const remainingGiftSlots = Math.max(0, comboEval.maxFreeGifts - claimedFreeGifts);
        if (
          comboEval.isEligible &&
          remainingGiftSlots > 0 &&
          isItemMatchingAnyRewardCategory(catName, comboEval.allowedRewardCategories)
        ) {
          const approvedQty = Math.min(requestedGiftQty, remainingGiftSlots);
          claimedFreeGifts += approvedQty;
          secureOrderItems.push({
            product_id: item.id,
            quantity: approvedQty,
            price_at_time: 0,
            selectedRingUrl: item.selectedRingUrl
          });
        }
        continue;
      }

      const qty = Math.max(1, parseInt(String(item.quantity ?? '1'), 10) || 1);
      const securePrice = Number(realProduct.sale_price || realProduct.price || 0);
      realSubtotalInr += securePrice * qty;

      secureOrderItems.push({
        product_id: item.id,
        quantity: qty,
        price_at_time: securePrice,
        selectedRingUrl: item.selectedRingUrl
      });
    }

    if (secureOrderItems.length === 0) {
      return NextResponse.json({ error: 'No valid purchasable items in cart' }, { status: 400 });
    }

    // Securely calculate final order total on the backend
    let finalTotalInr = realSubtotalInr;

    // A. Apply Tier Discount (only if authenticated user)
    if (finalUserId) {
      const { count } = await supabaseAdmin
        .from('orders')
        .select('id', { count: 'exact', head: true })
        .eq('user_id', finalUserId)
        .eq('payment_status', 'completed');
        
      const orderCount = count || 0;
      let tierPercent = 0;
      if (orderCount >= 2) tierPercent = 15;
      else if (orderCount === 1) tierPercent = 10;
      
      if (tierPercent > 0) {
        finalTotalInr -= finalTotalInr * (tierPercent / 100);
      }
    }

    // B. Apply Coupon Discount securely from DB (BEFORE SHIPPING!)
    if (coupon_code && !coupon_code.trim().toUpperCase().startsWith('SYS_')) {
      const { data: couponData } = await supabaseAdmin
        .from('coupons')
        .select('*')
        .eq('code', coupon_code.trim().toUpperCase())
        .eq('is_active', true)
        .single();
        
      if (couponData && (!couponData.min_order_value || realSubtotalInr >= couponData.min_order_value)) {
        if (couponData.discount_type === 'percentage') {
          finalTotalInr -= finalTotalInr * (couponData.discount_value / 100);
        } else {
          finalTotalInr -= couponData.discount_value;
        }
      }
    }

    // C. Add shipping fee securely via SYS_SHIPPING_CONFIG
    let dbShippingCostInr = shipping_method === 'express' ? (10 / 0.0104) : 0;
    try {
      const { data: shipConfig } = await supabaseAdmin
        .from('coupons')
        .select('*')
        .eq('code', 'SYS_SHIPPING_CONFIG')
        .single();
        
      if (shipConfig) {
        if (shipping_method === 'standard') {
          const usdPrice = shipConfig.usage_limit === 1 ? 0 : (shipConfig.min_order_value || 0);
          dbShippingCostInr = usdPrice / 0.0104;
        } else {
          const usdPrice = shipConfig.discount_value || 0;
          dbShippingCostInr = usdPrice / 0.0104;
        }
      }
    } catch (err) {
      console.warn('Failed to fetch shipping config', err);
    }
    
    finalTotalInr += dbShippingCostInr;

    finalTotalInr = Math.max(0, finalTotalInr);

    // 3. Create the order using secure subtotal
    const orderNumber = 'TJ-' + Math.floor(100000 + Math.random() * 900000);
    const { data: order, error: orderError } = await supabaseAdmin
      .from('orders')
      .insert({
        user_id: finalUserId,
        guest_email: finalUserId ? null : guest_email,
        shipping_address_id: addressId,
        order_number: orderNumber,
        total: finalTotalInr, // Now using 100% secure server-side total
        subtotal: realSubtotalInr,
        status: 'pending',
        payment_status: 'pending',
        display_currency: (display_currency || 'INR').toUpperCase(),
        total_display_currency: (typeof total_display_currency === 'number' || (typeof total_display_currency === 'string' && !isNaN(Number(total_display_currency))))
          ? Number(Number(total_display_currency).toFixed(2))
          : total_display_currency || `₹${finalTotalInr}`,
        shipping_provider: shipping_method === 'express' ? 'UPS Express' : 'Standard'
      })
      .select('id')
      .single();

    if (orderError) {
      console.error('Failed to create order:', orderError);
      return NextResponse.json({ error: 'Failed to create order' }, { status: 500 });
    }

    // 4. Insert order items
    const finalItems = secureOrderItems.map((item: any) => {
      const { selectedRingUrl, ...rest } = item;
      return { ...rest, order_id: order.id };
    });
    const { error: itemsError } = await supabaseAdmin
      .from('order_items')
      .insert(finalItems);

    if (itemsError) {
      console.error('Failed to insert order items:', itemsError);
      // Clean up the orphaned order to avoid ghost orders
      await supabaseClient.from('orders').delete().eq('id', order.id);
      return NextResponse.json({ error: 'Failed to save order items. Please try again.' }, { status: 500 });
    }

    // 5. Save Meta attribution atomically at order creation (including server-observed clientIp, userAgent, HTTP cookies & Vault recovery)
    try {
      const rawIp = req.headers.get('x-forwarded-for') || req.headers.get('x-real-ip');
      const clientIp = typeof rawIp === 'string' ? rawIp.split(',')[0].trim() : undefined;
      const userAgent = req.headers.get('user-agent') || undefined;
      const cookieHeader = req.headers.get('cookie');
      const cookieFbp = getCookieFromHeader(cookieHeader, '_fbp');
      const cookieFbc = getCookieFromHeader(cookieHeader, '_fbc');
      const cookieLanding = getCookieFromHeader(cookieHeader, '_tj_landing');

      let resolvedFbp: string | undefined = fbp || cookieFbp || undefined;
      let resolvedFbc: string | undefined = fbc || cookieFbc || undefined;
      let sourceUrl: string | undefined = event_source_url || cookieLanding || req.headers.get('referer') || undefined;

      // If visitor returned days later after ITP cleared _fbc, check the Server-Side Ad Click Vault!
      if (!resolvedFbc && (resolvedFbp || guest_email || shipping_address?.phone)) {
        const vaultHit = await lookupAdClickFromVault(supabaseAdmin, {
          fbp: resolvedFbp,
          emails: [guest_email],
          phone: shipping_address?.phone,
        });
        if (vaultHit?.fbc) {
          resolvedFbc = vaultHit.fbc;
        }
        if (vaultHit?.landingUrl && (!sourceUrl || (!sourceUrl.includes('fbclid=') && !sourceUrl.includes('utm_')))) {
          sourceUrl = vaultHit.landingUrl;
        }
      }

      if (resolvedFbc) {
        saveAdClickToVault(supabaseAdmin, {
          fbc: resolvedFbc,
          fbp: resolvedFbp,
          email: guest_email,
          phone: shipping_address?.phone,
          landingUrl: sourceUrl,
          clientIp,
          userAgent,
        }).catch(() => {});
      }

      if (resolvedFbp || resolvedFbc || clientIp || sourceUrl) {
        const attrJson = JSON.stringify({
          fbp: resolvedFbp,
          fbc: resolvedFbc,
          clientIp,
          userAgent,
          capturedAt: 'order_create_server',
          eventSourceUrl: sourceUrl,
          trackingCurrency: (display_currency || 'USD').toUpperCase(),
          trackingAmount: (typeof total_display_currency === 'number' || (typeof total_display_currency === 'string' && !isNaN(Number(total_display_currency))))
            ? Number(Number(total_display_currency).toFixed(2))
            : undefined
        });
        await supabaseAdmin.from('payments').insert({
          order_id: order.id,
          gateway: 'attribution',
          provider: 'paypal',
          provider_transaction_id: `attr_${order.id}`,
          amount: 0,
          currency: 'USD',
          status: 'pending',
          razorpay_order_id: attrJson
        });
      }
    } catch (attrErr) {
      console.warn('Non-critical attribution save warning:', attrErr);
    }

    return NextResponse.json({ orderId: order.id, orderNumber }, { status: 200 });
  } catch (error) {
    console.error('API Error /orders:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
