'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, RefreshCw, ShieldCheck, AlertTriangle } from 'lucide-react';

export default function AdminIdentityReviewPage() {
  const [documents, setDocuments] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const loadDocs = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/admin/identity');
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to load identity review queue');
      setDocuments(data.documents || []);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDocs();
  }, []);

  const handleDecision = async (id: string, decision: 'MANUAL_VERIFIED' | 'REJECTED') => {
    setMessage(null);
    setError(null);
    try {
      const res = await fetch('/api/admin/identity', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id,
          decision,
          reviewNote: `Marked ${decision} via Admin Identity Console`
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to update status');
      setMessage(`Document ${id.slice(0, 8)} updated to ${decision}`);
      await loadDocs();
    } catch (err: any) {
      setError(err.message);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8F9FA] text-[#1F2937] p-6">
      <div className="max-w-7xl mx-auto space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Link
              href="/admin"
              className="p-2 rounded-lg bg-white border border-gray-200 hover:bg-gray-50"
            >
              <ArrowLeft className="w-5 h-5" />
            </Link>
            <div>
              <h1 className="text-2xl font-bold flex items-center gap-2">
                <ShieldCheck className="w-6 h-6 text-[#FFB800]" />
                Identity & NID OCR Review Queue
              </h1>
              <p className="text-sm text-gray-500">
                All document views and decisions are logged in IdentityAccessLog. Raw ID numbers are encrypted and masked.
              </p>
            </div>
          </div>
          <button
            onClick={loadDocs}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-white border border-gray-200 text-sm font-medium hover:bg-gray-50"
          >
            <RefreshCw className="w-4 h-4" /> Refresh
          </button>
        </div>

        <div className="flex items-start gap-3 p-4 rounded-xl bg-[#F59E0B]/10 border border-[#F59E0B]/30 text-sm">
          <AlertTriangle className="w-5 h-5 text-[#F59E0B] shrink-0 mt-0.5" />
          <p>
            <strong>Important:</strong> OCR extraction only assists manual data entry and is{' '}
            <strong>not</strong> official government NID verification. Never display an unverified record as government-verified.
          </p>
        </div>

        {error && (
          <div className="p-3 rounded-lg bg-[#EF4444]/10 border border-[#EF4444]/30 text-[#EF4444] text-sm">
            {error}
          </div>
        )}
        {message && (
          <div className="p-3 rounded-lg bg-[#22C55E]/10 border border-[#22C55E]/30 text-sm">
            {message}
          </div>
        )}

        <div className="bg-white rounded-xl border border-gray-200 p-5 shadow-sm">
          {loading ? (
            <p className="text-sm text-gray-500 py-6">Loading identity documents...</p>
          ) : documents.length === 0 ? (
            <p className="text-sm text-gray-500 py-6">No identity documents awaiting review.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-gray-200 text-left text-gray-500">
                    <th className="py-2 pr-4">User</th>
                    <th className="py-2 pr-4">Type</th>
                    <th className="py-2 pr-4">Masked ID</th>
                    <th className="py-2 pr-4">Consent</th>
                    <th className="py-2 pr-4">Status</th>
                    <th className="py-2">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {documents.map((doc) => (
                    <tr key={doc.id} className="border-b border-gray-100">
                      <td className="py-3 pr-4 font-medium">
                        {doc.user?.profile?.fullName || doc.user?.email}
                      </td>
                      <td className="py-3 pr-4">{doc.documentType}</td>
                      <td className="py-3 pr-4 font-mono text-xs">{doc.maskedNumber || '****'}</td>
                      <td className="py-3 pr-4">
                        {doc.consentGiven ? (
                          <span className="text-[#22C55E] font-medium">Yes</span>
                        ) : (
                          <span className="text-[#EF4444]">No</span>
                        )}
                      </td>
                      <td className="py-3 pr-4">
                        <span className="px-2 py-0.5 rounded-full text-xs bg-gray-100 font-medium">
                          {doc.verificationStatus}
                        </span>
                      </td>
                      <td className="py-3 flex gap-2">
                        <button
                          onClick={() => handleDecision(doc.id, 'MANUAL_VERIFIED')}
                          className="px-3 py-1 rounded-md bg-[#22C55E] text-white text-xs font-semibold hover:opacity-90"
                        >
                          Manual Verify
                        </button>
                        <button
                          onClick={() => handleDecision(doc.id, 'REJECTED')}
                          className="px-3 py-1 rounded-md bg-[#EF4444] text-white text-xs font-semibold hover:opacity-90"
                        >
                          Reject
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
