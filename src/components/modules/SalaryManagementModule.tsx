'use client';

import React, { useEffect, useState } from 'react';
import { Banknote, CheckCircle2, Clock, Pencil } from 'lucide-react';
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
  baseSalary?: number;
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
  const [loadErr, setLoadErr] = useState<string | null>(null);

  const [payTarget, setPayTarget] = useState<SalaryRow | null>(null);
  const [amount, setAmount] = useState('');
  const [paymentDate, setPaymentDate] = useState(getTodayIST());
  const [paymentMethod, setPaymentMethod] = useState('BANK_TRANSFER');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  // Edit Salary Modal
  const [editTarget, setEditTarget] = useState<SalaryRow | null>(null);
  const [editAmount, setEditAmount] = useState('');
  const [updateBase, setUpdateBase] = useState(true);
  const [editSaving, setEditSaving] = useState(false);
  const [editErr, setEditErr] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setLoadErr(null);
    try {
      const qs = new URLSearchParams({ year: String(year), month: String(month) });
      if (branchIdFilter && branchIdFilter !== 'ALL') qs.set('branchId', branchIdFilter);
      const res = await fetch(`/api/salaries?${qs.toString()}`);
      const json = await res.json();
      if (!res.ok || !json.ok) {
        setLoadErr(json.error || 'Could not load salary list.');
        return;
      }
      setRows(json.data.rows);
      setSummary(json.data.summary);
    } catch {
      setLoadErr('Network error loading salary list.');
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

  const openEdit = (r: SalaryRow) => {
    setEditTarget(r);
    setEditAmount(String(r.amount ?? 0));
    setUpdateBase(r.role === 'STAFF');
    setEditErr(null);
  };

  const handleEditSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editTarget) return;
    setEditSaving(true);
    setEditErr(null);
    try {
      const res = await fetch('/api/salaries', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: editTarget.userId,
          year,
          month,
          amount: Number(editAmount),
          updateBaseSalary: editTarget.role === 'STAFF' && updateBase,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) throw new Error(json.error || 'Failed to update salary.');
      setEditTarget(null);
      load();
    } catch (error) {
      setEditErr(error instanceof Error ? error.message : 'Failed to update salary.');
    } finally {
      setEditSaving(false);
    }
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
            View, edit, and pay staff salaries — automatically synced with the branch account book
          </p>
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto">
          <select value={month} onChange={(e) => setMonth(Number(e.target.value))} className="dd-input py-2 text-xs flex-1 sm:w-36">
            {MONTHS.map((m) => (
              <option key={m.value} value={m.value}>
                {m.label}
              </option>
            ))}
          </select>
          <select value={year} onChange={(e) => setYear(Number(e.target.value))} className="dd-input py-2 text-xs flex-1 sm:w-28">
            {[now.year - 1, now.year, now.year + 1].map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <StatCard label="Total Staff" value={summary.totalEmployees} icon={Banknote} />
        <StatCard label="Paid" value={formatINR(summary.totalPaidAmount)} subtitle={`${summary.paidCount} paid`} icon={CheckCircle2} tone="success" />
        <StatCard label="Pending" value={formatINR(summary.totalPendingAmount)} subtitle={`${summary.pendingCount} pending`} icon={Clock} tone="warning" />
        <StatCard label="Period" value={`${getMonthLabel(month)} ${year}`} icon={Banknote} />
      </div>

      {loadErr && (
        <div className="rounded-xl p-3 text-xs font-semibold border bg-red-50 text-status-error border-red-200">
          {loadErr}
        </div>
      )}

      {loading ? (
        <LoadingSpinner label="Loading salary roster..." />
      ) : (
        <div className="dd-card overflow-hidden">
          {/* Mobile Single-Frame Card View */}
          <div className="md:hidden divide-y divide-border-olive/60">
            {rows.map((r) => {
              const isSelf = r.userId === currentUserId;
              return (
                <div key={r.userId} className="p-3.5 space-y-2.5 bg-white">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Avatar name={r.fullName} photoFileId={r.photoFileId} size="sm" />
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-ink truncate">
                          {r.fullName}
                          {isSelf && (
                            <span className="ml-1.5 rounded-full bg-olive-light px-1.5 py-0.5 text-[10px] font-semibold text-olive">
                              You
                            </span>
                          )}
                        </p>
                        <p className="text-[11px] text-ink-secondary truncate">
                          <span className="font-mono">{r.registerNumber}</span> · {r.category}
                        </p>
                      </div>
                    </div>
                    <StatusBadge status={r.status} showIcon />
                  </div>

                  <div className="flex items-center justify-between gap-2 bg-cream-off rounded-lg px-3 py-2 border border-border-olive/60">
                    <div>
                      <span className="text-[10px] uppercase tracking-wider text-ink-secondary block">Salary</span>
                      <strong className="text-sm text-olive">{formatINR(r.amount)}</strong>
                    </div>
                    <div className="text-right text-[11px] text-ink-secondary">
                      <span>{r.branch?.name ?? '—'}</span>
                      {r.paidDate && <span className="block">Paid {formatDateIST(r.paidDate)}</span>}
                    </div>
                  </div>

                  {canManage && !isSelf ? (
                    <div className="grid grid-cols-2 gap-2">
                      <button type="button" onClick={() => openEdit(r)} className="dd-btn-secondary py-2 text-xs">
                        <Pencil className="h-3.5 w-3.5" /> Edit Salary
                      </button>
                      {r.status !== 'PAID' ? (
                        <button type="button" onClick={() => openPay(r)} className="dd-btn-primary py-2 text-xs">
                          Pay Salary
                        </button>
                      ) : (
                        <span className="inline-flex items-center justify-center rounded-lg bg-emerald-50 border border-emerald-200 text-xs font-semibold text-status-success py-2">
                          <CheckCircle2 className="h-3.5 w-3.5 mr-1" /> Settled
                        </span>
                      )}
                    </div>
                  ) : isSelf && r.status !== 'PAID' ? (
                    <p className="text-[11px] text-ink-secondary italic text-center">Self-edit / self-pay restricted</p>
                  ) : null}
                </div>
              );
            })}
            {rows.length === 0 && (
              <p className="py-8 text-center text-xs text-ink-secondary">No active staff members found.</p>
            )}
          </div>

          {/* Desktop Table View */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead>
                <tr className="bg-cream-off border-b border-border-olive text-[11px] font-bold uppercase tracking-wider text-ink-secondary">
                  <th className="py-3 px-3">Employee</th>
                  <th className="py-3 px-3">Role / Category</th>
                  <th className="py-3 px-3">Branch</th>
                  <th className="py-3 px-3">Salary</th>
                  <th className="py-3 px-3">Status</th>
                  <th className="py-3 px-3">Paid Date</th>
                  <th className="py-3 px-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-olive/50">
                {rows.map((r) => {
                  const isSelf = r.userId === currentUserId;
                  return (
                    <tr key={r.userId} className="hover:bg-cream-off/60">
                      <td className="py-3 px-3">
                        <div className="flex items-center gap-2.5">
                          <Avatar name={r.fullName} photoFileId={r.photoFileId} size="xs" />
                          <div>
                            <p className="font-semibold text-ink">
                              {r.fullName}
                              {isSelf && (
                                <span className="ml-1.5 rounded-full bg-olive-light px-1.5 py-0.5 text-[10px] font-semibold text-olive">
                                  You
                                </span>
                              )}
                            </p>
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
                        {canManage && !isSelf ? (
                          <div className="inline-flex items-center gap-1.5">
                            <button type="button" onClick={() => openEdit(r)} className="dd-btn-secondary py-1.5 px-2.5 text-xs">
                              <Pencil className="h-3 w-3" /> Edit
                            </button>
                            {r.status !== 'PAID' ? (
                              <button type="button" onClick={() => openPay(r)} className="dd-btn-primary py-1.5 px-3 text-xs">
                                Pay Salary
                              </button>
                            ) : (
                              <span className="text-[11px] text-status-success font-semibold px-2">Settled</span>
                            )}
                          </div>
                        ) : isSelf && r.status !== 'PAID' ? (
                          <span className="text-[11px] text-ink-secondary italic">Self-pay restricted</span>
                        ) : (
                          <span className="text-[11px] text-status-success font-semibold">Settled</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Edit Salary Modal */}
      <Modal
        open={Boolean(editTarget)}
        onClose={() => setEditTarget(null)}
        title="Edit Staff Salary"
        subtitle={editTarget ? `${editTarget.fullName} · ${getMonthLabel(month)} ${year}` : undefined}
        size="sm"
      >
        <form onSubmit={handleEditSave} className="space-y-4">
          <div>
            <label className="dd-label">Monthly Salary Amount (₹) *</label>
            <input
              type="number"
              min="0"
              step="1"
              value={editAmount}
              onChange={(e) => setEditAmount(e.target.value)}
              required
              className="dd-input"
            />
          </div>
          {editTarget?.role === 'STAFF' && (
            <label className="flex items-start gap-2.5 text-xs text-ink cursor-pointer">
              <input
                type="checkbox"
                checked={updateBase}
                onChange={(e) => setUpdateBase(e.target.checked)}
                className="mt-0.5 rounded border-border-olive text-olive focus:ring-olive"
              />
              <span>Also save as default monthly base salary for future months</span>
            </label>
          )}
          {editTarget?.status === 'PAID' && (
            <p className="text-[11px] text-status-warning bg-amber-50 border border-amber-200 rounded-lg p-2.5">
              This salary is already marked Paid. Updating the amount will automatically update the linked Account Book expense entry.
            </p>
          )}
          {editErr && <p className="text-xs font-semibold text-status-error">{editErr}</p>}
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setEditTarget(null)} className="dd-btn-secondary">Cancel</button>
            <button type="submit" disabled={editSaving} className="dd-btn-primary">
              {editSaving ? 'Saving...' : 'Save Salary'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Confirm Pay Modal */}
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
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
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
