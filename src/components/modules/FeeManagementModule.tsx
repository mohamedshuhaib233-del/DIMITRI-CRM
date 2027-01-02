'use client';

import React, { useEffect, useState } from 'react';
import { CreditCard, Download, Printer, Receipt, Search } from 'lucide-react';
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

interface StudentFeeSummary {
  studentId: string;
  fullName: string;
  registerNumber: string | null;
  photoFileId: string | null;
  branchName: string;
  courseName: string;
  totalFee: number;
  paidFee: number;
  balanceFee: number;
  overdueAmount: number;
  pendingAmount: number;
  paidCount: number;
  pendingCount: number;
  overdueCount: number;
  nextDueDate: string | null;
  status: string;
}

export function FeeManagementModule({
  branchIdFilter,
  canManage,
}: {
  branchIdFilter?: string;
  canManage: boolean;
}) {
  const [records, setRecords] = useState<FeeRecordRow[]>([]);
  const [studentSummaries, setStudentSummaries] = useState<StudentFeeSummary[]>([]);
  const [summary, setSummary] = useState({
    totalAmount: 0,
    totalPaid: 0,
    totalBalance: 0,
    overdueAmount: 0,
    pendingAmount: 0,
    overdueCount: 0,
    pendingCount: 0,
    paidCount: 0,
  });
  const [loading, setLoading] = useState(true);
  const [loadErr, setLoadErr] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<'STUDENTS' | 'ITEMS'>('STUDENTS');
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
    setLoadErr(null);
    try {
      const qs = new URLSearchParams();
      if (branchIdFilter && branchIdFilter !== 'ALL') qs.set('branchId', branchIdFilter);
      if (feeType !== 'ALL') qs.set('feeType', feeType);
      if (statusFilter !== 'ALL' && statusFilter !== 'BALANCE') qs.set('status', statusFilter);
      if (search.trim()) qs.set('search', search.trim());
      const res = await fetch(`/api/fees?${qs.toString()}`);
      const json = await res.json();
      if (!res.ok || !json.ok) {
        setLoadErr(json.error || 'Could not load student fee list.');
        return;
      }
      setSummary(json.data.summary);
      setStudentSummaries(json.data.studentSummaries ?? []);
      setRecords(json.data.records ?? []);
    } catch {
      setLoadErr('Network error loading student fee list.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [branchIdFilter, feeType, statusFilter]);

  const visibleStudents =
    statusFilter === 'BALANCE'
      ? studentSummaries.filter((s) => s.balanceFee > 0)
      : studentSummaries;

  const visibleRecords =
    statusFilter === 'BALANCE'
      ? records.filter((r) => r.balance > 0)
      : records;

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

  const handleExportCsv = () => {
    if (viewMode === 'STUDENTS') {
      if (!visibleStudents.length) return;
      const header = ['Student', 'Register No', 'Branch', 'Course', 'Total Fee', 'Paid (Collected)', 'Pending Due', 'Overdue', 'Balance Remaining', 'Status'];
      const lines = [
        header.join(','),
        ...visibleStudents.map((s) =>
          [
            `"${s.fullName.replace(/"/g, '""')}"`,
            `"${(s.registerNumber ?? '').replace(/"/g, '""')}"`,
            s.branchName,
            `"${s.courseName.replace(/"/g, '""')}"`,
            s.totalFee,
            s.paidFee,
            s.pendingAmount,
            s.overdueAmount,
            s.balanceFee,
            s.status,
          ].join(',')
        ),
      ];
      const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `DIMITRI-Student-Fees-${getTodayIST()}.csv`;
      a.click();
      URL.revokeObjectURL(url);
    } else {
      if (!visibleRecords.length) return;
      const header = ['Student', 'Register No', 'Branch', 'Course', 'Fee Head', 'Due Date', 'Total Fee', 'Paid', 'Balance', 'Status'];
      const lines = [
        header.join(','),
        ...visibleRecords.map((r) =>
          [
            `"${r.student.user.fullName.replace(/"/g, '""')}"`,
            `"${(r.student.user.registerNumber ?? '').replace(/"/g, '""')}"`,
            r.branch.name,
            `"${r.student.course.name.replace(/"/g, '""')}"`,
            `"${r.title.replace(/"/g, '""')}"`,
            formatDateIST(r.dueDate),
            r.totalAmount,
            r.paidAmount,
            r.balance,
            r.status,
          ].join(',')
        ),
      ];
      const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `DIMITRI-Fee-Installments-${getTodayIST()}.csv`;
      a.click();
      URL.revokeObjectURL(url);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-olive flex flex-wrap items-center gap-2">
            Student Fee Management
            {!canManage && (
              <span className="rounded-full bg-olive-light border border-border-olive px-2.5 py-0.5 text-[11px] font-semibold text-olive">
                View Only
              </span>
            )}
          </h2>
          <p className="text-xs text-ink-secondary">
            Complete list of collected (paid), pending/overdue due, and remaining balance fees per student
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 no-print">
          <button type="button" onClick={handleExportCsv} className="dd-btn-secondary py-1.5 px-3 text-xs">
            <Download className="h-3.5 w-3.5" /> Export CSV
          </button>
          <button type="button" onClick={() => window.print()} className="dd-btn-secondary py-1.5 px-3 text-xs">
            <Printer className="h-3.5 w-3.5" /> Print
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <StatCard label="Total Fee Billed" value={formatINR(summary.totalAmount)} icon={CreditCard} />
        <StatCard
          label="Collected (Paid)"
          value={formatINR(summary.totalPaid)}
          subtitle={`${summary.paidCount} paid items`}
          icon={Receipt}
          tone="success"
          onClick={() => setStatusFilter('PAID')}
        />
        <StatCard
          label="Due / Overdue"
          value={formatINR((summary.overdueAmount ?? 0) + (summary.pendingAmount ?? 0))}
          subtitle={`${summary.overdueCount} overdue · ${summary.pendingCount} pending`}
          icon={CreditCard}
          tone="warning"
          onClick={() => setStatusFilter('BALANCE')}
        />
        <StatCard
          label="Remaining Balance"
          value={formatINR(summary.totalBalance)}
          subtitle={`${studentSummaries.filter((s) => s.balanceFee > 0).length} students with balance`}
          icon={CreditCard}
          tone={summary.totalBalance > 0 ? 'error' : 'success'}
          onClick={() => setStatusFilter('BALANCE')}
        />
      </div>

      {/* View Toggle + Quick Filter Tabs */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="w-full sm:w-auto grid grid-cols-2 sm:flex rounded-xl border border-border-olive bg-white p-1">
          <button
            type="button"
            onClick={() => setViewMode('STUDENTS')}
            className={`rounded-lg px-3 sm:px-4 py-1.5 text-xs font-semibold transition-colors ${
              viewMode === 'STUDENTS' ? 'bg-olive text-cream' : 'text-ink-secondary hover:text-olive'
            }`}
          >
            Student-Wise List ({visibleStudents.length})
          </button>
          <button
            type="button"
            onClick={() => setViewMode('ITEMS')}
            className={`rounded-lg px-3 sm:px-4 py-1.5 text-xs font-semibold transition-colors ${
              viewMode === 'ITEMS' ? 'bg-olive text-cream' : 'text-ink-secondary hover:text-olive'
            }`}
          >
            Monthly / Fee Heads ({visibleRecords.length})
          </button>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {[
            { key: 'ALL', label: 'All' },
            { key: 'PAID', label: 'Collected / Paid' },
            { key: 'PENDING', label: 'Pending' },
            { key: 'OVERDUE', label: 'Overdue' },
            { key: 'BALANCE', label: 'Balance > ₹0' },
          ].map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setStatusFilter(tab.key)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold border transition-colors ${
                statusFilter === tab.key
                  ? 'bg-olive text-cream border-olive'
                  : 'bg-white text-ink-secondary border-border-olive hover:bg-cream-off hover:text-olive'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Filters */}
      <div className="dd-card p-3.5 sm:p-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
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
          <button type="button" onClick={load} className="dd-btn-secondary text-xs shrink-0">
            Search
          </button>
        </div>

        <select value={feeType} onChange={(e) => setFeeType(e.target.value)} className="dd-input">
          <option value="ALL">All Fee Types</option>
          <option value="ADMISSION">Admission Fee</option>
          <option value="MONTHLY">Monthly Fee</option>
          <option value="OTHER">Others</option>
        </select>
      </div>

      {loadErr && (
        <div className="rounded-xl p-3 text-xs font-semibold border bg-red-50 text-status-error border-red-200">
          {loadErr}
        </div>
      )}

      {loading ? (
        <LoadingSpinner label="Loading student fee list..." />
      ) : viewMode === 'STUDENTS' ? (
        <div className="dd-card overflow-hidden">
          {/* Mobile Single-Frame Student Summary Cards */}
          <div className="md:hidden divide-y divide-border-olive/60">
            {visibleStudents.map((s) => (
              <div key={s.studentId} className="p-3.5 space-y-2.5 bg-white">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Avatar name={s.fullName} photoFileId={s.photoFileId} size="sm" />
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-ink truncate">{s.fullName}</p>
                      <p className="text-[11px] text-ink-secondary truncate">
                        <span className="font-mono">{s.registerNumber}</span> · {s.courseName}
                      </p>
                    </div>
                  </div>
                  <StatusBadge status={s.status} />
                </div>

                <div className="grid grid-cols-3 gap-2 text-xs bg-cream-off rounded-xl p-2.5 border border-border-olive/70">
                  <div>
                    <span className="text-[10px] text-ink-secondary block">Total</span>
                    <strong className="text-ink">{formatINR(s.totalFee)}</strong>
                  </div>
                  <div>
                    <span className="text-[10px] text-ink-secondary block">Paid</span>
                    <strong className="text-status-success">{formatINR(s.paidFee)}</strong>
                  </div>
                  <div>
                    <span className="text-[10px] text-ink-secondary block">Balance</span>
                    <strong className={s.balanceFee > 0 ? 'text-status-error' : 'text-status-success'}>
                      {formatINR(s.balanceFee)}
                    </strong>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 text-[11px] text-ink-secondary">
                  <span>
                    {s.overdueCount > 0 ? `${s.overdueCount} overdue` : `${s.pendingCount} pending`}
                    {s.nextDueDate ? ` · Next due ${formatDateIST(s.nextDueDate)}` : ' · Fully settled'}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setSearch(s.registerNumber || s.fullName);
                      setViewMode('ITEMS');
                    }}
                    className="font-semibold text-olive hover:underline"
                  >
                    View Details →
                  </button>
                </div>
              </div>
            ))}
            {visibleStudents.length === 0 && (
              <p className="py-10 text-center text-xs text-ink-secondary">
                No students with matching fee records yet.
              </p>
            )}
          </div>

          {/* Desktop Student-Wise Table */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead>
                <tr className="bg-cream-off border-b border-border-olive text-[11px] font-bold uppercase tracking-wider text-ink-secondary">
                  <th className="py-3 px-4">Student</th>
                  <th className="py-3 px-3">Course / Branch</th>
                  <th className="py-3 px-3 text-right">Total Fee</th>
                  <th className="py-3 px-3 text-right">Paid (Collected)</th>
                  <th className="py-3 px-3 text-right">Pending / Overdue</th>
                  <th className="py-3 px-3 text-right">Balance Remaining</th>
                  <th className="py-3 px-3">Status</th>
                  <th className="py-3 px-4 text-right">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-olive/50">
                {visibleStudents.map((s) => (
                  <tr key={s.studentId} className="hover:bg-cream-off/60">
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2.5">
                        <Avatar name={s.fullName} photoFileId={s.photoFileId} size="xs" />
                        <div>
                          <p className="font-semibold text-ink">{s.fullName}</p>
                          <p className="text-[11px] font-mono text-ink-secondary">{s.registerNumber}</p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-3 text-xs">
                      <p className="font-medium text-ink">{s.courseName}</p>
                      <p className="text-[11px] text-ink-secondary">{s.branchName}</p>
                    </td>
                    <td className="py-3 px-3 text-right font-medium">{formatINR(s.totalFee)}</td>
                    <td className="py-3 px-3 text-right font-semibold text-status-success">{formatINR(s.paidFee)}</td>
                    <td className="py-3 px-3 text-right text-xs">
                      {s.overdueAmount > 0 ? (
                        <span className="font-semibold text-status-error">{formatINR(s.overdueAmount)} overdue</span>
                      ) : s.pendingAmount > 0 ? (
                        <span className="font-semibold text-status-warning">{formatINR(s.pendingAmount)} due</span>
                      ) : (
                        <span className="text-ink-secondary">—</span>
                      )}
                    </td>
                    <td className={`py-3 px-3 text-right font-bold ${s.balanceFee > 0 ? 'text-status-error' : 'text-status-success'}`}>
                      {formatINR(s.balanceFee)}
                    </td>
                    <td className="py-3 px-3"><StatusBadge status={s.status} /></td>
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => {
                          setSearch(s.registerNumber || s.fullName);
                          setViewMode('ITEMS');
                        }}
                        className="dd-btn-secondary py-1.5 px-3 text-xs"
                      >
                        View Items
                      </button>
                    </td>
                  </tr>
                ))}
                {visibleStudents.length === 0 && (
                  <tr>
                    <td colSpan={8} className="py-10 text-center text-xs text-ink-secondary">
                      No students with matching fee records yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="dd-card overflow-hidden">
          {/* Mobile Single-Frame Fee Item Cards */}
          <div className="md:hidden divide-y divide-border-olive/60">
            {visibleRecords.map((r) => (
              <div key={r.id} className="p-3.5 space-y-2.5 bg-white">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Avatar name={r.student.user.fullName} photoFileId={r.student.user.photoFileId} size="sm" />
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-ink truncate">{r.student.user.fullName}</p>
                      <p className="text-[11px] text-ink-secondary truncate">{r.title} · Due {formatDateIST(r.dueDate)}</p>
                    </div>
                  </div>
                  <StatusBadge status={r.status} />
                </div>

                <div className="grid grid-cols-3 gap-2 text-xs bg-cream-off rounded-xl p-2.5 border border-border-olive/70">
                  <div>
                    <span className="text-[10px] text-ink-secondary block">Total</span>
                    <strong>{formatINR(r.totalAmount)}</strong>
                  </div>
                  <div>
                    <span className="text-[10px] text-ink-secondary block">Paid</span>
                    <strong className="text-status-success">{formatINR(r.paidAmount)}</strong>
                  </div>
                  <div>
                    <span className="text-[10px] text-ink-secondary block">Balance</span>
                    <strong className={r.balance > 0 ? 'text-status-error' : 'text-status-success'}>
                      {formatINR(r.balance)}
                    </strong>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  {canManage && r.balance > 0 && (
                    <button
                      type="button"
                      onClick={() => openPayModal(r)}
                      className="dd-btn-primary flex-1 py-2 text-xs"
                    >
                      Record Payment
                    </button>
                  )}
                  {r.payments.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setReceiptData({ record: r, payment: r.payments[0] })}
                      className="dd-btn-secondary py-2 px-3 text-xs"
                    >
                      <Receipt className="h-3.5 w-3.5" /> Receipt
                    </button>
                  )}
                </div>
              </div>
            ))}
            {visibleRecords.length === 0 && (
              <p className="py-10 text-center text-xs text-ink-secondary">No matching fee records found.</p>
            )}
          </div>

          {/* Desktop Table View */}
          <div className="hidden md:block overflow-x-auto">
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
                {visibleRecords.map((r) => (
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
                {visibleRecords.length === 0 && (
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
