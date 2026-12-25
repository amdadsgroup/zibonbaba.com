'use client';

import React, { useState, useEffect, useCallback } from 'react';
import {
  Bell,
  Send,
  Radio,
  MessageSquare,
  CheckCircle2,
  Clock,
  AlertCircle,
  RefreshCw,
  X
} from 'lucide-react';

interface NotificationRecord {
  id: string;
  title: string;
  body: string;
  type: string;
  priority: string;
  channels: string;
  createdAt: string;
  user?: { email: string; role: string } | null;
}

export function NotificationModule() {
  const [notifications, setNotifications] = useState<NotificationRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [isComposeOpen, setIsComposeOpen] = useState(false);

  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [target, setTarget] = useState<'ALL' | 'CUSTOMERS' | 'SELLERS'>('ALL');
  const [channel, setChannel] = useState<'In-App' | 'Email' | 'SMS'>('In-App');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const getHeaders = () => {
    const token = typeof window !== 'undefined' ? localStorage.getItem('zibonbaba_token') : null;
    return {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {})
    };
  };

  const fetchNotifications = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/admin/notifications', { headers: getHeaders() });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to load notifications');
      setNotifications(data.notifications || []);
    } catch (err: any) {
      setError(err.message || 'Network error loading notifications.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchNotifications();
  }, [fetchNotifications]);

  const handleBroadcast = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !message.trim()) return;
    setIsSubmitting(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch('/api/admin/notifications', {
        method: 'POST',
        headers: getHeaders(),
        body: JSON.stringify({
          title: title.trim(),
          body: message.trim(),
          target,
          channels: channel
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to dispatch broadcast');
      setNotice(data.message || `Dispatched to ${data.dispatchedCount || 0} user(s).`);
      setIsComposeOpen(false);
      setTitle('');
      setMessage('');
      await fetchNotifications();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-slate-200">
        <div>
          <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2">
            <Bell className="w-6 h-6 text-[#FFC107]" /> Announcements &amp; Notifications Center
          </h2>
          <p className="text-sm text-slate-500 mt-0.5">
            Broadcast real database notifications to active platform users.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={fetchNotifications}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 glass-secondary border border-slate-200 text-slate-700 font-semibold text-xs rounded-xl"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
          </button>
          <button
            onClick={() => setIsComposeOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2 bg-[#FFC107] hover:bg-[#FFB800] text-slate-900 font-bold text-xs rounded-xl shadow-sm"
          >
            <Send className="w-4 h-4" /> Send Announcement
          </button>
        </div>
      </div>

      {notice && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{notice}</span>
        </div>
      )}
      {error && (
        <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold flex items-center gap-2">
          <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="p-4 rounded-xl border border-slate-200 glass-primary flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-amber-50 text-[#FFC107] flex items-center justify-center">
            <Radio className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs text-slate-500 font-medium">Stored Notifications (Latest 50)</p>
            <p className="text-xl font-bold text-slate-900">{notifications.length}</p>
          </div>
        </div>
        <div className="p-4 rounded-xl border border-slate-200 glass-primary flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
            <MessageSquare className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs text-slate-500 font-medium">Delivery Mode</p>
            <p className="text-sm font-bold text-slate-900">Real-time Database Dispatch</p>
          </div>
        </div>
      </div>

      <div className="glass-primary rounded-xl border border-slate-200 overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
          <h3 className="font-bold text-slate-900 text-sm">Notification Log</h3>
          <span className="text-xs text-slate-400">{notifications.length} record(s)</span>
        </div>

        {loading ? (
          <div className="p-10 text-center text-xs text-slate-400">Loading notifications...</div>
        ) : notifications.length === 0 ? (
          <div className="p-10 text-center text-xs text-slate-400">
            No notifications dispatched yet. Click &ldquo;Send Announcement&rdquo; to notify users.
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {notifications.map((n) => (
              <div key={n.id} className="p-4 hover:bg-slate-50 transition-colors">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-amber-100 text-amber-900">
                      {n.user?.role || 'USER'}
                    </span>
                    <span className="text-xs text-slate-500">{n.user?.email || 'Recipient'}</span>
                    <span className="text-[11px] text-slate-400">· {n.channels}</span>
                  </div>
                  <span className="text-xs text-slate-400 flex items-center gap-1 font-mono">
                    <Clock className="w-3 h-3" />
                    {new Date(n.createdAt).toLocaleString()}
                  </span>
                </div>
                <h4 className="font-bold text-slate-900 text-sm">{n.title}</h4>
                <p className="text-xs text-slate-600 mt-0.5">{n.body}</p>
              </div>
            ))}
          </div>
        )}
      </div>

      {isComposeOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm">
          <div className="glass-primary rounded-2xl max-w-lg w-full shadow-2xl border border-slate-200 overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
              <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                <Send className="w-4 h-4 text-[#FFC107]" /> Broadcast Announcement
              </h3>
              <button onClick={() => setIsComposeOpen(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleBroadcast} className="p-6 space-y-4 text-xs">
              <div>
                <label className="block font-bold text-slate-700 uppercase mb-1">Target Audience</label>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { key: 'ALL', label: 'All Users' },
                    { key: 'CUSTOMERS', label: 'Customers' },
                    { key: 'SELLERS', label: 'Sellers' }
                  ].map((aud) => (
                    <button
                      key={aud.key}
                      type="button"
                      onClick={() => setTarget(aud.key as any)}
                      className={`py-2 font-bold rounded-lg border ${
                        target === aud.key
                          ? 'border-[#FFC107] bg-[#FFC107]/15 text-slate-900'
                          : 'border-slate-200 text-slate-600'
                      }`}
                    >
                      {aud.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 uppercase mb-1">Channel</label>
                <div className="grid grid-cols-3 gap-2">
                  {(['In-App', 'Email', 'SMS'] as const).map((ch) => (
                    <button
                      key={ch}
                      type="button"
                      onClick={() => setChannel(ch)}
                      className={`py-2 font-bold rounded-lg border ${
                        channel === ch
                          ? 'border-[#FFC107] bg-[#FFC107]/15 text-slate-900'
                          : 'border-slate-200 text-slate-600'
                      }`}
                    >
                      {ch}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 uppercase mb-1">Subject *</label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full px-3.5 py-2 bg-white border border-slate-200 rounded-xl"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 uppercase mb-1">Message *</label>
                <textarea
                  required
                  rows={4}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  className="w-full px-3.5 py-2 bg-white border border-slate-200 rounded-xl resize-none"
                />
              </div>

              <div className="pt-2 flex justify-end gap-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsComposeOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 font-bold text-slate-600"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-5 py-2 rounded-xl bg-[#FFC107] hover:bg-[#FFB800] text-slate-900 font-bold disabled:opacity-50"
                >
                  {isSubmitting ? 'Sending...' : 'Send Broadcast'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
