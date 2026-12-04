import crypto from 'crypto';
import { NextResponse } from 'next/server';
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import nodemailer from 'nodemailer';
import { getClientGeo, getClientIp, isMaliciousScanner } from './rateLimit';

const VAULT_SETTINGS_KEY = 'SYS_ADMIN_SECURITY_VAULT';
export const ADMIN_2FA_COOKIE = 'tj_admin_2fa';
const TWO_FA_TRUST_MS = 7 * 24 * 60 * 60 * 1000; // 7 days on trusted device

export interface SecuritySettings {
  twoFactorEnabled: boolean;
  loginAlertsEnabled: boolean;
  suspiciousDetectionEnabled: boolean;
  alertEmail: string;
  maxLoginAttempts: number;
  lockoutMinutes: number;
}

export interface LoginLockEntry {
  key: string;
  email: string;
  ip: string;
  country: string;
  count: number;
  firstAttemptAt: number;
  lockedUntil: number;
}

export interface KnownAdminIp {
  ip: string;
  country: string;
  userAgent: string;
  firstSeenAt: string;
  lastSeenAt: string;
}

export interface SecurityLogEntry {
  id: string;
  timestamp: string;
  type:
    | 'login_success'
    | 'login_failed'
    | 'login_blocked'
    | 'suspicious_login'
    | 'admin_action'
    | 'bot_blocked'
    | 'security_change';
  severity: 'info' | 'warning' | 'critical';
  actorEmail: string;
  action: string;
  ip: string;
  country: string;
  userAgent: string;
}

export interface SecurityVault {
  settings: SecuritySettings;
  loginLocks: Record<string, LoginLockEntry>;
  knownAdminIps: KnownAdminIp[];
  pendingOtp: Record<string, { codeHash: string; expiresAt: number; attempts: number }>;
  logs: SecurityLogEntry[];
}

export function getSupabaseServiceClient(): SupabaseClient {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
  if (!supabaseUrl || !serviceKey) {
    throw new Error('Missing Supabase server configuration');
  }
  return createClient(supabaseUrl, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

function getSecretKeyBuffer(): Buffer {
  const secret =
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.PAYPAL_CLIENT_SECRET ||
    'fallback-local-dev-secret-do-not-use-in-prod';
  return crypto.createHash('sha256').update(`tj-security-vault:${secret}`).digest();
}

export function hmacSign(payload: string): string {
  return crypto.createHmac('sha256', getSecretKeyBuffer()).update(payload).digest('hex');
}

export function createRecoveryToken(orderId: string): string {
  return hmacSign(`saved-selection:${orderId}`).slice(0, 32);
}

export function verifyRecoveryToken(orderId: string, token: string): boolean {
  const clean = String(token || '').trim();
  if (clean.length !== 32) return false;
  const expected = createRecoveryToken(orderId);
  try {
    return crypto.timingSafeEqual(Buffer.from(clean, 'utf8'), Buffer.from(expected, 'utf8'));
  } catch {
    return false;
  }
}

function encryptVault(vault: SecurityVault): string {
  const key = getSecretKeyBuffer();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const json = JSON.stringify(vault);
  const encrypted = Buffer.concat([cipher.update(json, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `v1:${iv.toString('base64')}:${tag.toString('base64')}:${encrypted.toString('base64')}`;
}

function decryptVault(blob: string): SecurityVault | null {
  try {
    if (!blob || !blob.startsWith('v1:')) return null;
    const parts = blob.split(':');
    if (parts.length !== 4) return null;
    const iv = Buffer.from(parts[1], 'base64');
    const tag = Buffer.from(parts[2], 'base64');
    const data = Buffer.from(parts[3], 'base64');
    const decipher = crypto.createDecipheriv('aes-256-gcm', getSecretKeyBuffer(), iv);
    decipher.setAuthTag(tag);
    const decrypted = Buffer.concat([decipher.update(data), decipher.final()]).toString('utf8');
    return JSON.parse(decrypted) as SecurityVault;
  } catch {
    return null;
  }
}

function defaultVault(): SecurityVault {
  return {
    settings: {
      twoFactorEnabled: false,
      loginAlertsEnabled: true,
      suspiciousDetectionEnabled: true,
      alertEmail: process.env.SMTP_USER || 'priyanshug863@gmail.com',
      maxLoginAttempts: 5,
      lockoutMinutes: 15,
    },
    loginLocks: {},
    knownAdminIps: [],
    pendingOtp: {},
    logs: [],
  };
}

export async function loadSecurityVault(supabaseAdmin?: SupabaseClient): Promise<SecurityVault> {
  const sb = supabaseAdmin || getSupabaseServiceClient();
  try {
    const { data } = await sb
      .from('site_settings')
      .select('value')
      .eq('key', VAULT_SETTINGS_KEY)
      .maybeSingle();

    const encryptedStr = data?.value?.ciphertext;
    if (typeof encryptedStr === 'string') {
      const parsed = decryptVault(encryptedStr);
      if (parsed) {
        const def = defaultVault();
        return {
          settings: { ...def.settings, ...(parsed.settings || {}) },
          loginLocks: parsed.loginLocks || {},
          knownAdminIps: Array.isArray(parsed.knownAdminIps) ? parsed.knownAdminIps : [],
          pendingOtp: parsed.pendingOtp || {},
          logs: Array.isArray(parsed.logs) ? parsed.logs : [],
        };
      }
    }
  } catch (err) {
    console.error('[AdminSecurity] Failed to load vault:', err);
  }
  return defaultVault();
}

export async function saveSecurityVault(
  vault: SecurityVault,
  supabaseAdmin?: SupabaseClient
): Promise<void> {
  const sb = supabaseAdmin || getSupabaseServiceClient();
  const now = Date.now();

  // Prune expired OTPs & old unlocked attempt counters
  for (const [uid, otp] of Object.entries(vault.pendingOtp)) {
    if (otp.expiresAt < now) delete vault.pendingOtp[uid];
  }
  for (const [k, lock] of Object.entries(vault.loginLocks)) {
    const windowMs = (vault.settings.lockoutMinutes || 15) * 60_000;
    if (lock.lockedUntil < now && now - lock.firstAttemptAt > windowMs) {
      delete vault.loginLocks[k];
    }
  }

  // Cap logs at 200 most recent entries & known IPs at 30
  vault.logs = (vault.logs || []).slice(0, 200);
  vault.knownAdminIps = (vault.knownAdminIps || []).slice(0, 30);

  const ciphertext = encryptVault(vault);
  await sb.from('site_settings').upsert(
    {
      key: VAULT_SETTINGS_KEY,
      value: { ciphertext, updatedAt: new Date().toISOString() },
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'key' }
  );
}

export function createLogEntry(
  req: Request,
  params: {
    type: SecurityLogEntry['type'];
    severity?: SecurityLogEntry['severity'];
    actorEmail: string;
    action: string;
  }
): SecurityLogEntry {
  return {
    id: crypto.randomUUID(),
    timestamp: new Date().toISOString(),
    type: params.type,
    severity: params.severity || 'info',
    actorEmail: params.actorEmail || 'unknown',
    action: params.action,
    ip: getClientIp(req),
    country: getClientGeo(req),
    userAgent: (req.headers.get('user-agent') || 'Unknown').slice(0, 180),
  };
}

export async function recordAdminActivity(
  req: Request,
  actorEmail: string,
  action: string,
  type: SecurityLogEntry['type'] = 'admin_action',
  severity: SecurityLogEntry['severity'] = 'info'
): Promise<void> {
  try {
    const sb = getSupabaseServiceClient();
    const vault = await loadSecurityVault(sb);
    vault.logs.unshift(createLogEntry(req, { type, severity, actorEmail, action }));
    await saveSecurityVault(vault, sb);
  } catch (err) {
    console.error('[AdminSecurity] Failed to record activity:', err);
  }
}

export function create2faCookieValue(userId: string): string {
  const expiresAt = Date.now() + TWO_FA_TRUST_MS;
  const payload = `${userId}.${expiresAt}`;
  const sig = hmacSign(`2fa:${payload}`);
  return `${payload}.${sig}`;
}

export function verify2faCookieFromHeader(req: Request, userId: string): boolean {
  const cookieHeader = req.headers.get('cookie') || '';
  const match = cookieHeader
    .split(';')
    .map((c) => c.trim())
    .find((c) => c.startsWith(`${ADMIN_2FA_COOKIE}=`));
  if (!match) return false;

  const rawVal = decodeURIComponent(match.slice(ADMIN_2FA_COOKIE.length + 1));
  const parts = rawVal.split('.');
  if (parts.length !== 3) return false;

  const [cookieUid, expStr, sig] = parts;
  if (cookieUid !== userId) return false;

  const exp = Number(expStr);
  if (!Number.isFinite(exp) || Date.now() > exp) return false;

  const expectedSig = hmacSign(`2fa:${cookieUid}.${expStr}`);
  try {
    return crypto.timingSafeEqual(Buffer.from(sig, 'hex'), Buffer.from(expectedSig, 'hex'));
  } catch {
    return false;
  }
}

export async function verifyAdminRequest(
  req: Request,
  options?: { actionLabel?: string; skip2faCheck?: boolean }
): Promise<
  | { ok: true; user: { id: string; email: string }; supabaseAdmin: SupabaseClient; vault: SecurityVault }
  | { ok: false; response: NextResponse }
> {
  if (isMaliciousScanner(req)) {
    return { ok: false, response: NextResponse.json({ error: 'Forbidden' }, { status: 403 }) };
  }

  let supabaseAdmin: SupabaseClient;
  try {
    supabaseAdmin = getSupabaseServiceClient();
  } catch {
    return {
      ok: false,
      response: NextResponse.json({ error: 'Server configuration error' }, { status: 500 }),
    };
  }

  const authHeader = req.headers.get('Authorization') || req.headers.get('authorization');
  if (!authHeader) {
    return {
      ok: false,
      response: NextResponse.json({ error: 'Unauthorized: Admin login required' }, { status: 401 }),
    };
  }

  const token = authHeader.replace(/^Bearer\s+/i, '').trim();
  if (!token) {
    return {
      ok: false,
      response: NextResponse.json({ error: 'Unauthorized: Missing token' }, { status: 401 }),
    };
  }

  const {
    data: { user },
    error: authError,
  } = await supabaseAdmin.auth.getUser(token);

  if (authError || !user) {
    return {
      ok: false,
      response: NextResponse.json({ error: 'Unauthorized: Invalid or expired session' }, { status: 401 }),
    };
  }

  const { data: profile } = await supabaseAdmin
    .from('profiles')
    .select('role')
    .eq('id', user.id)
    .single();

  if (profile?.role !== 'admin') {
    await recordAdminActivity(
      req,
      user.email || user.id,
      'Blocked non-admin user attempting to call Admin API',
      'bot_blocked',
      'critical'
    );
    return {
      ok: false,
      response: NextResponse.json({ error: 'Forbidden: Admin access required' }, { status: 403 }),
    };
  }

  const vault = await loadSecurityVault(supabaseAdmin);

  if (vault.settings.twoFactorEnabled && !options?.skip2faCheck) {
    const valid2fa = verify2faCookieFromHeader(req, user.id);
    if (!valid2fa) {
      return {
        ok: false,
        response: NextResponse.json(
          { error: '2FA verification required. Please enter your 6-digit security code.', code: '2FA_REQUIRED' },
          { status: 403 }
        ),
      };
    }
  }

  if (options?.actionLabel) {
    vault.logs.unshift(
      createLogEntry(req, {
        type: 'admin_action',
        severity: 'info',
        actorEmail: user.email || 'admin',
        action: options.actionLabel,
      })
    );
    saveSecurityVault(vault, supabaseAdmin).catch((e) =>
      console.error('[AdminSecurity] Async log save failed:', e)
    );
  }

  return {
    ok: true,
    user: { id: user.id, email: user.email || 'admin' },
    supabaseAdmin,
    vault,
  };
}

export async function sendSecurityEmail(params: {
  to: string[];
  subject: string;
  html: string;
}): Promise<boolean> {
  try {
    const smtpUser = process.env.SMTP_USER;
    const smtpPass = process.env.SMTP_PASS;
    if (!smtpUser || !smtpPass) return false;

    const recipients = Array.from(
      new Set(params.to.map((e) => e.trim().toLowerCase()).filter((e) => e.includes('@')))
    );
    if (recipients.length === 0) return false;

    const transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST || 'smtp.gmail.com',
      port: parseInt(process.env.SMTP_PORT || '587', 10),
      secure: false,
      auth: { user: smtpUser, pass: smtpPass },
    });

    await transporter.sendMail({
      from: `"Textile Jaipur Security" <${smtpUser}>`,
      to: recipients.join(', '),
      subject: params.subject,
      html: params.html,
    });
    return true;
  } catch (err) {
    console.error('[AdminSecurity] Email alert error:', err);
    return false;
  }
}
