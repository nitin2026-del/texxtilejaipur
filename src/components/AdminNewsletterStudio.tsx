'use client';

import React, { useEffect, useState, useCallback, useMemo } from 'react';
import { supabase } from '@/lib/supabase';
import {
  getNewsletterRecommendedSendTime,
  OrderForSendTime,
} from '@/utils/emailSendTime';
import {
  Mail,
  Send,
  Eye,
  CheckCircle2,
  Loader2,
  RefreshCw,
  Clock,
} from 'lucide-react';

interface SubscriberItem {
  id: string;
  email: string;
  created_at: string;
}

interface AdminNewsletterStudioProps {
  newsletters: SubscriberItem[];
  orders?: Array<OrderForSendTime & { payment_status?: string | null; profiles?: { email?: string | null } | null }>;
  showNotification: (msg: string, isError?: boolean) => void;
}

export const AdminNewsletterStudio: React.FC<AdminNewsletterStudioProps> = ({
  newsletters,
  orders = [],
  showNotification,
}) => {
  const [sentMap, setSentMap] = useState<Record<string, { sentAt: string }>>({});
  const [previewSubject, setPreviewSubject] = useState('');
  const [previewHtml, setPreviewHtml] = useState('');
  const [showPreview, setShowPreview] = useState(false);
  const [loadingPreview, setLoadingPreview] = useState(false);

  const [headline, setHeadline] = useState('');
  const [testEmail, setTestEmail] = useState('');
  const [resendAlreadySent, setResendAlreadySent] = useState(false);

  const [sendingEmailKey, setSendingEmailKey] = useState<string | null>(null);
  const [bulkSending, setBulkSending] = useState(false);
  const [testSending, setTestSending] = useState(false);

  const getHeaders = async () => {
    const {
      data: { session },
    } = await supabase.auth.getSession();
    return {
      'Content-Type': 'application/json',
      ...(session?.access_token ? { Authorization: `Bearer ${session.access_token}` } : {}),
    };
  };

  const loadData = useCallback(async () => {
    setLoadingPreview(true);
    try {
      const headers = await getHeaders();
      const res = await fetch('/api/admin/email-campaigns', { headers, cache: 'no-store' });
      const data = await res.json();
      if (res.ok) {
        setSentMap(data.history?.newsletterSent || {});
        if (data.newsletterPreview) {
          setPreviewSubject(data.newsletterPreview.subject || '');
          setPreviewHtml(data.newsletterPreview.html || '');
        }
      }
    } catch (err) {
      console.error('Failed to load newsletter studio:', err);
    } finally {
      setLoadingPreview(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const refreshPreview = async () => {
    setLoadingPreview(true);
    try {
      const headers = await getHeaders();
      const res = await fetch('/api/admin/email-campaigns', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          action: 'preview',
          type: 'newsletter',
          headline: headline || undefined,
        }),
      });
      const data = await res.json();
      if (res.ok && data.html) {
        setPreviewSubject(data.subject || '');
        setPreviewHtml(data.html);
        setShowPreview(true);
      }
    } catch {
      showNotification('Could not refresh preview', true);
    } finally {
      setLoadingPreview(false);
    }
  };

  const handleSendSingle = async (email: string) => {
    const clean = email.trim().toLowerCase();
    setSendingEmailKey(clean);
    try {
      const headers = await getHeaders();
      const res = await fetch('/api/admin/email-campaigns', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          action: 'send_newsletter_single',
          email: clean,
          headline: headline || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to send letter');
      if (data.history?.newsletterSent) {
        setSentMap(data.history.newsletterSent);
      }
      showNotification(`Jaipur Courtyard letter sent to ${clean}!`);
    } catch (err: any) {
      showNotification(err.message || 'Failed to send email', true);
    } finally {
      setSendingEmailKey(null);
    }
  };

  const handleSendTest = async () => {
    const clean = testEmail.trim().toLowerCase();
    if (!clean || !clean.includes('@')) {
      showNotification('Enter your email address first to send a test copy.', true);
      return;
    }
    setTestSending(true);
    try {
      const headers = await getHeaders();
      const res = await fetch('/api/admin/email-campaigns', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          action: 'send_newsletter_single',
          testEmail: clean,
          headline: headline || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Test send failed');
      showNotification(`Test letter sent to ${clean}! Check your inbox.`);
    } catch (err: any) {
      showNotification(err.message || 'Failed to send test email', true);
    } finally {
      setTestSending(false);
    }
  };

  const handleSendBulk = async () => {
    if (newsletters.length === 0) {
      showNotification('No newsletter subscribers yet.', true);
      return;
    }
    setBulkSending(true);
    try {
      const headers = await getHeaders();
      const res = await fetch('/api/admin/email-campaigns', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          action: 'send_newsletter_bulk',
          headline: headline || undefined,
          resendAlreadySent,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Bulk send failed');
      if (data.history?.newsletterSent) {
        setSentMap(data.history.newsletterSent);
      }
      showNotification(
        `Sent Jaipur Courtyard letter to ${data.sentCount} subscriber${data.sentCount === 1 ? '' : 's'}!${
          data.skippedAlreadySent ? ` (${data.skippedAlreadySent} already received it)` : ''
        }`
      );
    } catch (err: any) {
      showNotification(err.message || 'Bulk newsletter send failed', true);
    } finally {
      setBulkSending(false);
    }
  };

  const ordersByEmail = useMemo(() => {
    const map = new Map<string, Array<OrderForSendTime & { payment_status?: string | null }>>();
    for (const o of orders) {
      const em = String(o.guest_email || o.profiles?.email || '').trim().toLowerCase();
      if (!em || !em.includes('@')) continue;
      const list = map.get(em) || [];
      list.push(o);
      map.set(em, list);
    }
    return map;
  }, [orders]);

  const unsentCount = newsletters.filter(
    (n) => !sentMap[String(n.email || '').trim().toLowerCase()]
  ).length;

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-3xl border border-zinc-200 p-6 md:p-8 shadow-sm space-y-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-5 border-b border-zinc-100">
          <div>
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-900 border border-amber-200 text-[10px] font-bold uppercase tracking-wider mb-2">
              Separate Artisan Story Email · Zero Discounts / Non-Marketing
            </div>
            <h2 className="text-xl md:text-2xl font-serif font-bold text-zinc-900">
              Notes from Our Jaipur Courtyard — 1-Click Subscriber Letter
            </h2>
            <p className="text-xs text-zinc-500 mt-1 max-w-2xl">
              Connects genuinely with people who love handmade textiles — sharing the story of your generational Suzani &amp; Aari needlework, breathable pure cotton lining, and 4 handcrafted works from the studio (completely different from the unpaid checkout note).
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                if (!showPreview && !previewHtml) refreshPreview();
                else setShowPreview((p) => !p);
              }}
              className="px-4 py-2.5 rounded-xl bg-zinc-100 hover:bg-zinc-200 text-zinc-800 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Eye className="h-4 w-4" />
              {showPreview ? 'Hide Preview' : 'Preview Letter'}
            </button>

            <button
              type="button"
              onClick={handleSendBulk}
              disabled={bulkSending || newsletters.length === 0}
              className="px-5 py-2.5 rounded-xl bg-[#4a251d] hover:bg-[#381b15] text-white text-xs font-bold flex items-center gap-2 shadow-md transition-all cursor-pointer disabled:opacity-50"
            >
              {bulkSending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Send className="h-4 w-4" />
              )}
              Send 1-Click to {resendAlreadySent ? `All (${newsletters.length})` : `Unsent (${unsentCount})`}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-end">
          <div>
            <label className="block text-[11px] font-bold text-zinc-700 uppercase tracking-wider mb-1">
              Optional Custom Story Title (Leave blank for default)
            </label>
            <input
              type="text"
              value={headline}
              onChange={(e) => setHeadline(e.target.value)}
              placeholder="Why No Two Jackets Leaving Our Rajasthan Courtyard Are Ever Alike"
              className="w-full bg-zinc-50 border border-zinc-200 rounded-xl px-3.5 py-2 text-xs text-zinc-900"
            />
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-end gap-2">
            <div className="flex-1">
              <label className="block text-[11px] font-bold text-zinc-700 uppercase tracking-wider mb-1">
                Send Test Copy to Your Own Email
              </label>
              <input
                type="email"
                value={testEmail}
                onChange={(e) => setTestEmail(e.target.value)}
                placeholder="your-email@gmail.com"
                className="w-full bg-zinc-50 border border-zinc-200 rounded-xl px-3.5 py-2 text-xs text-zinc-900"
              />
            </div>
            <button
              type="button"
              onClick={handleSendTest}
              disabled={testSending}
              className="px-4 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              {testSending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Mail className="h-3.5 w-3.5" />}
              Send Test
            </button>
          </div>
        </div>

        <div className="flex items-center justify-between pt-1">
          <label className="inline-flex items-center gap-2 text-xs text-zinc-600 cursor-pointer">
            <input
              type="checkbox"
              checked={resendAlreadySent}
              onChange={(e) => setResendAlreadySent(e.target.checked)}
              className="accent-amber-800 h-4 w-4"
            />
            Include subscribers who already received an earlier studio letter
          </label>
          {showPreview && (
            <button
              type="button"
              onClick={refreshPreview}
              disabled={loadingPreview}
              className="text-xs font-semibold text-amber-900 hover:underline flex items-center gap-1 cursor-pointer"
            >
              <RefreshCw className={`h-3 w-3 ${loadingPreview ? 'animate-spin' : ''}`} /> Refresh Preview
            </button>
          )}
        </div>

        {showPreview && (
          <div className="rounded-2xl border border-stone-200 overflow-hidden bg-stone-100">
            <div className="px-4 py-2.5 bg-stone-200/70 border-b border-stone-300 text-xs text-zinc-700">
              <strong>Subject:</strong> {previewSubject}
            </div>
            <iframe
              title="Newsletter Artisan Story Preview"
              srcDoc={previewHtml}
              className="w-full h-[560px] bg-white border-0"
            />
          </div>
        )}
      </div>

      <div className="glass-card p-6 rounded-3xl border border-zinc-200">
        <div className="flex justify-between items-center mb-6">
          <h3 className="text-base font-bold flex items-center gap-2 text-zinc-900">
            <Mail className="h-4 w-4 text-[#4a251d]" /> Newsletter Subscribers
          </h3>
          <span className="text-[10px] bg-white text-zinc-600 border border-zinc-200 px-3 py-1 rounded-full font-mono">
            {newsletters.length} total · {unsentCount} unsent
          </span>
        </div>

        {newsletters.length === 0 ? (
          <div className="text-center py-12 border border-zinc-200 border-dashed rounded-2xl bg-white/50">
            <p className="text-sm font-semibold text-zinc-600">No subscribers yet</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#FDFBF7]/50 border-b border-zinc-200 text-zinc-600 font-medium">
                  <th className="p-4">Email Address</th>
                  <th className="p-4">Subscribed On</th>
                  <th className="p-4">Recommended IST Time</th>
                  <th className="p-4">Status</th>
                  <th className="p-4 text-right">1-Click Send</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200">
                {newsletters.map((sub) => {
                  const key = String(sub.email || '').trim().toLowerCase();
                  const sentInfo = sentMap[key];
                  const isSendingThis = sendingEmailKey === key;
                  const matched = ordersByEmail.get(key) || [];
                  const rec = getNewsletterRecommendedSendTime(sub, matched);
                  const intentStyles =
                    rec.intentLevel === 'High'
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                      : rec.intentLevel === 'Warm'
                      ? 'bg-amber-50 text-amber-700 border-amber-200'
                      : 'bg-zinc-100 text-zinc-600 border-zinc-200';

                  return (
                    <tr key={sub.id} className="hover:bg-white/50 transition-colors">
                      <td className="p-4 font-medium text-zinc-900">{sub.email}</td>
                      <td className="p-4 text-zinc-500 font-mono">
                        {new Date(sub.created_at).toLocaleDateString(undefined, {
                          year: 'numeric',
                          month: 'short',
                          day: 'numeric',
                        })}
                      </td>
                      <td className="p-4">
                        <div
                          className={`max-w-[230px] rounded-lg border px-2.5 py-1.5 text-left leading-snug ${
                            rec.isWithinWindowNow
                              ? 'bg-emerald-50/80 border-emerald-300 text-emerald-900'
                              : 'bg-amber-50/60 border-amber-200/80 text-zinc-800'
                          }`}
                          title={`${rec.moodLabel}: ${rec.reason}`}
                        >
                          <div className="flex items-center justify-between gap-1.5">
                            <span className="inline-flex items-center gap-1 text-[9px] font-bold uppercase tracking-wide text-zinc-700">
                              <Clock className="h-2.5 w-2.5 shrink-0 text-amber-600" />
                              {rec.isWithinWindowNow ? 'Best Now (IST)' : `${rec.recommendedDateLabel} IST`}
                            </span>
                            <span className={`text-[8px] font-bold px-1 py-0.5 rounded border uppercase ${intentStyles}`}>
                              {rec.intentLevel}
                            </span>
                          </div>
                          <div className="text-[10.5px] font-extrabold text-zinc-900 mt-0.5">
                            {rec.recommendedIstRange}
                          </div>
                          <div className="text-[9px] text-zinc-600 mt-0.5">
                            {rec.sourceBadge === 'Matched Order' || rec.sourceBadge === 'Paid Buyer'
                              ? `Local: ${rec.recommendedLocalRange} • ${rec.locationLabel}`
                              : rec.sourceBadge === 'TLD + Signup'
                              ? `Local: ${rec.recommendedLocalRange} (${rec.locationLabel})`
                              : `Signed up: ${rec.checkoutLocalTime}`}
                          </div>
                          <div className="text-[8.5px] font-semibold text-amber-800/90 mt-0.5">
                            {rec.moodLabel} · {rec.sourceBadge}
                            {rec.timeSpentLabel && rec.sourceBadge !== 'Signup Time' && rec.sourceBadge !== 'TLD + Signup'
                              ? ` (${rec.timeSpentLabel})`
                              : ''}
                          </div>
                        </div>
                      </td>
                      <td className="p-4">
                        {sentInfo ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-bold">
                            <CheckCircle2 className="h-3 w-3" /> Sent{' '}
                            {new Date(sentInfo.sentAt).toLocaleDateString(undefined, {
                              month: 'short',
                              day: 'numeric',
                            })}
                          </span>
                        ) : (
                          <span className="text-[10px] text-zinc-400 font-medium">Not sent yet</span>
                        )}
                      </td>
                      <td className="p-4 text-right">
                        <button
                          type="button"
                          onClick={() => handleSendSingle(sub.email)}
                          disabled={isSendingThis}
                          className={`px-3 py-1.5 rounded-lg text-[11px] font-bold inline-flex items-center gap-1.5 transition-all cursor-pointer disabled:opacity-50 ${
                            sentInfo
                              ? 'bg-zinc-100 hover:bg-zinc-200 text-zinc-700 border border-zinc-200'
                              : 'bg-[#4a251d] hover:bg-[#381b15] text-white shadow-xs'
                          }`}
                        >
                          {isSendingThis ? (
                            <Loader2 className="h-3 w-3 animate-spin" />
                          ) : (
                            <Send className="h-3 w-3" />
                          )}
                          {sentInfo ? 'Send Again' : 'Send 1-Click'}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
