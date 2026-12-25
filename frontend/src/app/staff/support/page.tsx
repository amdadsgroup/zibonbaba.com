'use client';

import React, { useState, useEffect, useCallback } from 'react';
import {
  Ticket,
  Activity,
  CheckCircle2,
  AlertTriangle,
  Send,
  Zap,
  RefreshCw,
  AlertCircle
} from 'lucide-react';

interface SupportTicketRow {
  id: string;
  subject: string;
  description: string;
  category: string;
  priority: string;
  status: string;
  customerName: string;
  customerEmail: string;
  messagesCount: number;
  createdAt: string;
}

export default function SupportDashboard() {
  const [tickets, setTickets] = useState<SupportTicketRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState('ALL');
  const [selectedTicketId, setSelectedTicketId] = useState('');
  const [replyText, setReplyText] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const getHeaders = () => {
    const token = typeof window !== 'undefined' ? localStorage.getItem('zibonbaba_token') : null;
    return {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {})
    };
  };

  const fetchTickets = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/admin/tickets', { headers: getHeaders() });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to load support tickets');
      setTickets(data.tickets || []);
    } catch (err: any) {
      setError(err.message || 'Network error loading support tickets.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchTickets();
  }, [fetchTickets]);

  const handleUpdateTicket = async (ticketId: string, status?: string, replyMessage?: string) => {
    setSubmitting(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch('/api/admin/tickets', {
        method: 'PATCH',
        headers: getHeaders(),
        body: JSON.stringify({ ticketId, status, replyMessage })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to update ticket');
      setNotice('Support ticket updated.');
      if (replyMessage) setReplyText('');
      await fetchTickets();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const filteredTickets =
    filter === 'ALL' ? tickets : tickets.filter((t) => t.status.toUpperCase() === filter);

  const openCount = tickets.filter((t) => t.status === 'OPEN').length;
  const inProgressCount = tickets.filter((t) => t.status === 'IN_PROGRESS').length;
  const resolvedCount = tickets.filter((t) => t.status === 'RESOLVED' || t.status === 'CLOSED').length;
  const urgentTickets = tickets.filter((t) => t.priority === 'URGENT' && t.status !== 'RESOLVED' && t.status !== 'CLOSED');

  return (
    <div className="min-h-screen zb-dashboard-bg p-6 font-sans text-[#1F2937]">
      <div className="max-w-7xl mx-auto space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-black text-gray-900">Support Center</h1>
            <p className="text-xs sm:text-sm text-gray-500 mt-1">
              Live customer support tickets and staff responses synced with PostgreSQL.
            </p>
          </div>
          <button
            onClick={fetchTickets}
            className="inline-flex items-center gap-2 bg-white border border-gray-200 text-gray-700 px-3.5 py-2 rounded-xl text-xs font-bold hover:bg-gray-50 self-start sm:self-auto"
          >
            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} /> Refresh Tickets
          </button>
        </div>

        {notice && (
          <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold">
            {notice}
          </div>
        )}
        {error && (
          <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center justify-between">
            <span className="flex items-center gap-2">
              <AlertCircle size={15} /> {error}
            </span>
            <button onClick={fetchTickets} className="px-3 py-1 rounded-lg bg-rose-600 text-white font-bold">
              Retry
            </button>
          </div>
        )}

        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="glass-primary rounded-2xl border border-gray-200 p-5 flex items-center gap-3">
            <div className="p-3 rounded-xl bg-rose-50 text-rose-600"><Ticket size={18} /></div>
            <div>
              <p className="text-2xl font-black text-gray-900">{openCount}</p>
              <p className="text-xs text-gray-500">Open Tickets</p>
            </div>
          </div>
          <div className="glass-primary rounded-2xl border border-gray-200 p-5 flex items-center gap-3">
            <div className="p-3 rounded-xl bg-blue-50 text-blue-600"><Activity size={18} /></div>
            <div>
              <p className="text-2xl font-black text-gray-900">{inProgressCount}</p>
              <p className="text-xs text-gray-500">In Progress</p>
            </div>
          </div>
          <div className="glass-primary rounded-2xl border border-gray-200 p-5 flex items-center gap-3">
            <div className="p-3 rounded-xl bg-emerald-50 text-emerald-600"><CheckCircle2 size={18} /></div>
            <div>
              <p className="text-2xl font-black text-gray-900">{resolvedCount}</p>
              <p className="text-xs text-gray-500">Resolved / Closed</p>
            </div>
          </div>
          <div className="glass-primary rounded-2xl border border-gray-200 p-5 flex items-center gap-3">
            <div className="p-3 rounded-xl bg-amber-50 text-amber-600"><AlertTriangle size={18} /></div>
            <div>
              <p className="text-2xl font-black text-gray-900">{urgentTickets.length}</p>
              <p className="text-xs text-gray-500">Urgent Open</p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 glass-primary rounded-2xl border border-gray-200 p-5">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <h2 className="text-sm font-black text-gray-900 uppercase tracking-wider">Support Queue</h2>
              <div className="flex gap-1 bg-gray-100 rounded-lg p-1 text-xs font-bold">
                {['ALL', 'OPEN', 'IN_PROGRESS', 'RESOLVED'].map((f) => (
                  <button
                    key={f}
                    onClick={() => setFilter(f)}
                    className={`px-2.5 py-1 rounded-md ${
                      filter === f ? 'bg-white shadow text-gray-900' : 'text-gray-500'
                    }`}
                  >
                    {f.replace('_', ' ')}
                  </button>
                ))}
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-gray-200 text-gray-500 uppercase">
                    <th className="text-left py-2.5 px-2">Customer</th>
                    <th className="text-left py-2.5 px-2">Subject</th>
                    <th className="text-left py-2.5 px-2">Priority</th>
                    <th className="text-left py-2.5 px-2">Status</th>
                    <th className="text-right py-2.5 px-2">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {loading ? (
                    <tr>
                      <td colSpan={5} className="py-10 text-center text-gray-400">
                        Loading support tickets...
                      </td>
                    </tr>
                  ) : filteredTickets.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-10 text-center text-gray-400">
                        No support tickets found.
                      </td>
                    </tr>
                  ) : (
                    filteredTickets.map((t) => (
                      <tr key={t.id} className="hover:bg-white/60">
                        <td className="py-2.5 px-2">
                          <p className="font-bold text-gray-900">{t.customerName}</p>
                          <p className="text-[10px] text-gray-400">{t.customerEmail}</p>
                        </td>
                        <td className="py-2.5 px-2 text-gray-700 max-w-[200px] truncate">{t.subject}</td>
                        <td className="py-2.5 px-2 font-bold">{t.priority}</td>
                        <td className="py-2.5 px-2">{t.status}</td>
                        <td className="py-2.5 px-2 text-right">
                          {t.status !== 'RESOLVED' && (
                            <button
                              disabled={submitting}
                              onClick={() => handleUpdateTicket(t.id, 'RESOLVED')}
                              className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white font-bold text-[11px]"
                            >
                              Resolve
                            </button>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <div className="glass-primary rounded-2xl border border-gray-200 p-5">
            <h2 className="text-sm font-black text-gray-900 uppercase tracking-wider mb-4 flex items-center gap-2">
              <Zap size={16} className="text-[#FFC107]" /> Staff Reply
            </h2>
            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-bold text-gray-700 mb-1">Select Ticket</label>
                <select
                  value={selectedTicketId}
                  onChange={(e) => setSelectedTicketId(e.target.value)}
                  className="w-full border border-gray-200 rounded-xl px-3 py-2 bg-white"
                >
                  <option value="">-- Choose a ticket --</option>
                  {tickets.map((t) => (
                    <option key={t.id} value={t.id}>
                      #{t.id.slice(0, 6).toUpperCase()} — {t.subject}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-bold text-gray-700 mb-1">Reply Message</label>
                <textarea
                  rows={5}
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  placeholder="Write your official support response..."
                  className="w-full border border-gray-200 rounded-xl px-3 py-2 bg-white resize-none"
                />
              </div>
              <button
                disabled={!selectedTicketId || !replyText.trim() || submitting}
                onClick={() => handleUpdateTicket(selectedTicketId, 'IN_PROGRESS', replyText)}
                className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl font-bold bg-[#FFC107] hover:bg-[#FFB800] text-gray-900 disabled:opacity-40"
              >
                <Send size={14} /> Send Official Reply
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
