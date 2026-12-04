'use client';

import React, { useState } from 'react';
import { supabase } from '@/lib/supabase';
import {
  Mail,
  Send,
  Eye,
  Loader2,
  X,
} from 'lucide-react';

interface AdminCheckoutRecoveryBarProps {
  unpaidEligibleCount: number;
  onBulkSent: (newCheckoutSentMap: Record<string, any>) => void;
  showNotification: (msg: string, isError?: boolean) => void;
}

export const AdminCheckoutRecoveryBar: React.FC<AdminCheckoutRecoveryBarProps> = ({
  unpaidEligibleCount,
  onBulkSent,
  showNotification,
}) => {
  const [bulkSending, setBulkSending] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewSubject, setPreviewSubject] = useState('');
  const [previewHtml, setPreviewHtml] = useState('');
  const [testEmail, setTestEmail] = useState('');
  const [testSending, setTestSending] = useState(false);
  const [sampleOrderId, setSampleOrderId] = useState('');

  const getHeaders = async () => {
    const {
      data: { session },
    } = await supabase.auth.getSession();
    return {
      'Content-Type': 'application/json',
      ...(session?.access_token ? { Authorization: `Bearer ${session.access_token}` } : {}),
    };
  };

  const handleOpenPreview = async () => {
    setPreviewOpen(true);
    setPreviewLoading(true);
    try {
      const headers = await getHeaders();
      const res = await fetch('/api/admin/email-campaigns', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          action: 'preview',
          type: 'checkout',
        }),
      });
      const data = await res.json();
      if (res.ok && data.html) {
        setPreviewSubject(data.subject || '');
        setPreviewHtml(data.html || '');
        if (data.resumeUrl) {
          const m = String(data.resumeUrl).match(/\/pay\/([0-9a-f-]{36})/i);
          if (m) setSampleOrderId(m[1]);
        }
      }
    } catch {
      showNotification('Could not load email preview', true);
    } finally {
      setPreviewLoading(false);
    }
  };

  const handleSendBulkUnpaid = async () => {
    setBulkSending(true);
    try {
      const headers = await getHeaders();
      const res = await fetch('/api/admin/email-campaigns', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          action: 'send_checkout_bulk',
          resendAlreadySent: false,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Bulk email send failed');
      if (data.history?.checkoutSent) {
        onBulkSent(data.history.checkoutSent);
      }
      if (data.sentCount === 0) {
        showNotification('All eligible unpaid customers have already received a studio note!');
      } else {
        showNotification(
          `Sent personal Jaipur studio note to ${data.sentCount} unpaid customer${
            data.sentCount === 1 ? '' : 's'
          }!`
        );
      }
    } catch (err: any) {
      showNotification(err.message || 'Failed to send unpaid checkout emails', true);
    } finally {
      setBulkSending(false);
    }
  };

  const handleSendTestCheckoutEmail = async () => {
    const clean = testEmail.trim().toLowerCase();
    if (!clean || !clean.includes('@')) {
      showNotification('Enter your own email first to receive a test copy.', true);
      return;
    }
    if (!sampleOrderId) {
      showNotification('No sample order available yet to generate a test email.', true);
      return;
    }
    setTestSending(true);
    try {
      const headers = await getHeaders();
      const res = await fetch('/api/admin/email-campaigns', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          action: 'send_checkout_single',
          orderId: sampleOrderId,
          testEmail: clean,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to send test email');
      showNotification(`Test studio note sent to ${clean}!`);
    } catch (err: any) {
      showNotification(err.message || 'Failed to send test email', true);
    } finally {
      setTestSending(false);
    }
  };

  return (
    <>
      <div className="bg-white rounded-3xl p-5 md:p-6 border border-stone-200 shadow-sm">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-stone-100 text-stone-700 border border-stone-200 text-[10px] font-bold uppercase tracking-wider">
              <Mail className="h-3 w-3" /> 1-Click Unpaid Checkout Studio Note
            </span>
            <h3 className="text-base md:text-lg font-serif font-bold text-zinc-900">
              Personal Artisan Note for Unpaid Checkouts (Zero Marketing / No Discounts)
            </h3>
            <p className="text-xs text-zinc-500 max-w-2xl leading-relaxed">
              Sends a warm, personal letter from the Textile Jaipur Team sharing your 3–7 day hand-embroidery specialty, asking gently if a payment error got in the way, offering daylight videos or measurements, and including their pre-saved checkout link.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={handleOpenPreview}
              className="px-3.5 py-2.5 rounded-xl bg-stone-100 hover:bg-stone-200 text-zinc-800 border border-stone-200 text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer"
            >
              <Eye className="h-3.5 w-3.5" /> Preview Note
            </button>

            <button
              type="button"
              onClick={handleSendBulkUnpaid}
              disabled={bulkSending || unpaidEligibleCount === 0}
              className="px-4 py-2.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-bold flex items-center gap-1.5 shadow-sm transition-all cursor-pointer disabled:opacity-50"
            >
              {bulkSending ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Send className="h-3.5 w-3.5" />
              )}
              Send 1-Click to All Unsent Unpaid ({unpaidEligibleCount})
            </button>
          </div>
        </div>
      </div>

      {previewOpen && (
        <div className="fixed inset-0 z-[120] bg-black/75 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl border border-zinc-200 max-w-2xl w-full max-h-[90vh] flex flex-col overflow-hidden shadow-2xl">
            <div className="px-5 py-4 border-b border-zinc-200 flex items-center justify-between gap-3 bg-stone-50">
              <div className="min-w-0">
                <p className="text-[10px] font-bold uppercase tracking-wider text-stone-600">
                  Personal Studio Note Preview (Unpaid Checkouts)
                </p>
                <p className="text-xs font-semibold text-zinc-800 truncate mt-0.5">
                  Subject: {previewSubject || 'Loading...'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewOpen(false)}
                className="p-1.5 rounded-lg text-zinc-500 hover:text-zinc-900 hover:bg-zinc-200/60 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 bg-stone-100 overflow-hidden">
              {previewLoading ? (
                <div className="h-[460px] flex flex-col items-center justify-center gap-2 text-zinc-500 text-xs">
                  <Loader2 className="h-7 w-7 animate-spin text-stone-700" />
                  Loading studio note preview…
                </div>
              ) : (
                <iframe
                  title="Checkout Studio Note Preview"
                  srcDoc={previewHtml}
                  className="w-full h-[460px] border-0 bg-white"
                />
              )}
            </div>

            <div className="px-5 py-3.5 border-t border-zinc-200 bg-white flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5">
              <div className="flex items-center gap-2 flex-1">
                <input
                  type="email"
                  value={testEmail}
                  onChange={(e) => setTestEmail(e.target.value)}
                  placeholder="Send test copy to your email..."
                  className="flex-1 bg-zinc-50 border border-zinc-200 rounded-xl px-3 py-2 text-xs text-zinc-900"
                />
                <button
                  type="button"
                  onClick={handleSendTestCheckoutEmail}
                  disabled={testSending}
                  className="px-3.5 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-bold flex items-center gap-1.5 shrink-0 cursor-pointer disabled:opacity-50"
                >
                  {testSending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Mail className="h-3.5 w-3.5" />}
                  Send Test
                </button>
              </div>
              <button
                type="button"
                onClick={() => setPreviewOpen(false)}
                className="px-4 py-2 rounded-xl border border-zinc-200 text-xs font-bold text-zinc-700 hover:bg-zinc-50 cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
