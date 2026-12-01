'use client';

import React, { useEffect, useState, useCallback } from 'react';
import { supabase } from '@/lib/supabase';
import {
  ShieldCheck,
  Lock,
  Bell,
  Globe,
  Download,
  RefreshCw,
  AlertTriangle,
  CheckCircle,
  Unlock,
  Activity,
  Loader2,
  Mail,
  KeyRound,
} from 'lucide-react';

interface SecuritySettings {
  twoFactorEnabled: boolean;
  loginAlertsEnabled: boolean;
  suspiciousDetectionEnabled: boolean;
  alertEmail: string;
  maxLoginAttempts: number;
  lockoutMinutes: number;
}

interface LoginLockEntry {
  key: string;
  email: string;
  ip: string;
  country: string;
  count: number;
  lockedUntil: number;
}

interface SecurityLogEntry {
  id: string;
  timestamp: string;
  type: string;
  severity: 'info' | 'warning' | 'critical';
  actorEmail: string;
  action: string;
  ip: string;
  country: string;
  userAgent: string;
}

export function AdminSecurityCenter({
  showNotification,
}: {
  showNotification?: (msg: string, isError?: boolean) => void;
}) {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [downloadingBackup, setDownloadingBackup] = useState(false);
  const [unblocking, setUnblocking] = useState(false);
  const [filterType, setFilterType] = useState<'all' | 'threats' | 'logins' | 'actions'>('all');

  const [settings, setSettings] = useState<SecuritySettings>({
    twoFactorEnabled: false,
    loginAlertsEnabled: true,
    suspiciousDetectionEnabled: true,
    alertEmail: 'priyanshug863@gmail.com',
    maxLoginAttempts: 5,
    lockoutMinutes: 15,
  });
  const [activeLocks, setActiveLocks] = useState<LoginLockEntry[]>([]);
  const [logs, setLogs] = useState<SecurityLogEntry[]>([]);

  const getHeaders = async () => {
    const {
      data: { session },
    } = await supabase.auth.getSession();
    return {
      'Content-Type': 'application/json',
      ...(session?.access_token ? { Authorization: `Bearer ${session.access_token}` } : {}),
    };
  };

  const fetchSecurityData = useCallback(async () => {
    setLoading(true);
    try {
      const headers = await getHeaders();
      const res = await fetch('/api/admin/security', {
        headers,
        cache: 'no-store',
      });
      const data = await res.json();
      if (res.ok && data.settings) {
        setSettings(data.settings);
        setActiveLocks(data.activeLocks || []);
        setLogs(data.logs || []);
      }
    } catch (err) {
      console.error('Failed to load security center:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchSecurityData();
  }, [fetchSecurityData]);

  const handleSaveSettings = async (override?: Partial<SecuritySettings>) => {
    const next = { ...settings, ...(override || {}) };
    setSettings(next);
    setSaving(true);
    try {
      const headers = await getHeaders();
      const res = await fetch('/api/admin/security', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          action: 'update_settings',
          settings: next,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to update security settings');
      if (data.settings) setSettings(data.settings);
      showNotification?.('Website security settings saved!');
      fetchSecurityData();
    } catch (err: any) {
      showNotification?.(err.message || 'Could not save security settings', true);
    } finally {
      setSaving(false);
    }
  };

  const handleUnblockAll = async (key?: string) => {
    setUnblocking(true);
    try {
      const headers = await getHeaders();
      const res = await fetch('/api/admin/security', {
        method: 'POST',
        headers,
        body: JSON.stringify({ action: 'unblock_locks', key }),
      });
      if (!res.ok) throw new Error('Failed to clear lockouts');
      showNotification?.('Temporary login blocks cleared!');
      fetchSecurityData();
    } catch (err: any) {
      showNotification?.(err.message || 'Failed to unblock', true);
    } finally {
      setUnblocking(false);
    }
  };

  const handleDownloadBackup = async () => {
    setDownloadingBackup(true);
    try {
      const headers = await getHeaders();
      const res = await fetch('/api/admin/backup', { headers });
      if (!res.ok) {
        const errJson = await res.json().catch(() => ({}));
        throw new Error(errJson.error || 'Backup download failed');
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      const dateStr = new Date().toISOString().slice(0, 10);
      a.href = url;
      a.download = `textilejaipur-backup-${dateStr}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      showNotification?.('Full website backup downloaded to your computer!');
      fetchSecurityData();
    } catch (err: any) {
      showNotification?.(err.message || 'Failed to download backup', true);
    } finally {
      setDownloadingBackup(false);
    }
  };

  const filteredLogs = logs.filter((l) => {
    if (filterType === 'threats') {
      return (
        l.type === 'login_failed' ||
        l.type === 'login_blocked' ||
        l.type === 'suspicious_login' ||
        l.type === 'bot_blocked'
      );
    }
    if (filterType === 'logins') {
      return l.type === 'login_success' || l.type === 'suspicious_login';
    }
    if (filterType === 'actions') {
      return l.type === 'admin_action' || l.type === 'security_change';
    }
    return true;
  });

  if (loading) {
    return (
      <div className="p-16 text-center space-y-3 bg-white rounded-3xl border border-zinc-200">
        <Loader2 className="h-8 w-8 animate-spin text-emerald-600 mx-auto" />
        <p className="text-xs text-zinc-500">Checking website security shield...</p>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Top Active Shield Status Banner */}
      <div className="bg-gradient-to-r from-emerald-950 via-zinc-900 to-zinc-900 text-white rounded-3xl p-6 md:p-8 border border-emerald-800/40 shadow-lg">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="flex items-start gap-4">
            <div className="p-3.5 rounded-2xl bg-emerald-500/20 border border-emerald-400/30 shrink-0">
              <ShieldCheck className="h-8 w-8 text-emerald-400" />
            </div>
            <div className="space-y-1.5">
              <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 text-[11px] font-bold uppercase tracking-wider">
                <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" /> Active Protection
              </div>
              <h2 className="text-xl md:text-2xl font-bold tracking-tight">
                Your Website Is Protected Against Bots &amp; Hackers
              </h2>
              <p className="text-xs md:text-sm text-zinc-300 max-w-2xl leading-relaxed">
                All admin &amp; store settings are locked to your verified admin login only. Wrong-password guessing bots are automatically blocked, card CVVs never touch your database (PayPal encrypted checkout), and anti-bot shields protect your forms &amp; AI tools.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              onClick={handleDownloadBackup}
              disabled={downloadingBackup}
              className="px-4 py-2.5 rounded-xl bg-white text-zinc-900 hover:bg-zinc-100 text-xs font-bold flex items-center gap-2 transition-all shadow cursor-pointer disabled:opacity-60"
            >
              {downloadingBackup ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Download className="h-4 w-4 text-emerald-700" />
              )}
              Download Full Backup
            </button>
            <button
              onClick={fetchSecurityData}
              className="px-3.5 py-2.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-200 border border-zinc-700 text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer"
            >
              <RefreshCw className="h-3.5 w-3.5" /> Refresh
            </button>
          </div>
        </div>

        {/* Plain-English Protection Badges */}
        <div className="grid grid-cols-2 md:grid-cols-5 gap-3 mt-6 pt-6 border-t border-white/10 text-xs">
          <div className="bg-white/5 rounded-xl p-3 border border-white/10">
            <p className="text-emerald-400 font-bold flex items-center gap-1.5">
              <CheckCircle className="h-3.5 w-3.5" /> Admin APIs Locked
            </p>
            <p className="text-[11px] text-zinc-400 mt-0.5">Hackers &amp; bots blocked</p>
          </div>
          <div className="bg-white/5 rounded-xl p-3 border border-white/10">
            <p className="text-emerald-400 font-bold flex items-center gap-1.5">
              <CheckCircle className="h-3.5 w-3.5" /> {settings.maxLoginAttempts}-Try Auto-Lock
            </p>
            <p className="text-[11px] text-zinc-400 mt-0.5">Locks {settings.lockoutMinutes} min after wrong tries</p>
          </div>
          <div className="bg-white/5 rounded-xl p-3 border border-white/10">
            <p className="text-emerald-400 font-bold flex items-center gap-1.5">
              <CheckCircle className="h-3.5 w-3.5" /> Anti-Bot Rate Limit
            </p>
            <p className="text-[11px] text-zinc-400 mt-0.5">Stops spam &amp; AI abuse</p>
          </div>
          <div className="bg-white/5 rounded-xl p-3 border border-white/10">
            <p className="text-emerald-400 font-bold flex items-center gap-1.5">
              <CheckCircle className="h-3.5 w-3.5" /> Payments Encrypted
            </p>
            <p className="text-[11px] text-zinc-400 mt-0.5">Zero card/CVV stored</p>
          </div>
          <div className="bg-white/5 rounded-xl p-3 border border-white/10 col-span-2 md:col-span-1">
            <p
              className={`font-bold flex items-center gap-1.5 ${
                settings.twoFactorEnabled ? 'text-emerald-400' : 'text-amber-300'
              }`}
            >
              <KeyRound className="h-3.5 w-3.5" /> 2-Step Login Code:{' '}
              {settings.twoFactorEnabled ? 'ON' : 'OFF'}
            </p>
            <p className="text-[11px] text-zinc-400 mt-0.5">
              {settings.twoFactorEnabled ? '6-digit email code required' : 'Turn ON below anytime'}
            </p>
          </div>
        </div>
      </div>

      {/* Simple Security Switches You Control */}
      <div className="bg-white rounded-3xl border border-zinc-200 p-6 md:p-8 shadow-sm space-y-6">
        <div>
          <h3 className="text-lg font-bold text-zinc-900 flex items-center gap-2">
            <Lock className="h-5 w-5 text-emerald-600" /> Security Controls (Plain &amp; Simple)
          </h3>
          <p className="text-xs text-zinc-500 mt-1">
            Turn extra login protections ON or OFF anytime with one click. Customer shopping &amp; Meta Ads are never slowed down.
          </p>
        </div>

        <div className="divide-y divide-zinc-100">
          {/* Toggle 1: 2FA */}
          <div className="py-4 flex items-center justify-between gap-4">
            <div className="space-y-1">
              <p className="text-sm font-bold text-zinc-900 flex items-center gap-2">
                <KeyRound className="h-4 w-4 text-violet-600" />
                2-Step Email Code When Logging Into Admin (2FA)
              </p>
              <p className="text-xs text-zinc-500 max-w-xl">
                When ON, anyone logging into <code className="bg-zinc-100 px-1.5 py-0.5 rounded">/admin</code> from a new device must also type a 6-digit security code sent to your email below. Your current browser stays trusted for 7 days.
              </p>
            </div>
            <label className="relative inline-flex items-center cursor-pointer shrink-0">
              <input
                type="checkbox"
                className="sr-only peer"
                checked={settings.twoFactorEnabled}
                onChange={(e) => handleSaveSettings({ twoFactorEnabled: e.target.checked })}
              />
              <div className="w-12 h-6 bg-zinc-200 rounded-full peer peer-checked:bg-emerald-600 peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border after:rounded-full after:h-5 after:w-5 after:transition-all" />
            </label>
          </div>

          {/* Toggle 2: Login Email Notifications */}
          <div className="py-4 flex items-center justify-between gap-4">
            <div className="space-y-1">
              <p className="text-sm font-bold text-zinc-900 flex items-center gap-2">
                <Bell className="h-4 w-4 text-amber-600" />
                Email Alert on Admin Login &amp; Blocked Hacker Tries
              </p>
              <p className="text-xs text-zinc-500 max-w-xl">
                Sends you an instant email if someone logs into Admin or if someone gets blocked after guessing the wrong password 5 times.
              </p>
            </div>
            <label className="relative inline-flex items-center cursor-pointer shrink-0">
              <input
                type="checkbox"
                className="sr-only peer"
                checked={settings.loginAlertsEnabled}
                onChange={(e) => handleSaveSettings({ loginAlertsEnabled: e.target.checked })}
              />
              <div className="w-12 h-6 bg-zinc-200 rounded-full peer peer-checked:bg-emerald-600 peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border after:rounded-full after:h-5 after:w-5 after:transition-all" />
            </label>
          </div>

          {/* Toggle 3: Suspicious Country / IP Detection */}
          <div className="py-4 flex items-center justify-between gap-4">
            <div className="space-y-1">
              <p className="text-sm font-bold text-zinc-900 flex items-center gap-2">
                <Globe className="h-4 w-4 text-blue-600" />
                Suspicious New Device / Foreign Country Detection
              </p>
              <p className="text-xs text-zinc-500 max-w-xl">
                Automatically flags and emails a warning if an admin login happens from an unfamiliar IP address or country.
              </p>
            </div>
            <label className="relative inline-flex items-center cursor-pointer shrink-0">
              <input
                type="checkbox"
                className="sr-only peer"
                checked={settings.suspiciousDetectionEnabled}
                onChange={(e) => handleSaveSettings({ suspiciousDetectionEnabled: e.target.checked })}
              />
              <div className="w-12 h-6 bg-zinc-200 rounded-full peer peer-checked:bg-emerald-600 peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border after:rounded-full after:h-5 after:w-5 after:transition-all" />
            </label>
          </div>
        </div>

        {/* Email + Lockout Settings Row */}
        <div className="pt-4 border-t border-zinc-100 grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
          <div>
            <label className="block text-xs font-bold text-zinc-700 mb-1.5 flex items-center gap-1.5">
              <Mail className="h-3.5 w-3.5 text-zinc-500" /> Security Code &amp; Alert Email
            </label>
            <input
              type="email"
              value={settings.alertEmail}
              onChange={(e) => setSettings({ ...settings, alertEmail: e.target.value })}
              placeholder="priyanshug863@gmail.com"
              className="w-full bg-zinc-50 border border-zinc-200 rounded-xl px-3.5 py-2.5 text-xs text-zinc-900 focus:outline-none focus:border-emerald-500"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-zinc-700 mb-1.5">
              Max Wrong Password Tries (Before Block)
            </label>
            <select
              value={settings.maxLoginAttempts}
              onChange={(e) =>
                setSettings({ ...settings, maxLoginAttempts: parseInt(e.target.value, 10) || 5 })
              }
              className="w-full bg-zinc-50 border border-zinc-200 rounded-xl px-3.5 py-2.5 text-xs text-zinc-900 focus:outline-none focus:border-emerald-500"
            >
              <option value={3}>3 attempts (Strict)</option>
              <option value={5}>5 attempts (Recommended)</option>
              <option value={8}>8 attempts</option>
            </select>
          </div>

          <button
            onClick={() => handleSaveSettings()}
            disabled={saving}
            className="w-full py-2.5 px-4 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-bold flex items-center justify-center gap-2 transition-all cursor-pointer disabled:opacity-60"
          >
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle className="h-4 w-4" />}
            Save Security Settings
          </button>
        </div>
      </div>

      {/* Active Blocked Attackers (Only shown or highlighted when locks exist) */}
      {activeLocks.length > 0 && (
        <div className="bg-red-50/70 rounded-3xl border border-red-200 p-6 space-y-4">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-2.5">
              <AlertTriangle className="h-5 w-5 text-red-600" />
              <div>
                <h3 className="text-sm font-bold text-red-950">
                  Currently Blocked Login Attempts ({activeLocks.length})
                </h3>
                <p className="text-xs text-red-700">
                  These IPs/emails guessed the wrong password too many times and are temporarily locked out.
                </p>
              </div>
            </div>
            <button
              onClick={() => handleUnblockAll()}
              disabled={unblocking}
              className="px-3.5 py-2 rounded-xl bg-white hover:bg-red-100 text-red-700 border border-red-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Unlock className="h-3.5 w-3.5" /> Unblock All
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {activeLocks.map((lock) => {
              const minsLeft = Math.max(1, Math.ceil((lock.lockedUntil - Date.now()) / 60_000));
              return (
                <div
                  key={lock.key}
                  className="bg-white rounded-xl p-3.5 border border-red-200 flex items-center justify-between text-xs"
                >
                  <div>
                    <p className="font-bold text-zinc-900">{lock.email || lock.key}</p>
                    <p className="text-zinc-500">
                      IP: {lock.ip} • {lock.country} • {minsLeft}m left
                    </p>
                  </div>
                  <button
                    onClick={() => handleUnblockAll(lock.key)}
                    className="px-2.5 py-1 rounded-lg bg-zinc-100 hover:bg-zinc-200 text-zinc-700 font-semibold cursor-pointer"
                  >
                    Unblock
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Admin Activity & Security History Log */}
      <div className="bg-white rounded-3xl border border-zinc-200 overflow-hidden shadow-sm">
        <div className="p-6 border-b border-zinc-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h3 className="text-base font-bold text-zinc-900 flex items-center gap-2">
              <Activity className="h-4 w-4 text-emerald-600" /> Admin Activity &amp; Security Log
            </h3>
            <p className="text-xs text-zinc-500 mt-0.5">
              Every admin login, blocked password attempt, and store update is recorded here automatically.
            </p>
          </div>

          <div className="flex items-center gap-1.5 bg-zinc-100 p-1 rounded-xl text-xs">
            {(
              [
                ['all', 'All'],
                ['threats', 'Blocked / Warnings'],
                ['logins', 'Logins'],
                ['actions', 'Admin Edits'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                onClick={() => setFilterType(key)}
                className={`px-3 py-1.5 rounded-lg font-semibold transition-all cursor-pointer ${
                  filterType === key ? 'bg-white text-zinc-900 shadow-sm' : 'text-zinc-500 hover:text-zinc-800'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {filteredLogs.length === 0 ? (
          <div className="p-12 text-center text-xs text-zinc-500">
            No security events matching this filter yet. Your activity and login logs will appear here automatically.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-zinc-50 border-b border-zinc-200 text-zinc-600 font-semibold">
                  <th className="p-3.5">Time</th>
                  <th className="p-3.5">Status</th>
                  <th className="p-3.5">What Happened</th>
                  <th className="p-3.5">Account</th>
                  <th className="p-3.5">IP &amp; Location</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {filteredLogs.map((entry) => {
                  const badgeStyle =
                    entry.severity === 'critical'
                      ? 'bg-red-100 text-red-800 border-red-200'
                      : entry.severity === 'warning'
                      ? 'bg-amber-100 text-amber-800 border-amber-200'
                      : 'bg-emerald-50 text-emerald-700 border-emerald-200';
                  return (
                    <tr key={entry.id} className="hover:bg-zinc-50/80">
                      <td className="p-3.5 whitespace-nowrap text-zinc-500 font-mono text-[11px]">
                        {new Date(entry.timestamp).toLocaleString()}
                      </td>
                      <td className="p-3.5 whitespace-nowrap">
                        <span
                          className={`px-2 py-0.5 rounded-full border text-[10px] font-bold uppercase ${badgeStyle}`}
                        >
                          {entry.type.replace(/_/g, ' ')}
                        </span>
                      </td>
                      <td className="p-3.5 font-medium text-zinc-900">{entry.action}</td>
                      <td className="p-3.5 text-zinc-600">{entry.actorEmail}</td>
                      <td className="p-3.5 text-zinc-500 whitespace-nowrap">
                        <span className="font-mono text-[11px]">{entry.ip}</span> • {entry.country}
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
}
