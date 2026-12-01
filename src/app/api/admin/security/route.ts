import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import {
  ADMIN_2FA_COOKIE,
  create2faCookieValue,
  createLogEntry,
  getSupabaseServiceClient,
  hmacSign,
  loadSecurityVault,
  saveSecurityVault,
  sendSecurityEmail,
  verify2faCookieFromHeader,
  verifyAdminRequest,
} from '@/lib/adminSecurity';
import { enforceBotAndRateLimit, getClientGeo, getClientIp } from '@/lib/rateLimit';

export const dynamic = 'force-dynamic';

function maskEmail(email: string): string {
  const [local, domain] = (email || '').split('@');
  if (!local || !domain) return 'your admin email';
  const visible = local.slice(0, 2);
  return `${visible}${'*'.repeat(Math.max(3, local.length - 2))}@${domain}`;
}

function attach2faCookie(res: NextResponse, userId: string) {
  const val = create2faCookieValue(userId);
  const isProd = process.env.NODE_ENV === 'production';
  res.cookies.set(ADMIN_2FA_COOKIE, val, {
    httpOnly: true,
    secure: isProd,
    sameSite: 'lax',
    path: '/',
    maxAge: 7 * 24 * 60 * 60,
  });
}

export async function GET(req: NextRequest) {
  const rl = enforceBotAndRateLimit(req, 'admin_security_get', 40, 60_000);
  if (rl) return rl;

  const auth = await verifyAdminRequest(req, { skip2faCheck: true });
  if (!auth.ok) return auth.response;

  const { user, vault } = auth;
  const twoFactorVerified =
    !vault.settings.twoFactorEnabled || verify2faCookieFromHeader(req, user.id);

  const targetOtpEmail = vault.settings.alertEmail || user.email;

  if (!twoFactorVerified) {
    return NextResponse.json(
      {
        twoFactorRequired: true,
        twoFactorVerified: false,
        maskedEmail: maskEmail(targetOtpEmail),
      },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  }

  const now = Date.now();
  const activeLocks = Object.values(vault.loginLocks || {}).filter((l) => l.lockedUntil > now);

  return NextResponse.json(
    {
      twoFactorRequired: vault.settings.twoFactorEnabled,
      twoFactorVerified: true,
      settings: vault.settings,
      activeLocks,
      knownAdminIps: vault.knownAdminIps || [],
      logs: (vault.logs || []).slice(0, 100),
    },
    { headers: { 'Cache-Control': 'no-store' } }
  );
}

export async function POST(req: NextRequest) {
  const rl = enforceBotAndRateLimit(req, 'admin_security_post', 25, 60_000);
  if (rl) return rl;

  try {
    const body = await req.json();
    const action = String(body?.action || '');

    // ─────────────────────────────────────────────────────────────────────────
    // 1. PROTECTED ADMIN LOGIN (5-attempt lockout + suspicious IP + optional 2FA)
    // ─────────────────────────────────────────────────────────────────────────
    if (action === 'login') {
      const loginRl = enforceBotAndRateLimit(req, 'admin_login_attempt', 12, 300_000);
      if (loginRl) return loginRl;

      const email = String(body?.email || '').trim().toLowerCase();
      const password = String(body?.password || '');
      if (!email || !password) {
        return NextResponse.json({ error: 'Email and password are required' }, { status: 400 });
      }

      const supabaseAdmin = getSupabaseServiceClient();
      const vault = await loadSecurityVault(supabaseAdmin);
      const ip = getClientIp(req);
      const country = getClientGeo(req);
      const now = Date.now();

      const ipLockKey = `ip:${ip}`;
      const emailLockKey = `email:${email}`;
      const existingLock =
        [vault.loginLocks[ipLockKey], vault.loginLocks[emailLockKey]]
          .filter(Boolean)
          .find((l) => l.lockedUntil > now) || null;

      if (existingLock) {
        const minsLeft = Math.max(1, Math.ceil((existingLock.lockedUntil - now) / 60_000));
        vault.logs.unshift(
          createLogEntry(req, {
            type: 'login_blocked',
            severity: 'warning',
            actorEmail: email,
            action: `Blocked login attempt during active lockout (${minsLeft}m remaining)`,
          })
        );
        await saveSecurityVault(vault, supabaseAdmin);
        return NextResponse.json(
          {
            error: `Too many failed login attempts. Access is temporarily locked for ${minsLeft} minute${minsLeft === 1 ? '' : 's'} to protect your store.`,
          },
          { status: 429 }
        );
      }

      // Authenticate credentials using anon client without persisting server session
      const anonClient = createClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL || '',
        process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '',
        { auth: { persistSession: false, autoRefreshToken: false } }
      );

      const { data: signInData, error: signInErr } = await anonClient.auth.signInWithPassword({
        email,
        password,
      });

      let isVerifiedAdmin = false;
      if (!signInErr && signInData?.user) {
        const { data: profile } = await supabaseAdmin
          .from('profiles')
          .select('role')
          .eq('id', signInData.user.id)
          .single();
        isVerifiedAdmin = profile?.role === 'admin';
      }

      if (signInErr || !signInData?.user || !signInData?.session || !isVerifiedAdmin) {
        const maxAttempts = Math.max(3, vault.settings.maxLoginAttempts || 5);
        const lockoutMs = Math.max(5, vault.settings.lockoutMinutes || 15) * 60_000;

        const bumpLock = (key: string) => {
          const cur = vault.loginLocks[key];
          const expiredWindow = !cur || now - cur.firstAttemptAt > lockoutMs;
          const nextCount = expiredWindow ? 1 : cur.count + 1;
          const lockedUntil = nextCount >= maxAttempts ? now + lockoutMs : 0;
          vault.loginLocks[key] = {
            key,
            email,
            ip,
            country,
            count: nextCount,
            firstAttemptAt: expiredWindow ? now : cur.firstAttemptAt,
            lockedUntil,
          };
          return vault.loginLocks[key];
        };

        const ipLock = bumpLock(ipLockKey);
        const emailLock = bumpLock(emailLockKey);
        const worstCount = Math.max(ipLock.count, emailLock.count);
        const justLocked = ipLock.lockedUntil > now || emailLock.lockedUntil > now;

        vault.logs.unshift(
          createLogEntry(req, {
            type: justLocked ? 'login_blocked' : 'login_failed',
            severity: justLocked ? 'critical' : 'warning',
            actorEmail: email,
            action: justLocked
              ? `Locked out after ${worstCount} failed admin login attempts`
              : `Failed admin login attempt (${worstCount}/${maxAttempts})`,
          })
        );
        await saveSecurityVault(vault, supabaseAdmin);

        if (justLocked && vault.settings.loginAlertsEnabled) {
          await sendSecurityEmail({
            to: [vault.settings.alertEmail, email],
            subject: '🚨 Security Alert: Failed Admin Login Blocked on Textile Jaipur',
            html: `
              <div style="font-family:sans-serif;max-width:560px;margin:0 auto;padding:24px;border:1px solid #fecaca;border-radius:12px;background:#fffafa;">
                <h2 style="color:#b91c1c;margin-top:0;">🚨 Multiple Failed Login Attempts Blocked</h2>
                <p style="color:#374151;font-size:14px;">Someone entered the wrong password <strong>${worstCount} times</strong> on your Textile Jaipur Admin Portal and has been automatically blocked for <strong>${vault.settings.lockoutMinutes} minutes</strong>.</p>
                <ul style="font-size:13px;color:#1f2937;line-height:1.7;">
                  <li><strong>Attempted Email:</strong> ${email}</li>
                  <li><strong>IP Address:</strong> ${ip}</li>
                  <li><strong>Location:</strong> ${country}</li>
                  <li><strong>Time (UTC):</strong> ${new Date().toUTCString()}</li>
                </ul>
                <p style="font-size:12px;color:#6b7280;">No access was granted. Your website remains safe.</p>
              </div>
            `,
          });
        }

        if (justLocked) {
          return NextResponse.json(
            {
              error: `5 incorrect attempts reached. Login is temporarily locked for ${vault.settings.lockoutMinutes} minutes.`,
            },
            { status: 429 }
          );
        }

        const left = Math.max(1, maxAttempts - worstCount);
        return NextResponse.json(
          {
            error: `Invalid admin credentials (${left} attempt${left === 1 ? '' : 's'} left before temporary lockout).`,
          },
          { status: 401 }
        );
      }

      // Valid admin credentials — clear failure locks
      delete vault.loginLocks[ipLockKey];
      delete vault.loginLocks[emailLockKey];

      const userId = signInData.user.id;
      const ua = (req.headers.get('user-agent') || 'Unknown').slice(0, 180);
      const knownIdx = vault.knownAdminIps.findIndex((k) => k.ip === ip);
      const hadKnownIps = vault.knownAdminIps.length > 0;
      const isSuspiciousNewIp =
        vault.settings.suspiciousDetectionEnabled && hadKnownIps && knownIdx === -1;

      const nowIso = new Date().toISOString();
      if (knownIdx >= 0) {
        vault.knownAdminIps[knownIdx].lastSeenAt = nowIso;
        vault.knownAdminIps[knownIdx].userAgent = ua;
      } else {
        vault.knownAdminIps.unshift({
          ip,
          country,
          userAgent: ua,
          firstSeenAt: nowIso,
          lastSeenAt: nowIso,
        });
      }

      const alreadyHas2faCookie = verify2faCookieFromHeader(req, userId);
      const needs2faChallenge = vault.settings.twoFactorEnabled && !alreadyHas2faCookie;

      if (needs2faChallenge) {
        const otpCode = String(crypto.randomInt(100000, 999999));
        vault.pendingOtp[userId] = {
          codeHash: hmacSign(`otp:${userId}:${otpCode}`),
          expiresAt: now + 10 * 60_000,
          attempts: 0,
        };
        vault.logs.unshift(
          createLogEntry(req, {
            type: 'login_success',
            severity: 'info',
            actorEmail: email,
            action: 'Password verified — 6-digit 2FA email code sent',
          })
        );
        await saveSecurityVault(vault, supabaseAdmin);

        const targetEmail = vault.settings.alertEmail || email;
        await sendSecurityEmail({
          to: [targetEmail, email],
          subject: `${otpCode} is your Textile Jaipur Admin Security Code`,
          html: `
            <div style="font-family:sans-serif;max-width:520px;margin:0 auto;padding:28px;border:1px solid #e5e7eb;border-radius:14px;background:#ffffff;">
              <h2 style="margin-top:0;color:#111827;">Admin 2-Step Verification Code</h2>
              <p style="font-size:14px;color:#4b5563;">Enter this 6-digit security code to finish signing in to your Textile Jaipur Admin Portal:</p>
              <div style="margin:24px 0;padding:18px;background:#f9fafb;border:1px solid #d1d5db;border-radius:10px;text-align:center;font-size:32px;font-weight:800;letter-spacing:8px;color:#111827;">
                ${otpCode}
              </div>
              <p style="font-size:12px;color:#6b7280;">Valid for 10 minutes • Requested from IP ${ip} (${country})</p>
            </div>
          `,
        });

        return NextResponse.json({
          ok: true,
          session: signInData.session,
          twoFactorRequired: true,
          maskedEmail: maskEmail(targetEmail),
        });
      }

      vault.logs.unshift(
        createLogEntry(req, {
          type: isSuspiciousNewIp ? 'suspicious_login' : 'login_success',
          severity: isSuspiciousNewIp ? 'warning' : 'info',
          actorEmail: email,
          action: isSuspiciousNewIp
            ? `Admin login from a NEW unrecognized IP/location (${country})`
            : 'Admin logged in successfully',
        })
      );
      await saveSecurityVault(vault, supabaseAdmin);

      if (vault.settings.loginAlertsEnabled || isSuspiciousNewIp) {
        await sendSecurityEmail({
          to: [vault.settings.alertEmail, email],
          subject: isSuspiciousNewIp
            ? '⚠️ New Device / Location Login to Textile Jaipur Admin'
            : '✅ Admin Login Notification — Textile Jaipur',
          html: `
            <div style="font-family:sans-serif;max-width:560px;margin:0 auto;padding:24px;border:1px solid ${
              isSuspiciousNewIp ? '#fcd34d' : '#e5e7eb'
            };border-radius:12px;background:#ffffff;">
              <h2 style="margin-top:0;color:${isSuspiciousNewIp ? '#b45309' : '#111827'};">
                ${isSuspiciousNewIp ? '⚠️ Admin Login from New IP / Location' : '✅ Admin Sign-In Detected'}
              </h2>
              <p style="font-size:14px;color:#374151;">Your Textile Jaipur Admin account was just accessed:</p>
              <ul style="font-size:13px;color:#1f2937;line-height:1.7;">
                <li><strong>Admin Account:</strong> ${email}</li>
                <li><strong>IP Address:</strong> ${ip}</li>
                <li><strong>Location:</strong> ${country}</li>
                <li><strong>Device:</strong> ${ua}</li>
                <li><strong>Time (UTC):</strong> ${new Date().toUTCString()}</li>
              </ul>
              <p style="font-size:12px;color:#6b7280;">If this was you, no action is needed. If not, open your Admin Security tab immediately and enable 2-Step Verification + change your password.</p>
            </div>
          `,
        });
      }

      return NextResponse.json({
        ok: true,
        session: signInData.session,
        twoFactorRequired: false,
        isNewLocation: isSuspiciousNewIp,
      });
    }

    // ─────────────────────────────────────────────────────────────────────────
    // 2. SEND / RESEND 2FA OTP CODE (for signed-in admin awaiting 2FA)
    // ─────────────────────────────────────────────────────────────────────────
    if (action === 'send_otp') {
      const auth = await verifyAdminRequest(req, { skip2faCheck: true });
      if (!auth.ok) return auth.response;

      const { user, vault, supabaseAdmin } = auth;
      const otpCode = String(crypto.randomInt(100000, 999999));
      vault.pendingOtp[user.id] = {
        codeHash: hmacSign(`otp:${user.id}:${otpCode}`),
        expiresAt: Date.now() + 10 * 60_000,
        attempts: 0,
      };
      await saveSecurityVault(vault, supabaseAdmin);

      const targetEmail = vault.settings.alertEmail || user.email;
      const sent = await sendSecurityEmail({
        to: [targetEmail, user.email],
        subject: `${otpCode} is your Textile Jaipur Admin Security Code`,
        html: `
          <div style="font-family:sans-serif;max-width:520px;margin:0 auto;padding:28px;border:1px solid #e5e7eb;border-radius:14px;background:#ffffff;">
            <h2 style="margin-top:0;color:#111827;">Admin 2-Step Verification Code</h2>
            <p style="font-size:14px;color:#4b5563;">Use this 6-digit security code to unlock your Textile Jaipur Admin Portal:</p>
            <div style="margin:24px 0;padding:18px;background:#f9fafb;border:1px solid #d1d5db;border-radius:10px;text-align:center;font-size:32px;font-weight:800;letter-spacing:8px;color:#111827;">
              ${otpCode}
            </div>
            <p style="font-size:12px;color:#6b7280;">Valid for 10 minutes.</p>
          </div>
        `,
      });

      return NextResponse.json({
        ok: true,
        sent,
        maskedEmail: maskEmail(targetEmail),
      });
    }

    // ─────────────────────────────────────────────────────────────────────────
    // 3. VERIFY 2FA OTP CODE
    // ─────────────────────────────────────────────────────────────────────────
    if (action === 'verify_otp') {
      const auth = await verifyAdminRequest(req, { skip2faCheck: true });
      if (!auth.ok) return auth.response;

      const { user, vault, supabaseAdmin } = auth;
      const code = String(body?.code || '').trim();
      const pending = vault.pendingOtp[user.id];

      if (!pending || Date.now() > pending.expiresAt) {
        return NextResponse.json(
          { error: 'Security code expired. Click "Resend Code" to get a fresh 6-digit code.' },
          { status: 400 }
        );
      }

      if (pending.attempts >= 5) {
        delete vault.pendingOtp[user.id];
        await saveSecurityVault(vault, supabaseAdmin);
        return NextResponse.json(
          { error: 'Too many wrong code tries. Please request a new 6-digit code.' },
          { status: 429 }
        );
      }

      const expectedHash = hmacSign(`otp:${user.id}:${code}`);
      let matches = false;
      try {
        matches = crypto.timingSafeEqual(
          Buffer.from(pending.codeHash, 'hex'),
          Buffer.from(expectedHash, 'hex')
        );
      } catch {
        matches = false;
      }

      if (!matches) {
        pending.attempts += 1;
        vault.logs.unshift(
          createLogEntry(req, {
            type: 'login_failed',
            severity: 'warning',
            actorEmail: user.email,
            action: `Incorrect 2FA security code entered (attempt ${pending.attempts}/5)`,
          })
        );
        await saveSecurityVault(vault, supabaseAdmin);
        return NextResponse.json({ error: 'Incorrect 6-digit code. Please try again.' }, { status: 401 });
      }

      delete vault.pendingOtp[user.id];
      vault.logs.unshift(
        createLogEntry(req, {
          type: 'login_success',
          severity: 'info',
          actorEmail: user.email,
          action: '2-Step Verification completed — trusted admin session granted',
        })
      );
      await saveSecurityVault(vault, supabaseAdmin);

      const res = NextResponse.json({ ok: true });
      attach2faCookie(res, user.id);
      return res;
    }

    // ─────────────────────────────────────────────────────────────────────────
    // 4. UPDATE SECURITY SETTINGS FROM ADMIN PORTAL
    // ─────────────────────────────────────────────────────────────────────────
    if (action === 'update_settings') {
      const auth = await verifyAdminRequest(req);
      if (!auth.ok) return auth.response;

      const { user, vault, supabaseAdmin } = auth;
      const nextSettings = body?.settings || {};

      const was2fa = vault.settings.twoFactorEnabled;
      if (typeof nextSettings.twoFactorEnabled === 'boolean') {
        vault.settings.twoFactorEnabled = nextSettings.twoFactorEnabled;
      }
      if (typeof nextSettings.loginAlertsEnabled === 'boolean') {
        vault.settings.loginAlertsEnabled = nextSettings.loginAlertsEnabled;
      }
      if (typeof nextSettings.suspiciousDetectionEnabled === 'boolean') {
        vault.settings.suspiciousDetectionEnabled = nextSettings.suspiciousDetectionEnabled;
      }
      if (typeof nextSettings.alertEmail === 'string' && nextSettings.alertEmail.includes('@')) {
        vault.settings.alertEmail = nextSettings.alertEmail.trim().toLowerCase();
      }
      if (nextSettings.maxLoginAttempts !== undefined) {
        vault.settings.maxLoginAttempts = Math.min(
          10,
          Math.max(3, parseInt(String(nextSettings.maxLoginAttempts), 10) || 5)
        );
      }
      if (nextSettings.lockoutMinutes !== undefined) {
        vault.settings.lockoutMinutes = Math.min(
          120,
          Math.max(5, parseInt(String(nextSettings.lockoutMinutes), 10) || 15)
        );
      }

      vault.logs.unshift(
        createLogEntry(req, {
          type: 'security_change',
          severity: 'info',
          actorEmail: user.email,
          action: `Updated Security Settings (2FA: ${vault.settings.twoFactorEnabled ? 'ON' : 'OFF'}, Alerts: ${
            vault.settings.loginAlertsEnabled ? 'ON' : 'OFF'
          }, Alert Email: ${vault.settings.alertEmail})`,
        })
      );
      await saveSecurityVault(vault, supabaseAdmin);

      const res = NextResponse.json({ ok: true, settings: vault.settings });
      // Keep the current verified admin browser trusted when enabling 2FA so they aren't kicked out mid-session
      if (!was2fa && vault.settings.twoFactorEnabled) {
        attach2faCookie(res, user.id);
      }
      return res;
    }

    // ─────────────────────────────────────────────────────────────────────────
    // 5. UNBLOCK LOCKED LOGIN ATTEMPTS
    // ─────────────────────────────────────────────────────────────────────────
    if (action === 'unblock_locks') {
      const auth = await verifyAdminRequest(req);
      if (!auth.ok) return auth.response;

      const { user, vault, supabaseAdmin } = auth;
      const targetKey = body?.key ? String(body.key) : '';
      if (targetKey) {
        delete vault.loginLocks[targetKey];
      } else {
        vault.loginLocks = {};
      }

      vault.logs.unshift(
        createLogEntry(req, {
          type: 'security_change',
          severity: 'info',
          actorEmail: user.email,
          action: targetKey ? `Unblocked login lock (${targetKey})` : 'Cleared all temporary login lockouts',
        })
      );
      await saveSecurityVault(vault, supabaseAdmin);
      return NextResponse.json({ ok: true });
    }

    // ─────────────────────────────────────────────────────────────────────────
    // 6. RECORD ADMIN PORTAL ACTIVITY EVENT
    // ─────────────────────────────────────────────────────────────────────────
    if (action === 'log_event') {
      const auth = await verifyAdminRequest(req);
      if (!auth.ok) return auth.response;

      const { user, vault, supabaseAdmin } = auth;
      const description = String(body?.description || '').trim().slice(0, 240);
      if (description) {
        vault.logs.unshift(
          createLogEntry(req, {
            type: 'admin_action',
            severity: 'info',
            actorEmail: user.email,
            action: description,
          })
        );
        await saveSecurityVault(vault, supabaseAdmin);
      }
      return NextResponse.json({ ok: true });
    }

    return NextResponse.json({ error: 'Unknown security action' }, { status: 400 });
  } catch (err: any) {
    console.error('[AdminSecurityAPI] Error:', err);
    return NextResponse.json({ error: err.message || 'Internal server error' }, { status: 500 });
  }
}
