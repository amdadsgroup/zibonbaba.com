'use client';

import React, { useState, useEffect, useCallback } from 'react';
import {
  Headphones,
  Search,
  RefreshCw,
  Send,
  Phone,
  Mail,
  MessageSquare,
  CheckCircle2,
  Clock,
  AlertCircle,
  ExternalLink
} from 'lucide-react';
import { CUSTOMER_CARE } from '@/lib/constants/customerCare';

interface TicketMessage {
  id: string;
  body: string;
  senderRole?: string;
  createdAt: string;
  sender?: { email?: string; profile?: { fullName?: string } };
}

interface SupportTicketRow {
  id: string;
  subject: string;
  description: string;
  status: 'OPEN' | 'IN_PROGRESS' | 'RESOLVED' | 'CLOSED';
  priority: string;
  category: string;
  createdAt: string;
  creator?: { id: string; email: string; role: string; profile?: { fullName?: string } };
  messages?: TicketMessage[];
}

export function SupportModule({ onRefresh }: { onRefresh?: () => void }) {
  const [tickets, setTickets] = useState<SupportTicketRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<SupportTicketRow | null>(null);
  const [replyText, setReplyText] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const getHeaders = () => {
    const token = typeof window !== 'undefined' ? localStorage.getItem('zibonbaba_token') : null;
    return {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {})
    };
  };

  const loadTickets = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/admin/tickets', { headers: getHeaders() });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setError(data?.error || 'Failed to load support tickets.');
        return;
      }
      const list: SupportTicketRow[] = Array.isArray(data?.tickets) ? data.tickets : [];
      setTickets(list);
      if (selected) {
        const refreshed = list.find((t) => t.id === selected.id) || null;
        setSelected(refreshed);
      }
    } catch {
      setError('Network error while loading support tickets.');
    } finally {
      setLoading(false);
    }
  }, [selected?.id]);

  useEffect(() => {
    loadTickets();
  }, []);

  const handleUpdateTicket = async (ticketId: string, nextStatus: string, reply?: string) => {
    setSubmitting(true);
    try {
      const res = await fetch('/api/admin/tickets', {
        method: 'PATCH',
        headers: getHeaders(),
        body: JSON.stringify({ id: ticketId, status: nextStatus, reply })
      });
      if (res.ok) {
        setReplyText('');
        await loadTickets();
        onRefresh?.();
      } else {
        const err = await res.json().catch(() => ({}));
        setError(err.error || 'Failed to update ticket.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const filtered = tickets.filter((t) => {
    const matchesStatus = statusFilter === 'ALL' || t.status === statusFilter;
    const q = search.trim().toLowerCase();
    const matchesSearch =
      !q ||
      t.subject.toLowerCase().includes(q) ||
      t.description.toLowerCase().includes(q) ||
      (t.creator?.email || '').toLowerCase().includes(q);
    return matchesStatus && matchesSearch;
  });

  const openCount = tickets.filter((t) => t.status === 'OPEN').length;
  const inProgressCount = tickets.filter((t) => t.status === 'IN_PROGRESS').length;
  const resolvedCount = tickets.filter((t) => t.status === 'RESOLVED' || t.status === 'CLOSED').length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-black text-neutral-900 tracking-tight flex items-center gap-2">
            <Headphones className="w-5 h-5 text-amber-600" />
            Customer Support &amp; Communication Desk
          </h2>
          <p className="text-xs text-neutral-500 font-medium">
            Manage customer, seller, reseller, and delivery support tickets backed by PostgreSQL.
          </p>
        </div>

        <button
          onClick={loadTickets}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl glass-secondary border border-neutral-200 text-xs font-bold text-neutral-700 hover:bg-neutral-50 self-start sm:self-auto"
        >
          <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
          Refresh Queue
        </button>
      </div>

      {/* Official Customer Care Banner + Live Counters */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="glass-primary p-4 rounded-2xl border border-neutral-200/90">
          <span className="text-[11px] font-bold text-neutral-400 uppercase tracking-wider">Open Tickets</span>
          <p className="text-2xl font-black text-rose-600 mt-1">{openCount}</p>
          <span className="text-[11px] text-neutral-500">Awaiting first response</span>
        </div>

        <div className="glass-primary p-4 rounded-2xl border border-neutral-200/90">
          <span className="text-[11px] font-bold text-neutral-400 uppercase tracking-wider">In Progress</span>
          <p className="text-2xl font-black text-amber-600 mt-1">{inProgressCount}</p>
          <span className="text-[11px] text-neutral-500">Active support investigations</span>
        </div>

        <div className="glass-primary p-4 rounded-2xl border border-neutral-200/90">
          <span className="text-[11px] font-bold text-neutral-400 uppercase tracking-wider">Resolved / Closed</span>
          <p className="text-2xl font-black text-emerald-600 mt-1">{resolvedCount}</p>
          <span className="text-[11px] text-neutral-500">Completed cases</span>
        </div>

        <div className="glass-primary p-4 rounded-2xl border border-amber-200/80 bg-amber-50/40">
          <span className="text-[11px] font-bold text-amber-700 uppercase tracking-wider">Official Customer Care</span>
          <div className="mt-1.5 space-y-1 text-xs font-bold text-neutral-900">
            <a href={CUSTOMER_CARE.phoneTel} className="flex items-center gap-1.5 hover:text-amber-700">
              <Phone size={13} className="text-amber-600" /> {CUSTOMER_CARE.phoneDisplay}
            </a>
            <div className="flex items-center gap-2 text-[11px] font-semibold">
              <a
                href={CUSTOMER_CARE.whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-emerald-700 hover:underline inline-flex items-center gap-1"
              >
                WhatsApp <ExternalLink size={10} />
              </a>
              <span className="text-neutral-300">•</span>
              <span className="text-neutral-600 inline-flex items-center gap-1">
                <Mail size={11} /> {CUSTOMER_CARE.email}
              </span>
            </div>
          </div>
        </div>
      </div>

      {error && (
        <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold flex items-center justify-between gap-3">
          <span className="flex items-center gap-2">
            <AlertCircle size={15} /> {error}
          </span>
          <button onClick={loadTickets} className="underline font-bold">
            Retry
          </button>
        </div>
      )}

      {/* Search & Status Filters */}
      <div className="glass-primary p-4 rounded-2xl border border-neutral-200/90 flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
        <div className="relative flex-1">
          <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-neutral-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search tickets by subject, message, or user email..."
            className="w-full pl-9 pr-4 py-2 bg-neutral-50 border border-neutral-200 rounded-xl text-xs outline-none focus:border-amber-400"
          />
        </div>

        <div className="flex items-center gap-1 p-1 bg-neutral-100 rounded-xl text-xs font-bold overflow-x-auto">
          {['ALL', 'OPEN', 'IN_PROGRESS', 'RESOLVED', 'CLOSED'].map((st) => (
            <button
              key={st}
              onClick={() => setStatusFilter(st)}
              className={`px-2.5 py-1.5 rounded-lg whitespace-nowrap transition-all ${
                statusFilter === st ? 'bg-white text-neutral-900 shadow-2xs' : 'text-neutral-600 hover:text-neutral-900'
              }`}
            >
              {st === 'ALL' ? 'All Tickets' : st.replace('_', ' ')}
            </button>
          ))}
        </div>
      </div>

      {/* Master-Detail Split Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Ticket List */}
        <div className="lg:col-span-5 glass-primary rounded-2xl border border-neutral-200/90 overflow-hidden">
          <div className="px-4 py-3 border-b border-neutral-100 text-xs font-bold text-neutral-700 flex items-center justify-between">
            <span>Ticket Queue ({filtered.length})</span>
          </div>

          {loading ? (
            <div className="py-12 text-center text-xs text-neutral-400">Loading support queue...</div>
          ) : filtered.length === 0 ? (
            <div className="py-14 px-6 text-center space-y-2">
              <MessageSquare className="w-8 h-8 text-neutral-300 mx-auto" />
              <p className="text-xs font-bold text-neutral-700">No support tickets found</p>
              <p className="text-[11px] text-neutral-400">
                Customer, seller, reseller, and rider inquiries submitted to Zibonbaba will appear here.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-neutral-100 max-h-[540px] overflow-y-auto">
              {filtered.map((t) => (
                <button
                  key={t.id}
                  onClick={() => setSelected(t)}
                  className={`w-full text-left p-4 transition-colors hover:bg-neutral-50 ${
                    selected?.id === t.id ? 'bg-amber-50/60 border-l-4 border-l-amber-500' : ''
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className="text-xs font-bold text-neutral-900 truncate">{t.subject}</span>
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-full shrink-0 ${
                        t.status === 'OPEN'
                          ? 'bg-rose-100 text-rose-700'
                          : t.status === 'IN_PROGRESS'
                          ? 'bg-amber-100 text-amber-800'
                          : 'bg-emerald-100 text-emerald-700'
                      }`}
                    >
                      {t.status}
                    </span>
                  </div>
                  <p className="text-[11px] text-neutral-500 line-clamp-2">{t.description}</p>
                  <div className="flex items-center justify-between mt-2 text-[10px] text-neutral-400">
                    <span>{t.creator?.email || 'User'} ({t.creator?.role || 'USER'})</span>
                    <span className="flex items-center gap-1">
                      <Clock size={10} /> {new Date(t.createdAt).toLocaleDateString()}
                    </span>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Ticket Thread & Resolution Panel */}
        <div className="lg:col-span-7 glass-primary rounded-2xl border border-neutral-200/90 p-5 flex flex-col justify-between min-h-[420px]">
          {!selected ? (
            <div className="my-auto text-center space-y-2 py-12">
              <CheckCircle2 className="w-9 h-9 text-neutral-300 mx-auto" />
              <p className="text-sm font-bold text-neutral-700">Select a ticket to inspect &amp; respond</p>
              <p className="text-xs text-neutral-400">
                View conversation history, update resolution status, and send replies directly to the requester.
              </p>
            </div>
          ) : (
            <div className="space-y-4 flex-1 flex flex-col">
              <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-neutral-100">
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-amber-700">
                    {selected.category} • Priority: {selected.priority}
                  </span>
                  <h3 className="text-base font-black text-neutral-900 mt-0.5">{selected.subject}</h3>
                  <p className="text-xs text-neutral-500 mt-0.5">
                    Submitted by {selected.creator?.profile?.fullName || selected.creator?.email || 'User'} ({selected.creator?.role || 'USER'})
                  </p>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {(['IN_PROGRESS', 'RESOLVED', 'CLOSED'] as const).map((st) => (
                    <button
                      key={st}
                      disabled={submitting || selected.status === st}
                      onClick={() => handleUpdateTicket(selected.id, st)}
                      className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold border transition-colors disabled:opacity-50 ${
                        selected.status === st
                          ? 'bg-amber-100 border-amber-300 text-amber-900'
                          : 'bg-white border-neutral-200 text-neutral-700 hover:bg-neutral-50'
                      }`}
                    >
                      Mark {st.replace('_', ' ')}
                    </button>
                  ))}
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-neutral-50 border border-neutral-200/80 text-xs text-neutral-700 leading-relaxed">
                {selected.description}
              </div>

              {/* Conversation Thread */}
              <div className="flex-1 space-y-2.5 max-h-60 overflow-y-auto pr-1">
                {(selected.messages || []).length === 0 ? (
                  <p className="text-xs text-neutral-400 italic">No staff replies posted yet.</p>
                ) : (
                  (selected.messages || []).map((m) => (
                    <div
                      key={m.id}
                      className="p-3 rounded-xl bg-white border border-neutral-200 text-xs space-y-1"
                    >
                      <div className="flex items-center justify-between text-[10px] text-neutral-400">
                        <span className="font-bold text-neutral-700">
                          {m.sender?.profile?.fullName || m.sender?.email || 'Support Agent'}
                        </span>
                        <span>{new Date(m.createdAt).toLocaleString()}</span>
                      </div>
                      <p className="text-neutral-700">{m.body}</p>
                    </div>
                  ))
                )}
              </div>

              {/* Reply Form */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!replyText.trim()) return;
                  handleUpdateTicket(
                    selected.id,
                    selected.status === 'OPEN' ? 'IN_PROGRESS' : selected.status,
                    replyText.trim()
                  );
                }}
                className="flex gap-2 pt-3 border-t border-neutral-100"
              >
                <input
                  type="text"
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  placeholder="Write an official support reply..."
                  className="flex-1 px-3.5 py-2 rounded-xl bg-neutral-50 border border-neutral-200 text-xs outline-none focus:border-amber-400"
                />
                <button
                  type="submit"
                  disabled={submitting || !replyText.trim()}
                  className="px-4 py-2 rounded-xl bg-[#FFC107] hover:bg-[#FFB800] disabled:opacity-50 text-neutral-900 text-xs font-bold inline-flex items-center gap-1.5"
                >
                  <Send size={13} /> Send
                </button>
              </form>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
