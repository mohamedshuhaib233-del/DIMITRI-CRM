'use client';

import React, { useEffect, useState } from 'react';
import { CreditCard, Printer, Receipt, Search } from 'lucide-react';
import { Avatar } from '@/components/ui/Avatar';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { StatCard } from '@/components/ui/StatCard';
import { Modal } from '@/components/ui/Modal';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { formatDateIST, formatINR, getTodayIST, PAYMENT_METHOD_LABELS, PAYMENT_METHODS } from '@/lib/constants';

interface FeePaymentItem {
  id: string;
  amount: number;
  paymentDate: string;
  paymentMethod: string;
  receiptNumber: string;
  recordedBy: { fullName: string };
}

interface FeeRecordRow {
  id: string;
  feeType: string;
  title: string;
  totalAmount: number;
  paidAmount: number;
  balance: number;
  dueDate: string;
  status: string;
  branch: { id: string; name: string };
  student: {
    id: string;
    course: { name: string };
    user: { fullName: string; registerNumber: string | null; photoFileId: string | null };
  };
  payments: FeePaymentItem[];
}

export function FeeManagementModule({
  branchIdFilter,
  canManage,
}: {
  branchIdFilter?: string;
  canManage: boolean;
}) {
  const [records, setRecords] = useState<FeeRecordRow[]>([]);
  const [summary, setSummary] = useState({ totalAmount: 0, totalPaid: 0, totalBalance: 0, overdueCount: 0, pendingCount: 0, paidCount: 0 });
  const [loading, setLoading] = useState(true);
  const [feeType, setFeeType] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [search, setSearch] = useState('');

  // Payment modal
  const [payTarget, setPayTarget] = useState<FeeRecordRow | null>(null);
  const [amount, setAmount] = useState('');
  const [paymentDate, setPaymentDate] = useState(getTodayIST());
  const [paymentMethod, setPaymentMethod] = useState('UPI');
  const [referenceNo, setReferenceNo] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  // Receipt modal
  const [receiptData, setReceiptData] = useState<{ record: FeeRecordRow; payment: FeePaymentItem } | null>(null);

  const load = async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (branchIdFilter && branchIdFilter !== 'ALL') qs.set('branchId', branchIdFilter);
      if (feeType !== 'ALL') qs.set('feeType', feeType);
      if (statusFilter !== 'ALL') qs.set('status', statusFilter);
      if (search.trim()) qs.set('search', search.trim());
      const res = await fetch(`/api/fees?${qs.toString()}`);
      const json = await res.json();
      if (json.ok) {
        setSummary(json.data.summary);
        setRecords(json.data.records);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [branchIdFilter, feeType, statusFilter]);

  const openPayModal = (rec: FeeRecordRow) => {
    setPayTarget(rec);
    setAmount(String(rec.balance));
    setPaymentDate(getTodayIST());
    setPaymentMethod('UPI');
    setReferenceNo('');
    setNotes('');
    setErr(null);
  };

  const handleRecordPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payTarget) return;
    setSaving(true);
    setErr(null);
    try {
      const res = await fetch('/api/fees/payments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          feeRecordId: payTarget.id,
          amount: Number(amount),
          paymentDate,
          paymentMethod,
          referenceNo,
          notes,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) throw new Error(json.error || 'Payment recording failed.');
      setPayTarget(null);
      load();
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Payment failed.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-bold text-olive">Student Fee Management</h2>
        <p className="text-xs text-ink-secondary">
          Record partial or full payments, issue receipts, and automatically sync branch income
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Total Fee Billed" value={formatINR(summary.totalAmount)} icon={CreditCard} />
        <StatCard label="Confirmed Collected" value={formatINR(summary.totalPaid)} icon={Receipt} tone="success" />
        <StatCard label="Outstanding Balance" value={formatINR(summary.totalBalance)} icon={CreditCard} tone="warning" />
        <StatCard label="Overdue Items" value={summary.overdueCount} subtitle={`${summary.pendingCount} pending`} icon={CreditCard} tone="error" />
      </div>

      {/* Filters */}
      <div className="dd-card p-4 grid grid-cols-1 sm:grid-cols-4 gap-3">
        <div className="sm:col-span-2 relative flex gap-2">
          <div className="relative flex-1">
            <Search className="h-4 w-4 text-ink-secondary absolute left-3.5 top-3" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && load()}
              placeholder="Search student, register no, or fee..."
              className="dd-input pl-10"
            />
          </div>
          <button type="button" onClick={load} className="dd-btn-secondary text-xs">
            Search
          </button>
        </div>

        <select value={feeType} onChange={(e) => setFeeType(e.target.value)} className="dd-input">
          <option value="ALL">All Fee Types</option>
          <option value="ADMISSION">Admission Fee</option>
          <option value="MONTHLY">Monthly Fee</option>
          <option value="OTHER">Others</option>
        </select>

        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="dd-input">
          <option value="ALL">All Statuses</option>
          <option value="PENDING">Pending</option>
          <option value="OVERDUE">Overdue</option>
          <option value="PAID">Paid</option>
        </select>
      </div>

      {loading ? (
        <LoadingSpinner label="Loading fee records..." />
      ) : (
        <div className="dd-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead>
                <tr className="bg-cream-off border-b border-border-olive text-[11px] font-bold uppercase tracking-wider text-ink-secondary">
                  <th className="py-3 px-3">Student</th>
                  <th className="py-3 px-3">Fee Head</th>
                  <th className="py-3 px-3">Due Date</th>
                  <th className="py-3 px-3">Total</th>
                  <th className="py-3 px-3">Paid</th>
                  <th className="py-3 px-3">Balance</th>
                  <th className="py-3 px-3">Status</th>
                  <th className="py-3 px-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-olive/50">
                {records.map((r) => (
                  <tr key={r.id} className="hover:bg-cream-off/60">
                    <td className="py-3 px-3">
                      <div className="flex items-center gap-2.5">
                        <Avatar name={r.student.user.fullName} photoFileId={r.student.user.photoFileId} size="xs" />
                        <div>
                          <p className="font-semibold text-ink">{r.student.user.fullName}</p>
                          <p className="text-[11px] text-ink-secondary">
                            {r.student.user.registerNumber} · {r.branch.name}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-3">
                      <p className="font-medium text-ink">{r.title}</p>
                      <p className="text-[11px] text-ink-secondary">{r.student.course.name}</p>
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap">{formatDateIST(r.dueDate)}</td>
                    <td className="py-3 px-3">{formatINR(r.totalAmount)}</td>
                    <td className="py-3 px-3 text-status-success font-medium">{formatINR(r.paidAmount)}</td>
                    <td className="py-3 px-3 font-bold">{formatINR(r.balance)}</td>
                    <td className="py-3 px-3"><StatusBadge status={r.status} /></td>
                    <td className="py-3 px-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        {canManage && r.balance > 0 && (
                          <button
                            type="button"
                            onClick={() => openPayModal(r)}
                            className="dd-btn-primary py-1.5 px-3 text-xs"
                          >
                            Record Payment
                          </button>
                        )}
                        {r.payments.length > 0 && (
                          <button
                            type="button"
                            onClick={() => setReceiptData({ record: r, payment: r.payments[0] })}
                            className="dd-btn-secondary py-1.5 px-2.5 text-xs"
                            title="View Latest Receipt"
                          >
                            <Receipt className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
                {records.length === 0 && (
                  <tr>
                    <td colSpan={8} className="py-10 text-center text-xs text-ink-secondary">
                      No matching fee records found.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Record Payment Modal */}
      <Modal
        open={Boolean(payTarget)}
        onClose={() => setPayTarget(null)}
        title="Record Fee Payment"
        subtitle={payTarget ? `${payTarget.student.user.fullName} · ${payTarget.title}` : undefined}
        size="sm"
      >
        {payTarget && (
          <form onSubmit={handleRecordPayment} className="space-y-4">
            <div className="rounded-xl bg-cream-off border border-border-olive p-3 text-xs flex justify-between">
              <span>Remaining Balance:</span>
              <strong className="text-olive text-sm">{formatINR(payTarget.balance)}</strong>
            </div>

            <div>
              <label className="dd-label">Amount (₹) * (Supports partial payment)</label>
              <input
                type="number"
                step="0.01"
                min="1"
                max={payTarget.balance}
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                required
                className="dd-input"
              />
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
              <label className="dd-label">Transaction / UPI Reference (Optional)</label>
              <input type="text" value={referenceNo} onChange={(e) => setReferenceNo(e.target.value)} className="dd-input" />
            </div>

            <div>
              <label className="dd-label">Notes</label>
              <input type="text" value={notes} onChange={(e) => setNotes(e.target.value)} className="dd-input" />
            </div>

            {err && <p className="text-xs font-semibold text-status-error">{err}</p>}

            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setPayTarget(null)} className="dd-btn-secondary">
                Cancel
              </button>
              <button type="submit" disabled={saving} className="dd-btn-primary">
                {saving ? 'Recording...' : 'Confirm Payment'}
              </button>
            </div>
          </form>
        )}
      </Modal>

      {/* Printable Receipt Modal */}
      <Modal
        open={Boolean(receiptData)}
        onClose={() => setReceiptData(null)}
        title="Fee Payment Receipt"
        size="md"
      >
        {receiptData && (
          <div className="space-y-4">
            <div className="rounded-xl border-2 border-olive bg-cream-off p-6 space-y-4">
              <div className="flex items-start justify-between border-b border-border-olive pb-4">
                <div>
                  <h3 className="font-serif text-xl font-bold text-olive">DIMITRI DESIGN</h3>
                  <p className="text-[11px] uppercase tracking-wider text-ink-secondary">
                    Education Management System · {receiptData.record.branch.name} Branch
                  </p>
                </div>
                <div className="text-right text-xs">
                  <p className="font-bold text-olive">Receipt #{receiptData.payment.receiptNumber}</p>
                  <p className="text-ink-secondary">{formatDateIST(receiptData.payment.paymentDate)}</p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs">
                <div>
                  <span className="text-ink-secondary block">Student Name</span>
                  <strong className="text-ink">{receiptData.record.student.user.fullName}</strong>
                </div>
                <div>
                  <span className="text-ink-secondary block">Register Number</span>
                  <strong className="text-ink">{receiptData.record.student.user.registerNumber}</strong>
                </div>
                <div>
                  <span className="text-ink-secondary block">Course</span>
                  <strong className="text-ink">{receiptData.record.student.course.name}</strong>
                </div>
                <div>
                  <span className="text-ink-secondary block">Payment Method</span>
                  <strong className="text-ink">{receiptData.payment.paymentMethod}</strong>
                </div>
              </div>

              <div className="rounded-lg bg-white border border-border-olive p-4 flex items-center justify-between">
                <div>
                  <p className="text-xs font-semibold text-ink">{receiptData.record.title}</p>
                  <p className="text-[11px] text-ink-secondary">
                    Remaining Balance: {formatINR(receiptData.record.balance)}
                  </p>
                </div>
                <div className="text-right">
                  <span className="text-[11px] text-ink-secondary block">Amount Paid</span>
                  <strong className="text-xl text-status-success">{formatINR(receiptData.payment.amount)}</strong>
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2 no-print">
              <button type="button" onClick={() => window.print()} className="dd-btn-primary">
                <Printer className="h-4 w-4" /> Print Receipt
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
