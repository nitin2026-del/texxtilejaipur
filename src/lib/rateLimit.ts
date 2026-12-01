import { NextResponse } from 'next/server';

interface RateBucket {
  timestamps: number[];
}

const buckets = new Map<string, RateBucket>();
let lastCleanup = Date.now();

const MALICIOUS_BOT_UA =
  /sqlmap|nikto|nmap|masscan|zgrab|nuclei|acunetix|havij|dirbuster|gobuster|wfuzz|nessus|openvas|metasploit/i;

export function getClientIp(req: Request): string {
  const realIp = req.headers.get('x-real-ip')?.trim();
  if (realIp) return realIp;
  const forwarded = req.headers.get('x-forwarded-for');
  if (forwarded) {
    const first = forwarded.split(',')[0]?.trim();
    if (first) return first;
  }
  return '127.0.0.1';
}

export function getClientGeo(req: Request): string {
  const country = req.headers.get('x-vercel-ip-country')?.trim() || '';
  const cityRaw = req.headers.get('x-vercel-ip-city')?.trim() || '';
  let city = cityRaw;
  try {
    if (cityRaw) city = decodeURIComponent(cityRaw);
  } catch {
    city = cityRaw;
  }
  if (country && city) return `${country} (${city})`;
  if (country) return country;
  return 'Unknown';
}

export function isMaliciousScanner(req: Request): boolean {
  const ua = req.headers.get('user-agent') || '';
  return MALICIOUS_BOT_UA.test(ua);
}

export function checkRateLimit(
  req: Request,
  bucketName: string,
  maxRequests: number,
  windowMs: number
): { allowed: boolean; remaining: number; retryAfterSec: number } {
  const now = Date.now();

  // Periodic cleanup every 5 minutes to prevent unbounded memory growth
  if (now - lastCleanup > 300_000) {
    lastCleanup = now;
    buckets.forEach((val, key) => {
      const fresh = val.timestamps.filter((t: number) => now - t < 900_000);
      if (fresh.length === 0) buckets.delete(key);
      else val.timestamps = fresh;
    });
  }

  const ip = getClientIp(req);
  const key = `${bucketName}:${ip}`;
  const existing = buckets.get(key) || { timestamps: [] };
  existing.timestamps = existing.timestamps.filter((t) => now - t < windowMs);

  if (existing.timestamps.length >= maxRequests) {
    const oldest = existing.timestamps[0] || now;
    const retryAfterSec = Math.max(1, Math.ceil((windowMs - (now - oldest)) / 1000));
    buckets.set(key, existing);
    return { allowed: false, remaining: 0, retryAfterSec };
  }

  existing.timestamps.push(now);
  buckets.set(key, existing);
  return {
    allowed: true,
    remaining: Math.max(0, maxRequests - existing.timestamps.length),
    retryAfterSec: 0,
  };
}

export function enforceBotAndRateLimit(
  req: Request,
  bucketName: string,
  maxRequests: number,
  windowMs: number
): NextResponse | null {
  if (isMaliciousScanner(req)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }
  const rl = checkRateLimit(req, bucketName, maxRequests, windowMs);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: `Too many requests. Please wait ${rl.retryAfterSec}s and try again.` },
      {
        status: 429,
        headers: { 'Retry-After': String(rl.retryAfterSec) },
      }
    );
  }
  return null;
}
