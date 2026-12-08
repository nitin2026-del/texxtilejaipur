import { NextRequest, NextResponse } from 'next/server';
import paypal from '@paypal/checkout-server-sdk';
import { createClient } from '@supabase/supabase-js';
import { handlePaymentSuccess } from '@/lib/paymentSuccessHandler';
import { getCookieFromHeader } from '@/lib/metaVault';
import { toIsoCountryCode } from '@/utils/countryCodes';

// Initialize PayPal — switches between Sandbox and Live via env variable
const clientId = process.env.PAYPAL_CLIENT_ID || '';
const clientSecret = process.env.PAYPAL_CLIENT_SECRET || '';
const isSandbox = process.env.PAYPAL_SANDBOX === 'true';
const environment = isSandbox
  ? new paypal.core.SandboxEnvironment(clientId, clientSecret)
  : new paypal.core.LiveEnvironment(clientId, clientSecret);
const client = new paypal.core.PayPalHttpClient(environment);

if (!process.env.SUPABASE_SERVICE_ROLE_KEY) {
  console.warn('CRITICAL: SUPABASE_SERVICE_ROLE_KEY is missing! Falling back to anon key.');
}
const supabaseAdmin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL || '',
  process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || ''
);

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { action, paypalOrderId, orderId, amount, currency, landingPage, coinsUsed, coinsEarned, fbp, fbc, eventSourceUrl: clientEventSourceUrl, testEventCode } = body;

    if (action === 'capture') {
      if (!paypalOrderId || !orderId) {
        return NextResponse.json({ error: 'Missing required parameters for capture' }, { status: 400 });
      }

      let captureStatus = '';
      let paypalPayerEmail = '';
      try {
        // Capture the PayPal order
        const request = new paypal.orders.OrdersCaptureRequest(paypalOrderId);
        request.requestBody({});
        const response = await client.execute(request);
        captureStatus = response.result.status;
        paypalPayerEmail = response.result?.payer?.email_address || response.result?.payment_source?.paypal?.email_address || '';
      } catch (captureError: any) {
        // If already captured (back button / duplicate request), treat as success
        const isAlreadyCaptured =
          JSON.stringify(captureError).includes('ORDER_ALREADY_CAPTURED');
        if (isAlreadyCaptured) {
          captureStatus = 'COMPLETED'; // Already captured — order is paid
          // Still fetch the PayPal payer email so Meta gets it for Advanced Matching
          try {
            const getRes = await client.execute(new paypal.orders.OrdersGetRequest(paypalOrderId));
            paypalPayerEmail = getRes.result?.payer?.email_address || getRes.result?.payment_source?.paypal?.email_address || '';
          } catch {
            // non-critical
          }
        } else {
          throw captureError; // Real error — re-throw
        }
      }

      // Check if capture was successful
      if (captureStatus !== 'COMPLETED') {
        throw new Error(`PayPal payment not completed: ${captureStatus}`);
      }

      // Update payment record in payments table
      const { error: paymentError } = await supabaseAdmin
        .from('payments')
        .update({ status: 'completed' })
        .eq('order_id', orderId)
        .eq('gateway', 'paypal');
        
      if (paymentError) {
        console.error('Failed to update payments table:', paymentError);
        // Don't throw — main order is already marked paid
      }

      // Extract tracking parameters for CAPI (falling back to HTTP request cookies if client JS cookies were blocked)
      const rawIp = req.headers.get('x-forwarded-for') || req.headers.get('x-real-ip');
      const clientIp = typeof rawIp === 'string' ? rawIp.split(',')[0].trim() : undefined;
      const userAgent = req.headers.get('user-agent') || undefined;
      const cookieHeader = req.headers.get('cookie');
      const resolvedFbp = fbp || getCookieFromHeader(cookieHeader, '_fbp');
      const resolvedFbc = fbc || getCookieFromHeader(cookieHeader, '_fbc');
      const { data: trackOrder } = await supabaseAdmin.from('orders').select('display_currency, total_display_currency').eq('id', orderId).single();
      const rawTrackingAmount = Number(trackOrder?.total_display_currency) || 0;
      const metaData = { 
        fbp: resolvedFbp, 
        fbc: resolvedFbc, 
        clientIp: typeof clientIp === 'string' ? clientIp : undefined, 
        userAgent,
        trackingCurrency: (trackOrder?.display_currency || 'USD').toUpperCase(),
        trackingAmount: Number(rawTrackingAmount.toFixed(2)),
        testEventCode,
        paypalEmail: paypalPayerEmail || undefined
      };

      // Centralized success handler
      await handlePaymentSuccess(orderId, supabaseAdmin, metaData);

      // Fetch customer details for Meta Pixel Advanced Matching
      const { data: orderData } = await supabaseAdmin
        .from('orders')
        .select(`
          order_number,
          guest_email,
          user_id,
          total,
          shipping_addresses (
            full_name, phone, country, postal_code, city, state
          ),
          order_items (
            product_id, quantity
          )
        `)
        .eq('id', orderId)
        .single();
        
      let email = orderData?.guest_email || '';
      if (!email && orderData?.user_id) {
        const { data: userData } = await supabaseAdmin.auth.admin.getUserById(orderData.user_id);
        email = userData?.user?.email || '';
      }

      const shipAddr = (Array.isArray(orderData?.shipping_addresses) ? orderData?.shipping_addresses[0] : orderData?.shipping_addresses) as any || {};

      // The CAPI Gateway will automatically pick up the frontend Pixel event.
      // We do not fire a manual Graph API server event here to prevent duplicate server events.

      return NextResponse.json({ 
        success: true, 
        status: captureStatus,
        order_number: orderData?.order_number || orderId,
        order_total: Number((Number(trackOrder?.total_display_currency) || Number(orderData?.total) || 0).toFixed(2)),
        currency: (trackOrder?.display_currency || 'USD').toUpperCase(),
        items: orderData?.order_items || [],
        customer: {
          email: email || paypalPayerEmail || '',
          name: shipAddr?.full_name || '',
          phone: shipAddr?.phone || '',
          country: shipAddr?.country || '',
          zip: shipAddr?.postal_code || '',
          city: shipAddr?.city || '',
          state: shipAddr?.state || ''
        }
      }, { status: 200 });
    } else {
      // Default: Create PayPal Order
      if (!orderId || !currency) {
        return NextResponse.json({ error: 'Missing required parameters' }, { status: 400 });
      }

      // Secure amount validation + fetch saved buyer email & shipping address for PayPal pre-fill
      const { data: order } = await supabaseAdmin
        .from('orders')
        .select(
          `user_id, total, display_currency, total_display_currency, guest_email,
           shipping_addresses (full_name, address_line1, address_line2, city, state, postal_code, country)`
        )
        .eq('id', orderId)
        .single();
      if (!order) {
        return NextResponse.json({ error: 'Order not found' }, { status: 404 });
      }

      let secureTotalInr = order.total || 0;
      
      const FX_RATES: Record<string, number> = {
        INR: 1,
        USD: 0.0104,
        EUR: 0.0091,
        GBP: 0.0079,
        AED: 0.039480,
        AUD: 0.016150,
        NZD: 0.020000,
        CAD: 0.016500,
        MXN: 0.193648,
      };

      // Keep MXN on the website for display, but charge PayPal in USD so Mexican banks & cross-border card checkout approve the card
      const PAYPAL_SUPPORTED = ['USD', 'EUR', 'GBP', 'AUD', 'NZD', 'CAD'];
      const rawCurr = currency.toUpperCase();
      const targetCurrency = PAYPAL_SUPPORTED.includes(rawCurr) ? rawCurr : 'USD';
      const rate = FX_RATES[targetCurrency] || FX_RATES['USD'];
      
      const secureAmountInTargetCurrency = Number((secureTotalInr * rate + 1e-9).toFixed(2));

      if (secureAmountInTargetCurrency <= 0) {
        return NextResponse.json({ error: 'Invalid order amount for PayPal' }, { status: 400 });
      }

      const cleanStr = (val: unknown, maxLen: number): string =>
        String(val || '')
          .replace(/[\r\n\t]+/g, ' ')
          .replace(/\s+/g, ' ')
          .trim()
          .slice(0, maxLen);

      let buyerEmail = cleanStr(order.guest_email, 254).toLowerCase();
      if (!buyerEmail && order.user_id) {
        try {
          const { data: userData } = await supabaseAdmin.auth.admin.getUserById(order.user_id);
          buyerEmail = cleanStr(userData?.user?.email, 254).toLowerCase();
        } catch {
          // non-blocking
        }
      }
      const hasValidEmail =
        buyerEmail.length >= 5 &&
        buyerEmail.length <= 254 &&
        /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(buyerEmail);

      const rawShip = Array.isArray((order as any).shipping_addresses)
        ? (order as any).shipping_addresses[0]
        : (order as any).shipping_addresses;

      const fullName = cleanStr(rawShip?.full_name, 140);
      const nameParts = fullName ? fullName.split(/\s+/).filter(Boolean) : [];
      const givenName = (nameParts[0] || '').slice(0, 140);
      const surname = nameParts.length > 1 ? nameParts.slice(1).join(' ').slice(0, 140) : '';

      const addrLine1 = cleanStr(rawShip?.address_line1, 250);
      const addrLine2 = cleanStr(rawShip?.address_line2, 250);
      const city = cleanStr(rawShip?.city, 100);
      const state = cleanStr(rawShip?.state, 100);
      const postalCode = cleanStr(rawShip?.postal_code, 40);
      const countryCode = toIsoCountryCode(rawShip?.country);

      const hasValidAddress = Boolean(countryCode && addrLine1 && city);

      const paypalAddress = hasValidAddress
        ? {
            address_line_1: addrLine1,
            ...(addrLine2 ? { address_line_2: addrLine2 } : {}),
            admin_area_2: city,
            ...(state ? { admin_area_1: state } : {}),
            ...(postalCode ? { postal_code: postalCode } : {}),
            country_code: countryCode as string,
          }
        : null;

      const payerPayload: Record<string, any> = {};
      if (hasValidEmail) {
        payerPayload.email_address = buyerEmail;
      }
      if (givenName) {
        payerPayload.name = surname
          ? { given_name: givenName, surname }
          : { given_name: givenName };
      }
      if (paypalAddress) {
        payerPayload.address = paypalAddress;
      }

      const siteUrl = 'https://www.textilejaipur.com';
      const buildOrderPayload = (usePrefill: boolean) => {
        const purchaseUnit: Record<string, any> = {
          reference_id: orderId,
          amount: {
            currency_code: targetCurrency,
            value: secureAmountInTargetCurrency.toString(),
          },
        };

        if (usePrefill && paypalAddress) {
          purchaseUnit.shipping = {
            type: 'SHIPPING',
            ...(fullName ? { name: { full_name: fullName } } : {}),
            address: paypalAddress,
          };
        }

        const bodyPayload: Record<string, any> = {
          intent: 'CAPTURE',
          purchase_units: [purchaseUnit],
          application_context: {
            return_url: `${siteUrl}/payment/success?order_id=${orderId}`,
            cancel_url: `${siteUrl}/?payment=cancelled`,
            brand_name: 'Textile Jaipur',
            shipping_preference:
              usePrefill && paypalAddress ? 'SET_PROVIDED_ADDRESS' : 'NO_SHIPPING',
            user_action: 'PAY_NOW',
            landing_page: landingPage === 'LOGIN' ? 'LOGIN' : 'BILLING',
          },
        };

        if (usePrefill && Object.keys(payerPayload).length > 0) {
          bodyPayload.payer = payerPayload;
        }
        return bodyPayload;
      };

      const shouldTryPrefill = Boolean(paypalAddress || Object.keys(payerPayload).length > 0);
      let response: any;

      try {
        const request = new paypal.orders.OrdersCreateRequest();
        request.prefer('return=representation');
        request.requestBody(buildOrderPayload(shouldTryPrefill));
        response = await client.execute(request);
      } catch (prefillErr: any) {
        if (!shouldTryPrefill) throw prefillErr;
        console.warn(
          '[PayPal CreateOrder] Pre-filled payload rejected, retrying cleanly with NO_SHIPPING fallback:',
          prefillErr?.message || prefillErr
        );
        const fallbackRequest = new paypal.orders.OrdersCreateRequest();
        fallbackRequest.prefer('return=representation');
        fallbackRequest.requestBody(buildOrderPayload(false));
        response = await client.execute(fallbackRequest);
      }

      const createdPaypalOrderId = response.result.id;

      // Get the approval URL so the frontend can redirect the user
      const approvalUrl = response.result.links?.find((l: any) => l.rel === 'approve')?.href || '';

      // Update the order in Supabase with the PayPal order ID
      await supabaseAdmin
        .from('orders')
        .update({ 
          payment_id: createdPaypalOrderId, 
          payment_method: 'paypal'
        })
        .eq('id', orderId);

      // Extract client IP, User-Agent & HTTP cookies at the moment the customer clicks PayPal
      const rawIp = req.headers.get('x-forwarded-for') || req.headers.get('x-real-ip');
      const clientIp = typeof rawIp === 'string' ? rawIp.split(',')[0].trim() : undefined;
      const userAgent = req.headers.get('user-agent') || undefined;
      const cookieHeader = req.headers.get('cookie');
      const resolvedFbp = fbp || getCookieFromHeader(cookieHeader, '_fbp');
      const resolvedFbc = fbc || getCookieFromHeader(cookieHeader, '_fbc');
      const cookieLanding = getCookieFromHeader(cookieHeader, '_tj_landing');
      const eventSourceUrl = clientEventSourceUrl || cookieLanding || req.headers.get('referer') || `${siteUrl}/payment/success?order_id=${orderId}`;

      // Record the payment attempt in the payments table with Meta attribution metadata.
      // Stored as JSON in razorpay_order_id (verified TEXT column on payments table) since raw_response does not exist in schema.
      const metaAttributionJson = JSON.stringify({
        fbp: resolvedFbp || undefined,
        fbc: resolvedFbc || undefined,
        clientIp,
        userAgent,
        eventSourceUrl,
        testEventCode: testEventCode || undefined,
        trackingCurrency: (order.display_currency || targetCurrency || 'USD').toUpperCase(),
        trackingAmount: Number((Number(order.total_display_currency) || secureAmountInTargetCurrency).toFixed(2))
      });

      const { error: insertPaymentError } = await supabaseAdmin
        .from('payments')
        .insert({
          order_id: orderId,
          gateway: 'paypal',
          provider: 'paypal',
          provider_transaction_id: createdPaypalOrderId,
          amount: secureAmountInTargetCurrency,
          currency: targetCurrency,
          status: 'pending',
          razorpay_order_id: metaAttributionJson
        });

      if (insertPaymentError) {
        console.error('Failed to insert pending payment record:', insertPaymentError);
      }

      return NextResponse.json({ id: createdPaypalOrderId, approvalUrl }, { status: 200 });
    }
  } catch (error: any) {
    console.error('PayPal API Error:', error);
    return NextResponse.json({ error: error.message || 'Internal Server Error' }, { status: 500 });
  }
}
