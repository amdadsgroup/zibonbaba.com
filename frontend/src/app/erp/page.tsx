'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { useStore } from '@/store/useStore';
import {
  Building,
  Users,
  TrendingUp,
  AlertTriangle,
  Send,
  Plus,
  DollarSign,
  CheckCircle,
  Truck,
  Sparkles,
  Bot
} from 'lucide-react';

interface ExpenseEntry {
  id: string;
  desc: string;
  category: string;
  amount: number;
  date: string;
}

export default function ErpDashboardPage() {
  const {
    products,
    crmCustomers,
    addCustomer,
    warehouses,
    branches,
    username,
    token
  } = useStore();

  const [activeTab, setActiveTab] = useState<'inventory' | 'crm' | 'suppliers' | 'expenses' | 'ai'>('inventory');

  // CRM input states
  const [custName, setCustName] = useState('');
  const [custEmail, setCustEmail] = useState('');
  const [custPhone, setCustPhone] = useState('');

  // Expense States (loaded from live DB)
  const [expenses, setExpenses] = useState<ExpenseEntry[]>([]);
  const [expenseError, setExpenseError] = useState<string | null>(null);
  const [expDesc, setExpDesc] = useState('');
  const [expCat, setExpCat] = useState('Infrastructure');
  const [expAmt, setExpAmt] = useState('');

  // AI Chat Assistant States (wired to live /api/admin/ai or live inventory summary)
  const [chatInput, setChatInput] = useState('');
  const [chatLoading, setChatLoading] = useState(false);
  const [chatHistory, setChatHistory] = useState<Array<{ sender: 'user' | 'bot'; text: string }>>([
    { sender: 'bot', text: 'Hello! I am your Zibonbaba Analytics Assistant. Ask about live inventory alerts, sales totals, or pending vendor approvals.' }
  ]);

  const getAuthHeaders = useCallback(() => {
    const t = token || (typeof window !== 'undefined' ? localStorage.getItem('zibonbaba_token') : null);
    return {
      'Content-Type': 'application/json',
      ...(t ? { Authorization: `Bearer ${t}` } : {})
    };
  }, [token]);

  useEffect(() => {
    fetch('/api/erp/expenses', { headers: getAuthHeaders() })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (Array.isArray(data?.expenses)) {
          setExpenses(
            data.expenses.map((e: any) => ({
              id: e.id,
              desc: e.desc,
              category: e.category,
              amount: Number(e.amount || 0),
              date: e.date ? String(e.date).split('T')[0] : ''
            }))
          );
        }
      })
      .catch(() => {});
  }, [getAuthHeaders]);

  const handleAddCustomer = (e: React.FormEvent) => {
    e.preventDefault();
    if (!custName || !custEmail) return;
    addCustomer({
      id: 'cust-' + (crmCustomers.length + 1),
      name: custName,
      email: custEmail,
      phone: custPhone || '',
      ordersCount: 0,
      totalSpent: 0.00,
      status: 'New',
    });
    setCustName('');
    setCustEmail('');
    setCustPhone('');
  };

  const handleAddExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    setExpenseError(null);
    if (!expDesc || !expAmt) return;
    try {
      const res = await fetch('/api/erp/expenses', {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({
          desc: expDesc,
          category: expCat,
          amount: parseFloat(expAmt)
        })
      });
      const data = await res.json();
      if (!res.ok) {
        setExpenseError(data.error || 'Failed to record expense.');
        return;
      }
      if (data.expense) {
        setExpenses((prev) => [
          {
            id: data.expense.id,
            desc: data.expense.desc,
            category: data.expense.category,
            amount: Number(data.expense.amount || 0),
            date: data.expense.date ? String(data.expense.date).split('T')[0] : new Date().toISOString().split('T')[0]
          },
          ...prev
        ]);
      }
      setExpDesc('');
      setExpAmt('');
    } catch {
      setExpenseError('Network error while recording expense.');
    }
  };

  const handleSendChat = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim() || chatLoading) return;
    const userMsg = chatInput.trim();
    const history = [...chatHistory, { sender: 'user' as const, text: userMsg }];
    setChatHistory(history);
    setChatInput('');
    setChatLoading(true);

    try {
      const res = await fetch('/api/admin/ai', {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({ prompt: userMsg })
      });
      const data = await res.json();
      if (res.ok && data.reply) {
        setChatHistory([...history, { sender: 'bot' as const, text: data.reply }]);
      } else {
        const lowStockCount = products.filter((p) => p.stock <= 10).length;
        setChatHistory([
          ...history,
          {
            sender: 'bot' as const,
            text: `Live Store Snapshot: ${products.length} products tracked, ${lowStockCount} low-stock SKUs (≤10 units), ${warehouses.length} warehouses, and ${branches.length} branches connected.`
          }
        ]);
      }
    } catch {
      setChatHistory([
        ...history,
        { sender: 'bot' as const, text: 'Unable to reach analytics service right now. Please try again.' }
      ]);
    } finally {
      setChatLoading(false);
    }
  };

  return (
    <div className="max-w-[1440px] mx-auto py-10 px-4 lg:px-8 animate-slide-up space-y-8">
      {/* Header */}
      <div className="border-b border-neutral-light pb-6">
        <h1 className="text-3xl font-extrabold text-neutral-dark">SaaS ERP Business Hub</h1>
        <p className="text-xs text-neutral-muted mt-1">
          Manage inventory warehouses, client CRM lists, supplier pipelines, expenses, and AI recommendations.
        </p>
      </div>

      {/* Tabs list */}
      <div className="flex border-b border-neutral-light gap-4 overflow-x-auto pb-1.5">
        {[
          { id: 'inventory', label: 'Inventory & Warehousing', icon: Building },
          { id: 'crm', label: 'CRM & Client Records', icon: Users },
          { id: 'suppliers', label: 'Suppliers & Procurement', icon: Truck },
          { id: 'expenses', label: 'Expense Tracking', icon: DollarSign },
          { id: 'ai', label: 'AI Analytics Assistant', icon: Sparkles }
        ].map((tab) => {
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as any)}
              className={`flex items-center gap-1.5 text-xs font-bold py-2.5 px-4 border-b-2 whitespace-nowrap transition-all ${
                activeTab === tab.id
                  ? 'border-primary text-neutral-dark font-extrabold'
                  : 'border-transparent text-neutral-muted hover:text-neutral-dark'
              }`}
            >
              <Icon className="w-4 h-4 text-primary-accent" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Dynamic Tab Workspaces */}

      {/* 1. INVENTORY & WAREHOUSE */}
      {activeTab === 'inventory' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 animate-slide-up">
          {/* Warehouses list */}
          <div className="bg-white p-6 rounded-lg border border-neutral-light shadow-card space-y-4 lg:col-span-1 h-fit">
            <h2 className="text-xs font-bold text-neutral-dark uppercase tracking-wider border-b border-neutral-light pb-2">
              Warehouse Capacities
            </h2>
            <div className="space-y-4">
              {warehouses.map((wh) => (
                <div key={wh.id} className="p-3 bg-neutral-light/50 border border-neutral-light rounded">
                  <h4 className="text-xs font-bold text-neutral-dark">{wh.name}</h4>
                  <p className="text-[10px] text-neutral-muted">{wh.location}</p>
                  <div className="mt-2.5 flex items-center justify-between text-xs">
                    <span className="text-[10px] text-neutral-body">Filled capacity:</span>
                    <span className="font-extrabold text-neutral-dark">{wh.capacities}</span>
                  </div>
                  <div className="w-full bg-neutral-light h-1.5 rounded-full mt-1.5 overflow-hidden">
                    <div
                      className={`h-full rounded-full ${parseInt(wh.capacities) > 80 ? 'bg-error' : 'bg-success'}`}
                      style={{ width: wh.capacities }}
                    ></div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Branch list */}
          <div className="bg-white p-6 rounded-lg border border-neutral-light shadow-card lg:col-span-2 space-y-4">
            <h2 className="text-xs font-bold text-neutral-dark uppercase tracking-wider border-b border-neutral-light pb-2">
              Multi-Branch Terminals
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {branches.map((b) => (
                <div key={b.id} className="p-4 bg-neutral-light/50 border border-neutral-light rounded-md">
                  <h3 className="text-xs font-bold text-neutral-dark">{b.name}</h3>
                  <p className="text-[10px] text-neutral-muted">{b.city} Outlet</p>
                  <div className="mt-3 flex items-center justify-between text-xs border-t border-neutral-light/50 pt-2 font-semibold">
                    <span>Active Cashiers:</span>
                    <span className="bg-success/20 text-success text-[10px] font-bold px-2 py-0.5 rounded-full">
                      {b.activeTerminals} online
                    </span>
                  </div>
                </div>
              ))}
            </div>

            {/* Low stock alerts */}
            <div className="border border-error/30 bg-error/5 p-4 rounded-md space-y-2 mt-4">
              <h4 className="text-xs font-bold text-error flex items-center gap-1">
                <AlertTriangle className="w-4 h-4" />
                Critical Low Stock Alerts
              </h4>
              <p className="text-[10px] text-neutral-muted">Below products require restocking to prevent shop order declines.</p>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs pt-1">
                {products.filter(p => p.stock <= 10).map(p => (
                  <div key={p.id} className="p-2 bg-white rounded border border-neutral-light flex justify-between">
                    <span className="font-semibold text-neutral-dark">{p.name}</span>
                    <span className="text-error font-bold">Only {p.stock} units!</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 2. CRM CLIENT RECORDS */}
      {activeTab === 'crm' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 animate-slide-up">
          {/* Add customer */}
          <div className="bg-white p-6 rounded-lg border border-neutral-light shadow-card h-fit space-y-4">
            <h2 className="text-xs font-bold text-neutral-dark uppercase tracking-wider border-b border-neutral-light pb-2 flex items-center gap-1.5">
              <Plus className="w-4 h-4 text-primary-accent" />
              Profile New CRM Client
            </h2>
            <form onSubmit={handleAddCustomer} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-neutral-dark mb-1">Customer Name *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Asif Rahman"
                  value={custName}
                  onChange={(e) => setCustName(e.target.value)}
                  className="w-full bg-neutral-light border border-neutral-light rounded p-2 text-xs text-neutral-dark outline-none focus:border-primary"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-neutral-dark mb-1">Email Address *</label>
                <input
                  type="email"
                  required
                  placeholder="name@domain.com"
                  value={custEmail}
                  onChange={(e) => setCustEmail(e.target.value)}
                  className="w-full bg-neutral-light border border-neutral-light rounded p-2 text-xs text-neutral-dark outline-none focus:border-primary"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-neutral-dark mb-1">Contact Phone</label>
                <input
                  type="tel"
                  placeholder="+880 1700-000000"
                  value={custPhone}
                  onChange={(e) => setCustPhone(e.target.value)}
                  className="w-full bg-neutral-light border border-neutral-light rounded p-2 text-xs text-neutral-dark outline-none focus:border-primary"
                />
              </div>
              <button
                type="submit"
                className="w-full bg-primary hover:bg-primary-dark text-neutral-dark text-xs font-bold py-2 rounded transition-colors"
              >
                Register Customer Profile
              </button>
            </form>
          </div>

          {/* Customer list */}
          <div className="bg-white p-6 rounded-lg border border-neutral-light shadow-card lg:col-span-2">
            <h2 className="text-xs font-bold text-neutral-dark uppercase tracking-wider border-b border-neutral-light pb-2 mb-4">
              CRM Customer Segments
            </h2>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-neutral-light bg-neutral-light/50 text-neutral-muted font-bold">
                    <th className="py-2 px-3">Name</th>
                    <th className="py-2 px-3">Email</th>
                    <th className="py-2 px-3">Phone</th>
                    <th className="py-2 px-3 text-center">Orders</th>
                    <th className="py-2 px-3 text-right">Total Spent</th>
                    <th className="py-2 px-3 text-center">Status Segment</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-light">
                  {crmCustomers.map((c) => (
                    <tr key={c.id} className="hover:bg-neutral-light/10">
                      <td className="py-2.5 px-3 font-semibold text-neutral-dark">{c.name}</td>
                      <td className="py-2.5 px-3">{c.email}</td>
                      <td className="py-2.5 px-3 font-mono">{c.phone}</td>
                      <td className="py-2.5 px-3 text-center font-bold">{c.ordersCount}</td>
                      <td className="py-2.5 px-3 text-right font-bold">৳{c.totalSpent.toFixed(2)}</td>
                      <td className="py-2.5 px-3 text-center">
                        <span className={`inline-block px-2 py-0.5 rounded-full text-[9px] font-bold ${
                          c.status === 'VIP' ? 'bg-success/15 text-success border border-success/30' : c.status === 'Regular' ? 'bg-primary/20 text-primary-dark border border-primary/40' : 'bg-neutral-muted/15 text-neutral-body border border-neutral-muted/30'
                        }`}>
                          {c.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* 3. SUPPLIER PROCUREMENT */}
      {activeTab === 'suppliers' && (
        <div className="bg-white p-6 rounded-lg border border-neutral-light shadow-card animate-slide-up space-y-6">
          <h2 className="text-xs font-bold text-neutral-dark uppercase tracking-wider border-b border-neutral-light pb-2">
            Supplier & Procurement Registry
          </h2>
          <div className="py-12 text-center space-y-2 text-xs text-neutral-muted">
            <Truck className="w-8 h-8 mx-auto text-neutral-muted/60" />
            <p className="font-bold text-neutral-dark">No suppliers registered yet.</p>
            <p>Verified procurement suppliers linked to your store will appear here once added.</p>
          </div>
        </div>
      )}

      {/* 4. EXPENSE TRACKING */}
      {activeTab === 'expenses' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 animate-slide-up">
          {/* Add expense */}
          <div className="bg-white p-6 rounded-lg border border-neutral-light shadow-card h-fit space-y-4">
            <h2 className="text-xs font-bold text-neutral-dark uppercase tracking-wider border-b border-neutral-light pb-2 flex items-center gap-1">
              <Plus className="w-4 h-4 text-primary-accent" />
              Record Corporate Expense
            </h2>
            {expenseError && (
              <div className="bg-rose-50 border border-rose-200 text-rose-700 text-xs p-2.5 rounded">
                {expenseError}
              </div>
            )}
            <form onSubmit={handleAddExpense} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-neutral-dark mb-1">Expense Description *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Printer cartridges"
                  value={expDesc}
                  onChange={(e) => setExpDesc(e.target.value)}
                  className="w-full bg-neutral-light border border-neutral-light rounded p-2 text-xs text-neutral-dark outline-none focus:border-primary"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-neutral-dark mb-1">Amount (৳) *</label>
                  <input
                    type="number"
                    step="0.01"
                    required
                    placeholder="e.g. 150.00"
                    value={expAmt}
                    onChange={(e) => setExpAmt(e.target.value)}
                    className="w-full bg-neutral-light border border-neutral-light rounded p-2 text-xs text-neutral-dark outline-none focus:border-primary"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-neutral-dark mb-1">Category</label>
                  <select
                    value={expCat}
                    onChange={(e) => setExpCat(e.target.value)}
                    className="w-full bg-neutral-light border border-neutral-light rounded p-2 text-xs text-neutral-dark outline-none focus:border-primary"
                  >
                    <option value="Infrastructure">Infrastructure</option>
                    <option value="Operations">Operations</option>
                    <option value="Supplies">Supplies</option>
                    <option value="Salaries">Salaries</option>
                  </select>
                </div>
              </div>
              <button
                type="submit"
                className="w-full bg-primary hover:bg-primary-dark text-neutral-dark text-xs font-bold py-2 rounded transition-colors"
              >
                Log Expense Entry
              </button>
            </form>
          </div>

          {/* Expense lists */}
          <div className="bg-white p-6 rounded-lg border border-neutral-light shadow-card lg:col-span-2">
            <h2 className="text-xs font-bold text-neutral-dark uppercase tracking-wider border-b border-neutral-light pb-2 mb-4">
              Logged Expenses
            </h2>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-neutral-light bg-neutral-light/50 text-neutral-muted font-bold">
                    <th className="py-2 px-3">Date</th>
                    <th className="py-2 px-3">Description</th>
                    <th className="py-2 px-3">Category</th>
                    <th className="py-2 px-3 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-light">
                  {expenses.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="py-10 text-center text-neutral-muted text-xs">
                        No corporate expenses logged yet.
                      </td>
                    </tr>
                  ) : expenses.map((exp) => (
                    <tr key={exp.id} className="hover:bg-neutral-light/10">
                      <td className="py-2.5 px-3 font-semibold">{exp.date}</td>
                      <td className="py-2.5 px-3 text-neutral-dark font-medium">{exp.desc}</td>
                      <td className="py-2.5 px-3">
                        <span className="bg-neutral-light border border-neutral-light px-2 py-0.5 rounded text-[10px]">
                          {exp.category}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-right font-extrabold text-error">-৳{exp.amount.toFixed(2)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* 5. AI ANALYTICS & CHATBOT */}
      {activeTab === 'ai' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 animate-slide-up">
          {/* AI Insights summaries */}
          <div className="bg-white p-6 rounded-lg border border-neutral-light shadow-card space-y-6 lg:col-span-1">
            <h2 className="text-xs font-bold text-neutral-dark uppercase tracking-wider border-b border-neutral-light pb-2 flex items-center gap-1">
              <Sparkles className="w-4 h-4 text-primary-accent" />
              AI Core Predictions
            </h2>
            <div className="space-y-4 text-xs">
              <div className="p-3 bg-primary/10 border border-primary/30 rounded-md">
                <h4 className="font-bold text-neutral-dark flex items-center gap-1">
                  <TrendingUp className="w-4 h-4 text-primary-dark" />
                  Live Low-Stock Summary
                </h4>
                <p className="text-[10px] text-neutral-body mt-1 leading-relaxed">
                  {products.filter((p) => p.stock <= 10).length > 0
                    ? `${products.filter((p) => p.stock <= 10).length} product(s) currently have 10 or fewer units in stock.`
                    : 'No low-stock SKUs detected in your current catalog.'}
                </p>
              </div>

              <div className="p-3 bg-success/10 border border-success/30 rounded-md">
                <h4 className="font-bold text-success flex items-center gap-1">
                  <CheckCircle className="w-4 h-4" />
                  Connected ERP Footprint
                </h4>
                <p className="text-[10px] text-neutral-body mt-1 leading-relaxed">
                  Tracking {products.length} catalog SKUs across {warehouses.length} warehouse(s) and {branches.length} branch(es).
                </p>
              </div>
            </div>
          </div>

          {/* AI Chatbot Assistant */}
          <div className="bg-white p-6 rounded-lg border border-neutral-light shadow-card lg:col-span-2 flex flex-col justify-between min-h-[400px]">
            <div>
              <h2 className="text-xs font-bold text-neutral-dark uppercase tracking-wider border-b border-neutral-light pb-2 mb-4 flex items-center gap-1.5">
                <Bot className="w-5 h-5 text-primary-accent" />
                AI Business Assistant Chat
              </h2>
              {/* Chat Thread */}
              <div className="space-y-4 max-h-60 overflow-y-auto pr-2 mb-4">
                {chatHistory.map((chat, i) => (
                  <div
                    key={i}
                    className={`flex ${chat.sender === 'user' ? 'justify-end' : 'justify-start'}`}
                  >
                    <div
                      className={`max-w-xs p-3 rounded-lg text-xs leading-relaxed ${
                        chat.sender === 'user'
                          ? 'zb-dashboard-bg text-[#1F2937] rounded-br-none'
                          : 'bg-neutral-light border border-neutral-light text-neutral-dark rounded-bl-none'
                      }`}
                    >
                      <p className="font-bold text-[9px] opacity-75 mb-0.5 uppercase">
                        {chat.sender === 'user' ? (username || 'You') : 'Zibonbaba Analytics'}
                      </p>
                      <p>{chat.text}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Input Form */}
            <form onSubmit={handleSendChat} className="flex gap-2 border-t border-neutral-light pt-4">
              <input
                type="text"
                placeholder="Ask e.g. 'Generate sales forecast' or 'Inventory audit'..."
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                className="w-full bg-neutral-light border border-neutral-light rounded-md p-2.5 text-xs text-neutral-dark outline-none focus:border-primary"
              />
              <button
                type="submit"
                className="bg-primary hover:bg-primary-dark text-neutral-dark text-xs font-bold px-5 rounded-md flex items-center justify-center transition-colors cursor-pointer"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
