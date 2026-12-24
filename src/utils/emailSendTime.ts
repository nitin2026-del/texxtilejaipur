export interface OrderForSendTime {
  id: string;
  created_at: string;
  total?: number;
  total_display_currency?: number | string | null;
  display_currency?: string | null;
  guest_email?: string | null;
  shipping_addresses?: {
    country?: string | null;
    state?: string | null;
    city?: string | null;
    postal_code?: string | null;
  } | null;
  order_items?: Array<{
    quantity?: number | null;
    price_at_time?: number | null;
  }> | null;
  payments?: Array<{
    created_at?: string | null;
    gateway?: string | null;
    razorpay_order_id?: string | null;
  }> | null;
}

export interface SendTimeRecommendation {
  timeZone: string;
  locationLabel: string;
  recommendedDateLabel: string;
  recommendedIstRange: string;
  recommendedLocalRange: string;
  checkoutLocalTime: string;
  timeSpentLabel: string;
  deviceLabel: string;
  intentLevel: 'High' | 'Warm' | 'Casual';
  moodLabel: string;
  reason: string;
  isWithinWindowNow: boolean;
  sortKeyIstMinutes: number;
}

const US_STATE_TZ: Record<string, string> = {
  // Pacific
  california: 'America/Los_Angeles', ca: 'America/Los_Angeles',
  oregon: 'America/Los_Angeles', or: 'America/Los_Angeles',
  washington: 'America/Los_Angeles', wa: 'America/Los_Angeles',
  nevada: 'America/Los_Angeles', nv: 'America/Los_Angeles',
  // Mountain / Arizona
  arizona: 'America/Phoenix', az: 'America/Phoenix',
  colorado: 'America/Denver', co: 'America/Denver',
  utah: 'America/Denver', ut: 'America/Denver',
  'new mexico': 'America/Denver', nm: 'America/Denver',
  wyoming: 'America/Denver', wy: 'America/Denver',
  montana: 'America/Denver', mt: 'America/Denver',
  idaho: 'America/Boise', id: 'America/Boise',
  // Central
  texas: 'America/Chicago', tx: 'America/Chicago',
  illinois: 'America/Chicago', il: 'America/Chicago',
  minnesota: 'America/Chicago', mn: 'America/Chicago',
  wisconsin: 'America/Chicago', wi: 'America/Chicago',
  iowa: 'America/Chicago', ia: 'America/Chicago',
  missouri: 'America/Chicago', mo: 'America/Chicago',
  louisiana: 'America/Chicago', la: 'America/Chicago',
  oklahoma: 'America/Chicago', ok: 'America/Chicago',
  kansas: 'America/Chicago', ks: 'America/Chicago',
  nebraska: 'America/Chicago', ne: 'America/Chicago',
  arkansas: 'America/Chicago', ar: 'America/Chicago',
  alabama: 'America/Chicago', al: 'America/Chicago',
  mississippi: 'America/Chicago', ms: 'America/Chicago',
  tennessee: 'America/Chicago', tn: 'America/Chicago',
  'north dakota': 'America/Chicago', nd: 'America/Chicago',
  'south dakota': 'America/Chicago', sd: 'America/Chicago',
  // Eastern
  'new york': 'America/New_York', ny: 'America/New_York',
  florida: 'America/New_York', fl: 'America/New_York',
  georgia: 'America/New_York', ga: 'America/New_York',
  'north carolina': 'America/New_York', nc: 'America/New_York',
  'south carolina': 'America/New_York', sc: 'America/New_York',
  virginia: 'America/New_York', va: 'America/New_York',
  'west virginia': 'America/New_York', wv: 'America/New_York',
  pennsylvania: 'America/New_York', pa: 'America/New_York',
  'new jersey': 'America/New_York', nj: 'America/New_York',
  massachusetts: 'America/New_York', ma: 'America/New_York',
  connecticut: 'America/New_York', ct: 'America/New_York',
  'rhode island': 'America/New_York', ri: 'America/New_York',
  maryland: 'America/New_York', md: 'America/New_York',
  delaware: 'America/New_York', de: 'America/New_York',
  'district of columbia': 'America/New_York', dc: 'America/New_York',
  ohio: 'America/New_York', oh: 'America/New_York',
  michigan: 'America/New_York', mi: 'America/New_York',
  indiana: 'America/Indiana/Indianapolis', in: 'America/Indiana/Indianapolis',
  kentucky: 'America/New_York', ky: 'America/New_York',
  maine: 'America/New_York', me: 'America/New_York',
  vermont: 'America/New_York', vt: 'America/New_York',
  'new hampshire': 'America/New_York', nh: 'America/New_York',
  // Alaska & Hawaii
  alaska: 'America/Anchorage', ak: 'America/Anchorage',
  hawaii: 'Pacific/Honolulu', hi: 'Pacific/Honolulu',
};

const CA_REGION_TZ: Record<string, string> = {
  'british columbia': 'America/Vancouver', bc: 'America/Vancouver', vancouver: 'America/Vancouver',
  alberta: 'America/Edmonton', ab: 'America/Edmonton', calgary: 'America/Edmonton', edmonton: 'America/Edmonton',
  saskatchewan: 'America/Regina', sk: 'America/Regina',
  manitoba: 'America/Winnipeg', mb: 'America/Winnipeg',
  ontario: 'America/Toronto', on: 'America/Toronto', toronto: 'America/Toronto', ottawa: 'America/Toronto',
  quebec: 'America/Toronto', qc: 'America/Toronto', montreal: 'America/Toronto',
  'nova scotia': 'America/Halifax', ns: 'America/Halifax',
  'new brunswick': 'America/Halifax', nb: 'America/Halifax',
  newfoundland: 'America/St_Johns', nl: 'America/St_Johns',
};

const AU_REGION_TZ: Record<string, string> = {
  'new south wales': 'Australia/Sydney', nsw: 'Australia/Sydney', sydney: 'Australia/Sydney',
  victoria: 'Australia/Melbourne', vic: 'Australia/Melbourne', melbourne: 'Australia/Melbourne',
  queensland: 'Australia/Brisbane', qld: 'Australia/Brisbane', brisbane: 'Australia/Brisbane',
  'south australia': 'Australia/Adelaide', sa: 'Australia/Adelaide', adelaide: 'Australia/Adelaide',
  'western australia': 'Australia/Perth', wa: 'Australia/Perth', perth: 'Australia/Perth',
  tasmania: 'Australia/Hobart', tas: 'Australia/Hobart',
  'northern territory': 'Australia/Darwin', nt: 'Australia/Darwin',
  act: 'Australia/Sydney', canberra: 'Australia/Sydney',
};

const COUNTRY_TZ_MAP: Record<string, string> = {
  'united states': 'America/New_York', usa: 'America/New_York', us: 'America/New_York',
  'united kingdom': 'Europe/London', uk: 'Europe/London', gb: 'Europe/London', england: 'Europe/London', scotland: 'Europe/London',
  ireland: 'Europe/Dublin', ie: 'Europe/Dublin',
  canada: 'America/Toronto', ca: 'America/Toronto',
  mexico: 'America/Mexico_City', 'méxico': 'America/Mexico_City', mx: 'America/Mexico_City',
  australia: 'Australia/Sydney', au: 'Australia/Sydney',
  'new zealand': 'Pacific/Auckland', nz: 'Pacific/Auckland',
  germany: 'Europe/Berlin', deutschland: 'Europe/Berlin', de: 'Europe/Berlin',
  france: 'Europe/Paris', fr: 'Europe/Paris',
  italy: 'Europe/Rome', italia: 'Europe/Rome', it: 'Europe/Rome',
  spain: 'Europe/Madrid', espana: 'Europe/Madrid', 'españa': 'Europe/Madrid', es: 'Europe/Madrid',
  portugal: 'Europe/Lisbon', pt: 'Europe/Lisbon',
  netherlands: 'Europe/Amsterdam', 'the netherlands': 'Europe/Amsterdam', holland: 'Europe/Amsterdam', nl: 'Europe/Amsterdam',
  belgium: 'Europe/Brussels', be: 'Europe/Brussels',
  switzerland: 'Europe/Zurich', ch: 'Europe/Zurich',
  austria: 'Europe/Vienna', at: 'Europe/Vienna',
  poland: 'Europe/Warsaw', pl: 'Europe/Warsaw',
  'czech republic': 'Europe/Prague', czechia: 'Europe/Prague', cz: 'Europe/Prague',
  hungary: 'Europe/Budapest', hu: 'Europe/Budapest',
  romania: 'Europe/Bucharest', ro: 'Europe/Bucharest',
  bulgaria: 'Europe/Sofia', bg: 'Europe/Sofia',
  greece: 'Europe/Athens', gr: 'Europe/Athens',
  sweden: 'Europe/Stockholm', se: 'Europe/Stockholm',
  norway: 'Europe/Oslo', no: 'Europe/Oslo',
  denmark: 'Europe/Copenhagen', dk: 'Europe/Copenhagen',
  finland: 'Europe/Helsinki', fi: 'Europe/Helsinki',
  croatia: 'Europe/Zagreb', hr: 'Europe/Zagreb',
  slovenia: 'Europe/Ljubljana', si: 'Europe/Ljubljana',
  slovakia: 'Europe/Bratislava', sk: 'Europe/Bratislava',
  estonia: 'Europe/Tallinn', latvia: 'Europe/Riga', lithuania: 'Europe/Vilnius',
  iceland: 'Atlantic/Reykjavik',
  cyprus: 'Asia/Nicosia', malta: 'Europe/Malta', luxembourg: 'Europe/Luxembourg',
  ukraine: 'Europe/Kyiv',
  brazil: 'America/Sao_Paulo', brasil: 'America/Sao_Paulo', br: 'America/Sao_Paulo',
  argentina: 'America/Argentina/Buenos_Aires', ar: 'America/Argentina/Buenos_Aires',
  chile: 'America/Santiago', cl: 'America/Santiago',
  colombia: 'America/Bogota', co: 'America/Bogota',
  peru: 'America/Lima', pe: 'America/Lima',
  ecuador: 'America/Guayaquil',
  'costa rica': 'America/Costa_Rica', panama: 'America/Panama',
  'united arab emirates': 'Asia/Dubai', uae: 'Asia/Dubai', ae: 'Asia/Dubai', dubai: 'Asia/Dubai',
  'saudi arabia': 'Asia/Riyadh', sa: 'Asia/Riyadh',
  qatar: 'Asia/Qatar', qa: 'Asia/Qatar',
  kuwait: 'Asia/Kuwait', kw: 'Asia/Kuwait',
  bahrain: 'Asia/Bahrain', bh: 'Asia/Bahrain',
  oman: 'Asia/Muscat', om: 'Asia/Muscat',
  israel: 'Asia/Jerusalem', il: 'Asia/Jerusalem',
  turkey: 'Europe/Istanbul', 'türkiye': 'Europe/Istanbul', tr: 'Europe/Istanbul',
  india: 'Asia/Kolkata', in: 'Asia/Kolkata',
  pakistan: 'Asia/Karachi',
  singapore: 'Asia/Singapore', sg: 'Asia/Singapore',
  'hong kong': 'Asia/Hong_Kong', hk: 'Asia/Hong_Kong',
  japan: 'Asia/Tokyo', jp: 'Asia/Tokyo',
  'south korea': 'Asia/Seoul', korea: 'Asia/Seoul', kr: 'Asia/Seoul',
  taiwan: 'Asia/Taipei', tw: 'Asia/Taipei',
  malaysia: 'Asia/Kuala_Lumpur', my: 'Asia/Kuala_Lumpur',
  thailand: 'Asia/Bangkok', th: 'Asia/Bangkok',
  indonesia: 'Asia/Jakarta', id: 'Asia/Jakarta',
  philippines: 'Asia/Manila', ph: 'Asia/Manila',
  vietnam: 'Asia/Ho_Chi_Minh', vn: 'Asia/Ho_Chi_Minh',
  'south africa': 'Africa/Johannesburg', za: 'Africa/Johannesburg',
  egypt: 'Africa/Cairo', morocco: 'Africa/Casablanca', nigeria: 'Africa/Lagos',
};

const norm = (v?: string | null) => String(v || '').trim().toLowerCase();

export function resolveCustomerTimeZone(country?: string | null, state?: string | null, city?: string | null): string {
  const c = norm(country);
  const st = norm(state);
  const ct = norm(city);

  if (c === 'united states' || c === 'usa' || c === 'us' || c === 'united states of america') {
    if (US_STATE_TZ[st]) return US_STATE_TZ[st];
    if (ct.includes('los angeles') || ct.includes('san francisco') || ct.includes('seattle') || ct.includes('san diego')) return 'America/Los_Angeles';
    if (ct.includes('chicago') || ct.includes('dallas') || ct.includes('houston') || ct.includes('austin') || ct.includes('spring')) return 'America/Chicago';
    if (ct.includes('denver')) return 'America/Denver';
    if (ct.includes('phoenix')) return 'America/Phoenix';
    return 'America/New_York';
  }
  if (c === 'canada' || c === 'ca') {
    if (CA_REGION_TZ[st]) return CA_REGION_TZ[st];
    if (CA_REGION_TZ[ct]) return CA_REGION_TZ[ct];
    return 'America/Toronto';
  }
  if (c === 'australia' || c === 'au') {
    if (AU_REGION_TZ[st]) return AU_REGION_TZ[st];
    if (AU_REGION_TZ[ct]) return AU_REGION_TZ[ct];
    return 'Australia/Sydney';
  }
  if (c === 'mexico' || c === 'méxico' || c === 'mx') {
    if (st.includes('quintana roo') || ct.includes('cancun')) return 'America/Cancun';
    if (st.includes('baja california') || ct.includes('tijuana')) return 'America/Tijuana';
    if (st.includes('sonora') || ct.includes('hermosillo')) return 'America/Hermosillo';
    return 'America/Mexico_City';
  }
  if (c === 'brazil' || c === 'brasil' || c === 'br') {
    if (st.includes('amazonas') || ct.includes('manaus')) return 'America/Manaus';
    return 'America/Sao_Paulo';
  }

  return COUNTRY_TZ_MAP[c] || 'UTC';
}

function getTimePartsInZone(date: Date, timeZone: string) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    weekday: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(date);

  const map: Record<string, string> = {};
  for (const p of parts) {
    if (p.type !== 'literal') map[p.type] = p.value;
  }
  return {
    year: Number(map.year),
    month: Number(map.month),
    day: Number(map.day),
    weekday: map.weekday || '',
    hour: Number(map.hour) % 24,
    minute: Number(map.minute),
  };
}

function getTimeZoneOffsetMs(date: Date, timeZone: string): number {
  const p = getTimePartsInZone(date, timeZone);
  const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, 0);
  return asUtc - date.getTime();
}

function zonedLocalToUtcDate(year: number, month: number, day: number, hour: number, minute: number, timeZone: string): Date {
  const naiveUtc = Date.UTC(year, month - 1, day, hour, minute, 0);
  const firstGuess = new Date(naiveUtc);
  const offset1 = getTimeZoneOffsetMs(firstGuess, timeZone);
  const corrected = new Date(naiveUtc - offset1);
  // Second pass handles DST boundary hours cleanly
  const offset2 = getTimeZoneOffsetMs(corrected, timeZone);
  return new Date(naiveUtc - offset2);
}

function formatClock(date: Date, timeZone: string, includeTz = false): string {
  try {
    return new Intl.DateTimeFormat('en-IN', {
      timeZone,
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
      ...(includeTz ? { timeZoneName: 'short' } : {}),
    }).format(date);
  } catch {
    return '';
  }
}

function formatDuration(ms: number): string {
  if (!Number.isFinite(ms) || ms <= 0) return '';
  const totalSec = Math.round(ms / 1000);
  if (totalSec < 60) return `${totalSec}s`;
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  if (mins < 60) return secs > 0 ? `${mins}m ${secs}s` : `${mins}m`;
  const hrs = Math.floor(mins / 60);
  const remMins = mins % 60;
  if (hrs < 24) return remMins > 0 ? `${hrs}h ${remMins}m` : `${hrs}h`;
  const days = Math.floor(hrs / 24);
  return `${days}d return visit`;
}

function parseMetaTimestampMs(cookieVal?: string | null): number | null {
  if (!cookieVal || typeof cookieVal !== 'string') return null;
  const parts = cookieVal.split('.');
  if (parts.length < 3) return null;
  const ts = Number(parts[2]);
  // Sanity bounds: between year 2020 and 2035 in ms
  if (!Number.isFinite(ts) || ts < 1577836800000 || ts > 2051222400000) return null;
  return ts;
}

export function getRecommendedSendTime(
  order: OrderForSendTime,
  opts?: { repeatOrderCount?: number; now?: Date }
): SendTimeRecommendation {
  const now = opts?.now || new Date();
  const ship = order.shipping_addresses;
  const timeZone = resolveCustomerTimeZone(ship?.country, ship?.state, ship?.city);

  const locationParts = [ship?.city, ship?.country].filter(Boolean);
  const locationLabel = locationParts.length > 0 ? locationParts.join(', ') : 'Unknown location';

  const createdAt = new Date(order.created_at);
  const checkoutMs = createdAt.getTime();
  const checkoutLocal = getTimePartsInZone(createdAt, timeZone);

  // Extract attribution signals (time on site, device, ad click)
  let earliestFbcTs: number | null = null;
  let earliestFbpTs: number | null = null;
  let earliestPayMs: number | null = null;
  let latestPayMs: number | null = null;
  let ua = '';
  let sourceUrl = '';

  for (const p of order.payments || []) {
    if (p.created_at) {
      const pMs = new Date(p.created_at).getTime();
      if (Number.isFinite(pMs)) {
        if (earliestPayMs === null || pMs < earliestPayMs) earliestPayMs = pMs;
        if (latestPayMs === null || pMs > latestPayMs) latestPayMs = pMs;
      }
    }
    if (!p.razorpay_order_id) continue;
    try {
      const m = JSON.parse(p.razorpay_order_id);
      if (m.userAgent && !ua) ua = String(m.userAgent);
      if (m.eventSourceUrl && !sourceUrl) sourceUrl = String(m.eventSourceUrl);
      const fbcTs = parseMetaTimestampMs(m.fbc);
      if (fbcTs && fbcTs <= checkoutMs && checkoutMs - fbcTs < 48 * 3600 * 1000) {
        if (earliestFbcTs === null || fbcTs < earliestFbcTs) earliestFbcTs = fbcTs;
      }
      const fbpTs = parseMetaTimestampMs(m.fbp);
      if (fbpTs && fbpTs <= checkoutMs && checkoutMs - fbpTs < 30 * 24 * 3600 * 1000) {
        if (earliestFbpTs === null || fbpTs < earliestFbpTs) earliestFbpTs = fbpTs;
      }
    } catch {
      // ignore non-JSON
    }
  }

  // Estimate active browse time & prior visit gap
  let sessionDurationMs: number | null = null;
  let browseSource = '';
  if (earliestFbcTs && checkoutMs - earliestFbcTs >= 15_000 && checkoutMs - earliestFbcTs <= 6 * 3600 * 1000) {
    sessionDurationMs = checkoutMs - earliestFbcTs;
    browseSource = 'after ad click';
  } else if (earliestFbpTs && checkoutMs - earliestFbpTs >= 15_000 && checkoutMs - earliestFbpTs <= 6 * 3600 * 1000) {
    sessionDurationMs = checkoutMs - earliestFbpTs;
    browseSource = 'browsing';
  } else if (latestPayMs && earliestPayMs && latestPayMs - earliestPayMs >= 30_000) {
    sessionDurationMs = latestPayMs - earliestPayMs;
    browseSource = 'in checkout';
  }

  let timeSpentLabel = 'Quick visit';
  if (sessionDurationMs) {
    timeSpentLabel = `${formatDuration(sessionDurationMs)} ${browseSource}`;
  } else if (earliestFbpTs && checkoutMs - earliestFbpTs > 6 * 3600 * 1000) {
    timeSpentLabel = `${formatDuration(checkoutMs - earliestFbpTs)}`;
  }

  // Device detection
  let deviceLabel = 'Web Browser';
  if (/Instagram/i.test(ua)) deviceLabel = 'Instagram App';
  else if (/FBAN|FBIOS|FBAV/i.test(ua)) deviceLabel = 'Facebook App';
  else if (/iPhone|iPad/i.test(ua)) deviceLabel = 'iPhone Safari';
  else if (/Android/i.test(ua)) deviceLabel = 'Android Mobile';
  else if (/Macintosh|Windows/i.test(ua)) deviceLabel = 'Desktop';

  const itemCount = (order.order_items || []).reduce((s, it) => s + (Number(it.quantity) || 1), 0) || 1;
  const orderValueInr = Number(order.total) || 0;
  const repeatCount = opts?.repeatOrderCount || 1;
  const isPaidAd = sourceUrl.includes('utm_medium=paid') || Boolean(earliestFbcTs);

  // Score customer intent / mood strength
  let score = 0;
  if (sessionDurationMs && sessionDurationMs >= 8 * 60 * 1000) score += 2;
  else if (sessionDurationMs && sessionDurationMs >= 3 * 60 * 1000) score += 1;
  if (earliestFbpTs && checkoutMs - earliestFbpTs >= 24 * 3600 * 1000) score += 1; // returned on another day
  if (itemCount >= 2) score += 1;
  if (orderValueInr >= 10000) score += 1;
  if (repeatCount >= 2) score += 2;

  const intentLevel: 'High' | 'Warm' | 'Casual' = score >= 3 ? 'High' : score >= 1 ? 'Warm' : 'Casual';

  // Pick optimal next-day local hour window based on checkout local hour & mood signals
  const h = checkoutLocal.hour;
  let targetStartHour = 19;
  let targetStartMin = 0;
  let durationMins = 90;
  let moodLabel = 'Evening Unwind';
  let moodDetail = 'Relaxed after-work browsing window';

  if (h >= 7 && h < 11) {
    // Morning coffee scroller — mirror her morning routine slightly relaxed
    targetStartHour = Math.min(10, Math.max(8, h));
    targetStartMin = 30;
    durationMins = 90;
    moodLabel = 'Morning Coffee Mood';
    moodDetail = 'Checked out in the morning — catch her relaxed AM scroll';
  } else if (h >= 11 && h < 14) {
    // Midday break shopper
    targetStartHour = 12;
    targetStartMin = 0;
    durationMins = 90;
    moodLabel = 'Midday Break Mood';
    moodDetail = 'Browsed during lunch break — ideal calm midday window';
  } else if (h >= 14 && h < 17) {
    // Afternoon shopper: high-intent returns nicely around late afternoon / early evening
    if (intentLevel === 'High') {
      targetStartHour = 18;
      targetStartMin = 0;
      durationMins = 90;
      moodLabel = 'Early Evening High-Intent';
      moodDetail = 'High engagement afternoon browser — hit early evening unwind';
    } else {
      targetStartHour = 18;
      targetStartMin = 30;
      durationMins = 90;
      moodLabel = 'Post-Work Relax Mood';
      moodDetail = 'Shift from afternoon rush to calm evening browsing';
    }
  } else if (h >= 17 && h < 22) {
    // Prime evening leisure shopper! Mirror exact mood window
    targetStartHour = Math.min(20, Math.max(18, h));
    targetStartMin = 0;
    durationMins = 90;
    moodLabel = 'Prime Evening Mood';
    moodDetail = 'Exact relaxed evening time she tried to buy';
  } else if (h >= 22 || h < 2) {
    // Late night scroller — do NOT email at midnight, catch calm next evening or late morning if returning
    if (repeatCount >= 2 || (sessionDurationMs && sessionDurationMs >= 10 * 60 * 1000)) {
      targetStartHour = 19;
      targetStartMin = 30;
      durationMins = 90;
      moodLabel = 'Night Owl Leisure';
      moodDetail = 'Deep late-night browse — send during calm evening wind-down';
    } else {
      targetStartHour = 10;
      targetStartMin = 0;
      durationMins = 90;
      moodLabel = 'Fresh Morning Follow-up';
      moodDetail = 'Late-night visit — avoid midnight, catch fresh AM inbox';
    }
  } else {
    // 2 AM – 7 AM
    targetStartHour = 9;
    targetStartMin = 30;
    durationMins = 90;
    moodLabel = 'Calm Morning Window';
    moodDetail = 'Early-hours checkout — send when day starts calmly';
  }

  // Build NEXT-DAY slot in customer's local timezone (relative to today in IST / UTC)
  const nowLocal = getTimePartsInZone(now, timeZone);
  const tomorrowProbe = new Date(Date.UTC(nowLocal.year, nowLocal.month - 1, nowLocal.day + 1, 12, 0, 0));
  const tomorrowLocal = getTimePartsInZone(tomorrowProbe, timeZone);

  // Weekend adjustment: Saturday/Sunday late-morning browsing performs great too
  const isTomorrowWeekend = tomorrowLocal.weekday === 'Sat' || tomorrowLocal.weekday === 'Sun';
  if (isTomorrowWeekend && targetStartHour < 10) {
    targetStartHour = 10;
    targetStartMin = 30;
    moodDetail += ' (adjusted later for weekend)';
  }

  let slotStartUtc = zonedLocalToUtcDate(
    tomorrowLocal.year,
    tomorrowLocal.month,
    tomorrowLocal.day,
    targetStartHour,
    targetStartMin,
    timeZone
  );
  // Also check if today's exact slot in customer timezone is currently active or still ahead today!
  const todaySlotStartUtc = zonedLocalToUtcDate(
    nowLocal.year,
    nowLocal.month,
    nowLocal.day,
    targetStartHour,
    targetStartMin,
    timeZone
  );
  const todaySlotEndUtc = new Date(todaySlotStartUtc.getTime() + durationMins * 60 * 1000);
  const isWithinWindowNow = now >= todaySlotStartUtc && now <= todaySlotEndUtc;

  // Pick today's remaining window label if still active right now, otherwise tomorrow's window
  if (isWithinWindowNow) {
    slotStartUtc = todaySlotStartUtc;
  }
  const slotEndUtc = new Date(slotStartUtc.getTime() + durationMins * 60 * 1000);

  const recommendedIstRange = `${formatClock(slotStartUtc, 'Asia/Kolkata')} – ${formatClock(slotEndUtc, 'Asia/Kolkata')} IST`;
  const recommendedLocalRange = `${formatClock(slotStartUtc, timeZone)} – ${formatClock(slotEndUtc, timeZone, true)}`;

  const nowIst = getTimePartsInZone(now, 'Asia/Kolkata');
  const slotIst = getTimePartsInZone(slotStartUtc, 'Asia/Kolkata');
  const dayDiff = Math.round(
    (Date.UTC(slotIst.year, slotIst.month - 1, slotIst.day) - Date.UTC(nowIst.year, nowIst.month - 1, nowIst.day)) /
      (24 * 3600 * 1000)
  );
  const recommendedDateLabel = isWithinWindowNow
    ? 'Live Now'
    : dayDiff === 0
    ? 'Today'
    : dayDiff === 1
    ? 'Tomorrow'
    : new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', weekday: 'short', day: 'numeric', month: 'short' }).format(slotStartUtc);

  const checkoutLocalTime = `${formatClock(createdAt, timeZone, true)}`;

  const extraNotes: string[] = [];
  if (repeatCount >= 2) extraNotes.push(`${repeatCount} checkout tries`);
  if (itemCount >= 2) extraNotes.push(`${itemCount} items`);
  if (isPaidAd) extraNotes.push('Paid IG/FB Ad');
  const extraText = extraNotes.length > 0 ? ` • ${extraNotes.join(', ')}` : '';

  return {
    timeZone,
    locationLabel,
    recommendedDateLabel,
    recommendedIstRange,
    recommendedLocalRange,
    checkoutLocalTime,
    timeSpentLabel,
    deviceLabel,
    intentLevel,
    moodLabel,
    reason: `${moodDetail} • ${deviceLabel}${extraText}`,
    isWithinWindowNow,
    sortKeyIstMinutes: slotIst.hour * 60 + slotIst.minute,
  };
}

const EMAIL_TLD_COUNTRY: Record<string, string> = {
  uk: 'United Kingdom',
  mx: 'Mexico',
  de: 'Germany',
  fr: 'France',
  it: 'Italy',
  es: 'Spain',
  nl: 'Netherlands',
  pl: 'Poland',
  au: 'Australia',
  ca: 'Canada',
  in: 'India',
  nz: 'New Zealand',
  br: 'Brazil',
  ae: 'United Arab Emirates',
  se: 'Sweden',
  no: 'Norway',
  dk: 'Denmark',
  ch: 'Switzerland',
  at: 'Austria',
  be: 'Belgium',
  pt: 'Portugal',
  ie: 'Ireland',
  jp: 'Japan',
  sg: 'Singapore',
};

export interface NewsletterSendTimeRecommendation extends SendTimeRecommendation {
  sourceBadge: 'Matched Order' | 'Paid Buyer' | 'TLD + Signup' | 'Signup Time';
}

export function getNewsletterRecommendedSendTime(
  subscriber: { email: string; created_at: string },
  matchedOrders: Array<OrderForSendTime & { payment_status?: string | null }>,
  opts?: { now?: Date }
): NewsletterSendTimeRecommendation {
  const now = opts?.now || new Date();

  if (matchedOrders && matchedOrders.length > 0) {
    const sorted = [...matchedOrders].sort(
      (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
    );
    const hasPaid = sorted.some(
      (o) => o.payment_status === 'paid' || o.payment_status === 'completed'
    );
    const base = getRecommendedSendTime(sorted[0], {
      repeatOrderCount: sorted.length,
      now,
    });
    return {
      ...base,
      sourceBadge: hasPaid ? 'Paid Buyer' : 'Matched Order',
    };
  }

  // No order match — infer country from email TLD if available, and mirror signup time safely in IST
  const cleanEmail = String(subscriber.email || '').trim().toLowerCase();
  const tldMatch = cleanEmail.match(/\.([a-z]{2})$/);
  const inferredCountry = tldMatch ? EMAIL_TLD_COUNTRY[tldMatch[1]] : undefined;
  const signupDate = new Date(subscriber.created_at);

  if (inferredCountry) {
    const synthetic = getRecommendedSendTime(
      {
        id: `sub_${cleanEmail}`,
        created_at: subscriber.created_at,
        shipping_addresses: { country: inferredCountry },
        order_items: [],
        payments: [],
      },
      { repeatOrderCount: 1, now }
    );
    return {
      ...synthetic,
      locationLabel: inferredCountry,
      timeSpentLabel: 'Newsletter signup',
      deviceLabel: `${inferredCountry} estimate`,
      sourceBadge: 'TLD + Signup',
      reason: `Inferred ${inferredCountry} from email domain • mirrored signup hour (${synthetic.checkoutLocalTime})`,
    };
  }

  // Global fallback: mirror the exact IST time-of-day they signed up (clamped to readable daytime/evening window 9:30 AM – 9:30 PM IST)
  const signupIst = getTimePartsInZone(signupDate, 'Asia/Kolkata');
  const nowIst = getTimePartsInZone(now, 'Asia/Kolkata');
  const tomorrowProbe = new Date(Date.UTC(nowIst.year, nowIst.month - 1, nowIst.day + 1, 12, 0, 0));
  const tomorrowIst = getTimePartsInZone(tomorrowProbe, 'Asia/Kolkata');

  let targetStartHour = signupIst.hour;
  let targetStartMin = 0;
  let moodLabel = 'Active Signup Hour';
  let moodDetail = 'Mirrors the exact hour she joined your newsletter';

  if (signupIst.hour >= 22 || signupIst.hour < 8) {
    // Late night / early morning IST signup typically means US / UK / Mexico shopper browsing in their daytime/evening!
    targetStartHour = signupIst.hour >= 22 ? 20 : 9;
    targetStartMin = 30;
    moodLabel = 'Global Reader Window';
    moodDetail = 'Likely US/EU/MX shopper based on IST signup hour';
  } else if (signupIst.hour >= 17 && signupIst.hour < 22) {
    targetStartHour = Math.min(20, signupIst.hour);
    targetStartMin = 30;
    moodLabel = 'Evening Browse Mood';
    moodDetail = 'Joined during prime evening scroll — mirror tomorrow';
  }

  const durationMins = 90;
  const todayStartUtc = zonedLocalToUtcDate(nowIst.year, nowIst.month, nowIst.day, targetStartHour, targetStartMin, 'Asia/Kolkata');
  const todayEndUtc = new Date(todayStartUtc.getTime() + durationMins * 60 * 1000);
  const isWithinWindowNow = now >= todayStartUtc && now <= todayEndUtc;

  const slotStartUtc = isWithinWindowNow
    ? todayStartUtc
    : zonedLocalToUtcDate(tomorrowIst.year, tomorrowIst.month, tomorrowIst.day, targetStartHour, targetStartMin, 'Asia/Kolkata');
  const slotEndUtc = new Date(slotStartUtc.getTime() + durationMins * 60 * 1000);

  const recommendedIstRange = `${formatClock(slotStartUtc, 'Asia/Kolkata')} – ${formatClock(slotEndUtc, 'Asia/Kolkata')} IST`;
  const signupIstClock = `${formatClock(signupDate, 'Asia/Kolkata')} IST`;

  return {
    timeZone: 'Asia/Kolkata',
    locationLabel: 'Unknown country',
    recommendedDateLabel: isWithinWindowNow ? 'Live Now' : 'Tomorrow',
    recommendedIstRange,
    recommendedLocalRange: 'Global (signup-matched)',
    checkoutLocalTime: signupIstClock,
    timeSpentLabel: 'Newsletter signup',
    deviceLabel: 'Signup Form',
    intentLevel: 'Warm',
    moodLabel,
    reason: `${moodDetail} • Signed up at ${signupIstClock}`,
    isWithinWindowNow,
    sortKeyIstMinutes: targetStartHour * 60 + targetStartMin,
    sourceBadge: 'Signup Time',
  };
}
