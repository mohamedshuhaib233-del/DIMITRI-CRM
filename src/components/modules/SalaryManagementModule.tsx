'use client';

import React, { useEffect, useState } from 'react';
import { Banknote, CheckCircle2, Clock } from 'lucide-react';
import { Avatar } from '@/components/ui/Avatar';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { StatCard } from '@/components/ui/StatCard';
import { Modal } from '@/components/ui/Modal';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import {
  formatDateIST,
  formatINR,
  getMonthLabel,
  getNowISTParts,
  getTodayIST,
  MONTHS,
  PAYMENT_METHOD_LABELS,
  PAYMENT_METHODS,
} from '@/lib/constants';

interface SalaryRow {
  userId: string;
  fullName: string;
  registerNumber: string | null;
  role: string;
  category: string;
  photoFileId: string | null;
  branch: { id: string; name: string } | null;
  year: number;
  month: number;
  amount: number;
  status: string;
  paidDate: string | null;
  paymentMethod: string | null;
}

export function SalaryManagementModule({
  branchIdFilter,
  canManage,
  currentUserId,
}: {
  branchIdFilter?: string;
  canManage: boolean;
  currentUserId: string;
}) {
  const now = getNowISTParts();
  const [year, setYear] = useState(now.year);
  const [month, setMonth] = useState(now.month);
  const [rows, setRows] = useState<SalaryRow[]>([]);
  const [summary, setSummary] = useState({ totalEmployees: 0, paidCount: 0, pendingCount: 0, totalPaidAmount: 0, totalPendingAmount: 0 });
  const [loading, setLoading] = useState(true);

  const [payTarget, setPayTarget] = useState<SalaryRow | null>(null);
  const [amount, setAmount] = useState('');
  const [paymentDate, setPaymentDate] = useState(getTodayIST());
  const [paymentMethod, setPaymentMethod] = useState('BANK_TRANSFER');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({ year: String(year), month: String(month) });
      if (branchIdFilter && branchIdFilter !== 'ALL') qs.set('branchId', branchIdFilter);
      const res = await fetch(`/api/salaries?${qs.toString()}`);
      const json = await res.json();
      if (json.ok) {
        setRows(json.data.rows);
        setSummary(json.data.summary);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [branchIdFilter, year, month]);

  const openPay = (r: SalaryRow) => {
    setPayTarget(r);
    setAmount(String(r.amount || 25000));
    setPaymentDate(getTodayIST());
    setPaymentMethod('BANK_TRANSFER');
    setNotes('');
    setErr(null);
  };

  const handlePay = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payTarget) return;
    setSaving(true);
    setErr(null);
    try {
      const res = await fetch('/api/salaries/pay', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: payTarget.userId,
          year,
          month,
          amount: Number(amount),
          paymentDate,
          paymentMethod,
          notes,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) throw new Error(json.error || 'Salary payout failed.');
      setPayTarget(null);
      load();
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Salary payout failed.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-olive">Salary Management</h2>
          <p className="text-xs text-ink-secondary">
            Pay staff &amp; admin salaries and automatically update the branch account book
          </p>
        </div>

        <div className="flex items-center gap-2">
          <select value={month} onChange={(e) => setMonth(Number(e.target.value))} className="dd-input py-2 text-xs">
            {MONTHS.map((m) => (
              <option key={m.value} value={m.value}>
                {m.label}
              </option>
            ))}
          </select>
          <select value={year} onChange={(e) => setYear(Number(e.target.value))} className="dd-input py-2 text-xs">
            {[now.year - 1, now.year, now.year + 1].map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Total Personnel" value={summary.totalEmployees} icon={Banknote} />
        <StatCard label="Paid This Month" value={formatINR(summary.totalPaidAmount)} subtitle={`${summary.paidCount} paid`} icon={CheckCircle2} tone="success" />
        <StatCard label="Pending Salaries" value={formatINR(summary.totalPendingAmount)} subtitle={`${summary.pendingCount} pending`} icon={Clock} tone="warning" />
        <StatCard label="Period" value={`${getMonthLabel(month)} ${year}`} icon={Banknote} />
      </div>

      {loading ? (
        <LoadingSpinner label="Loading salary roster..." />
      ) : (
        <div className="dd-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead>
                <tr className="bg-cream-off border-b border-border-olive text-[11px] font-bold uppercase tracking-wider text-ink-secondary">
                  <th className="py-3 px-3">Employee</th>
                  <th className="py-3 px-3">Role / Category</th>
                  <th className="py-3 px-3">Branch</th>
                  <th className="py-3 px-3">Salary</th>
                  <th className="py-3 px-3">Status</th>
                  <th className="py-3 px-3">Paid Date</th>
                  <th className="py-3 px-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-olive/50">
                {rows.map((r) => (
                  <tr key={r.userId} className="hover:bg-cream-off/60">
                    <td className="py-3 px-3">
                      <div className="flex items-center gap-2.5">
                        <Avatar name={r.fullName} photoFileId={r.photoFileId} size="xs" />
                        <div>
                          <p className="font-semibold text-ink">{r.fullName}</p>
                          <p className="text-[11px] font-mono text-ink-secondary">{r.registerNumber}</p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-3 text-xs">{r.role} · {r.category}</td>
                    <td className="py-3 px-3 text-xs">{r.branch?.name ?? '—'}</td>
                    <td className="py-3 px-3 font-semibold">{formatINR(r.amount)}</td>
                    <td className="py-3 px-3"><StatusBadge status={r.status} showIcon /></td>
                    <td className="py-3 px-3 text-xs">{r.paidDate ? formatDateIST(r.paidDate) : '—'}</td>
                    <td className="py-3 px-3 text-right">
                      {canManage && r.status !== 'PAID' && r.userId !== currentUserId ? (
                        <button type="button" onClick={() => openPay(r)} className="dd-btn-primary py-1.5 px-3 text-xs">
                          Pay Salary
                        </button>
                      ) : r.userId === currentUserId && r.status !== 'PAID' ? (
                        <span className="text-[11px] text-ink-secondary italic">Self-pay restricted</span>
                      ) : (
                        <span className="text-[11px] text-status-success font-semibold">Settled</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <Modal
        open={Boolean(payTarget)}
        onClose={() => setPayTarget(null)}
        title="Confirm Salary Payment"
        subtitle={payTarget ? `${payTarget.fullName} · ${getMonthLabel(month)} ${year}` : undefined}
        size="sm"
      >
        <form onSubmit={handlePay} className="space-y-4">
          <div>
            <label className="dd-label">Salary Amount (₹) *</label>
            <input type="number" min="1" value={amount} onChange={(e) => setAmount(e.target.value)} required className="dd-input" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="dd-label">Payment Date *</label>
              <input type="date" value={paymentDate} onChange={(e) => setPaymentDate(e.target.value)} required className="dd-input" />
            </div>
            <div>
              <label className="dd-label">Method *</label>
              <select value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)} className="dd-input">
                {PAYMENT_METHODS.map((m) => (
                  <option key={m} value={m}>
                    {PAYMENT_METHOD_LABELS[m]}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label className="dd-label">Notes</label>
            <input type="text" value={notes} onChange={(e) => setNotes(e.target.value)} className="dd-input" />
          </div>
          {err && <p className="text-xs font-semibold text-status-error">{err}</p>}
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setPayTarget(null)} className="dd-btn-secondary">Cancel</button>
            <button type="submit" disabled={saving} className="dd-btn-primary">
              {saving ? 'Processing...' : 'Mark Paid & Sync Ledger'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
