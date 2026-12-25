'use client';

import React, { useState, useEffect, useCallback } from 'react';
import {
  ShieldAlert,
  Laptop,
  Globe,
  AlertTriangle,
  CheckCircle2,
  LogOut,
  Activity,
  Trash2,
  Plus,
  RefreshCw,
  AlertCircle
} from 'lucide-react';
import { SecuritySessionItem } from '../types';

interface FailedLoginRow {
  id: string;
  ip: string;
  target: string;
  role: string;
  status: string;
  userAgent: string;
  createdAt: string;
}

interface SecurityModuleProps {
  sessions?: SecuritySessionItem[];
  onRevokeSession?: (sessionId: string) => Promise<void>;
  onRevokeAllOther?: () => Promise<void>;
}

export function SecurityModule({}: SecurityModuleProps) {
  const [sessions, setSessions] = useState<SecuritySessionItem[]>([]);
  const [failedLogins, setFailedLogins] = useState<FailedLoginRow[]>([]);
  const [blacklistedIps, setBlacklistedIps] = useState<string[]>([]);
  const [failedCount24h, setFailedCount24h] = useState(0);
  const [enforce2FaAdmins, setEnforce2FaAdmins] = useState(true);

  const [newIp, setNewIp] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const getHeaders = () => {
    const token = typeof window !== 'undefined' ? localStorage.getItem('zibonbaba_token') : null;
    return {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {})
    };
  };

  const fetchSecurity = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/admin/security', { headers: getHeaders() });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to load security center data');
      setSessions(data.sessions || []);
      setFailedLogins(data.failedLogins || []);
      setBlacklistedIps(data.firewall?.blacklistedIps || []);
      setFailedCount24h(data.metrics?.failedLogins24h || 0);
      setEnforce2FaAdmins(Boolean(data.metrics?.enforce2FaAdmins));
    } catch (err: any) {
      setError(err.message || 'Network error loading security telemetry.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchSecurity();
  }, [fetchSecurity]);

  const handleRevokeSession = async (sessionId: string) => {
    if (!confirm('Revoke this active session immediately?')) return;
    setError(null);
    setNotice(null);
    try {
      const res = await fetch(`/api/admin/security?sessionId=${encodeURIComponent(sessionId)}`, {
        method: 'DELETE',
        headers: getHeaders()
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to revoke session');
      setNotice(data.message || 'Session revoked.');
      await fetchSecurity();
    } catch (err: any) {
      setError(err.message);
    }
  };

  const handleRevokeAllOthers = async () => {
    if (!confirm('Terminate all active sessions except your own?')) return;
    setError(null);
    setNotice(null);
    try {
      const res = await fetch('/api/admin/security?revokeAllOthers=true', {
        method: 'DELETE',
        headers: getHeaders()
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to revoke sessions');
      setNotice(data.message || 'Other sessions terminated.');
      await fetchSecurity();
    } catch (err: any) {
      setError(err.message);
    }
  };

  const handleAddIp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newIp.trim()) return;
    setError(null);
    setNotice(null);
    try {
      const res = await fetch('/api/admin/security', {
        method: 'POST',
        headers: getHeaders(),
        body: JSON.stringify({ action: 'ADD_IP', ip: newIp.trim() })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to blacklist IP');
      setBlacklistedIps(data.firewall?.blacklistedIps || []);
      setNewIp('');
      setNotice(`IP ${newIp.trim()} added to firewall blacklist.`);
    } catch (err: any) {
      setError(err.message);
    }
  };

  const handleRemoveIp = async (ip: string) => {
    setError(null);
    setNotice(null);
    try {
      const res = await fetch('/api/admin/security', {
        method: 'POST',
        headers: getHeaders(),
        body: JSON.stringify({ action: 'REMOVE_IP', ip })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to remove IP');
      setBlacklistedIps(data.firewall?.blacklistedIps || []);
      setNotice(`IP ${ip} removed from blacklist.`);
    } catch (err: any) {
      setError(err.message);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-slate-200">
        <div>
          <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2">
            <ShieldAlert className="w-6 h-6 text-[#FFC107]" /> Security Center, Sessions &amp; Firewall
          </h2>
          <p className="text-sm text-slate-500 mt-0.5">
            Live database session management, failed login audit, and persistent IP blacklist.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={fetchSecurity}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 glass-secondary border border-slate-200 text-slate-700 font-semibold text-xs rounded-xl"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
          </button>
          <button
            onClick={handleRevokeAllOthers}
            className="inline-flex items-center gap-2 px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white font-semibold text-xs rounded-xl shadow-sm"
          >
            <LogOut className="w-4 h-4" /> Revoke Other Sessions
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

      {/* Real Security Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 rounded-2xl border border-slate-200 glass-primary">
          <p className="text-xs font-semibold text-slate-500 uppercase">Active DB Sessions</p>
          <p className="text-2xl font-black text-slate-900 mt-1">{sessions.length}</p>
        </div>
        <div className="p-4 rounded-2xl border border-slate-200 glass-primary">
          <p className="text-xs font-semibold text-slate-500 uppercase">Failed Logins (24h)</p>
          <p className="text-2xl font-black text-amber-600 mt-1">{failedCount24h}</p>
        </div>
        <div className="p-4 rounded-2xl border border-slate-200 glass-primary">
          <p className="text-xs font-semibold text-slate-500 uppercase">Blacklisted IPs</p>
          <p className="text-2xl font-black text-rose-600 mt-1">{blacklistedIps.length}</p>
        </div>
        <div className="p-4 rounded-2xl border border-slate-200 glass-primary">
          <p className="text-xs font-semibold text-slate-500 uppercase">Admin 2FA Policy</p>
          <p className="text-xl font-black text-emerald-700 mt-1">
            {enforce2FaAdmins ? 'ENFORCED' : 'OPTIONAL'}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Active Sessions */}
        <div className="lg:col-span-2 glass-primary rounded-2xl border border-slate-200 overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
            <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
              <Activity className="w-4 h-4 text-emerald-600" /> Active Authenticated Sessions
            </h3>
            <span className="text-xs text-slate-400">{sessions.length} live</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50/80 border-b border-slate-200 text-slate-500 font-semibold uppercase">
                <tr>
                  <th className="py-3 px-4">Account</th>
                  <th className="py-3 px-4">Device</th>
                  <th className="py-3 px-4">IP Address</th>
                  <th className="py-3 px-4">Signed In</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading ? (
                  <tr>
                    <td colSpan={5} className="py-10 text-center text-slate-400">
                      Loading sessions...
                    </td>
                  </tr>
                ) : sessions.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-10 text-center text-slate-400">
                      No active database sessions recorded.
                    </td>
                  </tr>
                ) : (
                  sessions.map((s) => (
                    <tr key={s.id} className="hover:bg-slate-50">
                      <td className="py-3 px-4">
                        <p className="font-semibold text-slate-900">{s.userEmail}</p>
                        <span className="text-[10px] font-bold text-amber-700">{s.role}</span>
                      </td>
                      <td className="py-3 px-4 text-slate-600 max-w-[180px] truncate" title={s.device}>
                        <Laptop className="w-3.5 h-3.5 inline mr-1 text-slate-400" />
                        {s.device}
                      </td>
                      <td className="py-3 px-4 font-mono text-slate-600">{s.ipAddress}</td>
                      <td className="py-3 px-4 text-slate-500 font-mono">
                        {new Date(s.loginTime).toLocaleString()}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button
                          onClick={() => handleRevokeSession(s.id)}
                          className="px-2.5 py-1 text-xs font-semibold text-rose-600 hover:bg-rose-50 border border-rose-200 rounded-lg"
                        >
                          Revoke
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Persistent IP Blacklist */}
        <div className="glass-primary rounded-2xl border border-slate-200 p-5 flex flex-col">
          <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2 mb-1">
            <Globe className="w-4 h-4 text-amber-600" /> IP Blacklist Firewall
          </h3>
          <p className="text-xs text-slate-500 mb-4">Stored persistently in PlatformSetting.</p>

          <form onSubmit={handleAddIp} className="flex gap-2 mb-4">
            <input
              type="text"
              value={newIp}
              onChange={(e) => setNewIp(e.target.value)}
              placeholder="e.g. 198.51.100.14"
              className="flex-1 px-3 py-2 text-xs bg-white border border-slate-200 rounded-xl font-mono"
            />
            <button
              type="submit"
              className="px-3.5 py-2 bg-[#FFC107] hover:bg-[#FFB800] text-slate-900 font-bold text-xs rounded-xl inline-flex items-center gap-1"
            >
              <Plus className="w-3.5 h-3.5" /> Block
            </button>
          </form>

          {blacklistedIps.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-400 border border-dashed border-slate-200 rounded-xl">
              No IPs currently blacklisted.
            </div>
          ) : (
            <div className="space-y-2 max-h-60 overflow-y-auto">
              {blacklistedIps.map((ip) => (
                <div
                  key={ip}
                  className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between text-xs"
                >
                  <span className="font-mono font-bold text-slate-800">{ip}</span>
                  <button
                    onClick={() => handleRemoveIp(ip)}
                    className="text-slate-400 hover:text-rose-600 p-1"
                    title="Unblock IP"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Failed Login History */}
      <div className="glass-primary rounded-2xl border border-slate-200 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 bg-rose-50/50 flex items-center justify-between">
          <h3 className="font-bold text-rose-900 text-sm flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-rose-600" /> Failed &amp; Locked Login Attempts
          </h3>
          <span className="text-xs text-rose-700 font-medium">{failedLogins.length} recent record(s)</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50/80 border-b border-slate-200 text-slate-500 font-semibold uppercase">
              <tr>
                <th className="py-3 px-4">Timestamp</th>
                <th className="py-3 px-4">IP Address</th>
                <th className="py-3 px-4">Target Account</th>
                <th className="py-3 px-4">Outcome</th>
                <th className="py-3 px-4">User Agent</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {failedLogins.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-slate-400">
                    No failed login attempts recorded.
                  </td>
                </tr>
              ) : (
                failedLogins.map((fl) => (
                  <tr key={fl.id} className="hover:bg-slate-50">
                    <td className="py-3 px-4 font-mono text-slate-500">
                      {new Date(fl.createdAt).toLocaleString()}
                    </td>
                    <td className="py-3 px-4 font-mono font-bold text-rose-700">{fl.ip}</td>
                    <td className="py-3 px-4 font-semibold text-slate-800">{fl.target}</td>
                    <td className="py-3 px-4">
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-50 text-rose-700 border border-rose-200">
                        {fl.status}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-slate-500 max-w-xs truncate">{fl.userAgent}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
