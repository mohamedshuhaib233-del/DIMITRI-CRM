'use client';

import React, { useEffect, useState } from 'react';
import {
  ArrowDownCircle,
  ArrowUpCircle,
  Download,
  FileSpreadsheet,
  Plus,
  Wallet,
  Wrench,
} from 'lucide-react';
import { StatCard } from '@/components/ui/StatCard';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { Modal } from '@/components/ui/Modal';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import {
  ExpenseBreakdownChart,
  IncomeVsExpenseChart,
  MonthlyBalanceChart,
} from '@/components/charts/FinancialCharts';
import {
  ACCOUNT_SECTION_LABELS,
  formatDateIST,
  formatINR,
  getMonthLabel,
  getNowISTParts,
  getTodayIST,
  MONTHS,
  PAYMENT_METHOD_LABELS,
  PAYMENT_METHODS,
} from '@/lib/constants';

interface Branch {
  id: string;
  name: string;
}

interface TxItem {
  id: string;
  section: string;
  direction: string;
  title: string;
  categoryLabel: string | null;
  amount: number;
  transactionDate: string;
  paymentMethod: string;
  description: string | null;
  branch: { id: string; name: string };
  createdBy: { fullName: string };
  receiptFile: { id: string; originalName: string } | null;
}

export function AccountBookModule({
  branches,
  defaultBranchId,
  canSwitchBranch,
  canManage,
  canExport,
  initialSectionFilter = 'ALL',
}: {
  branches: Branch[];
  defaultBranchId: string;
  canSwitchBranch: boolean;
  canManage: boolean;
  canExport: boolean;
  initialSectionFilter?: string;
}) {
  const now = getNowISTParts();
  const [branchId, setBranchId] = useState(canSwitchBranch ? defaultBranchId || 'ALL' : defaultBranchId);
  const [year, setYear] = useState(now.year);
  const [month, setMonth] = useState<number | 'ALL'>(now.month);
  const [sectionFilter, setSectionFilter] = useState(initialSectionFilter);

  const [loading, setLoading] = useState(true);
  const [summary, setSummary] = useState({
    openingBalance: 0,
    feeIncome: 0,
    otherIncome: 0,
    totalIncome: 0,
    salaryExpenses: 0,
    generalExpenses: 0,
    maintenanceExpenses: 0,
    otherExpenses: 0,
    totalExpenses: 0,
    netMonthlyBalance: 0,
    closingBalance: 0,
  });
  const [transactions, setTransactions] = useState<TxItem[]>([]);
  const [monthlySeries, setMonthlySeries] = useState<Array<{ label: string; income: number; expenses: number; balance: number; fees: number }>>([]);
  const [expenseBreakdown, setExpenseBreakdown] = useState<Array<{ name: string; value: number }>>([]);

  // Add Entry Modal
  const [modalSection, setModalSection] = useState<'GENERAL_EXPENSE' | 'MAINTENANCE_EXPENSE' | 'OTHER_INCOME' | 'OTHER_EXPENSE' | null>(null);
  const [entryBranchId, setEntryBranchId] = useState(defaultBranchId || branches[0]?.id || '');
  const [title, setTitle] = useState('');
  const [categoryLabel, setCategoryLabel] = useState('');
  const [amount, setAmount] = useState('');
  const [transactionDate, setTransactionDate] = useState(getTodayIST());
  const [paymentMethod, setPaymentMethod] = useState('CASH');
  const [description, setDescription] = useState('');
  const [receiptFileId, setReceiptFileId] = useState<string | null>(null);
  const [uploadingReceipt, setUploadingReceipt] = useState(false);
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({
        year: String(year),
        month: String(month),
        ...(branchId && branchId !== 'ALL' ? { branchId } : {}),
        ...(sectionFilter !== 'ALL' ? { section: sectionFilter } : {}),
      });
      const res = await fetch(`/api/account-book?${qs.toString()}`);
      const json = await res.json();
      if (json.ok) {
        setSummary(json.data.summary);
        setTransactions(json.data.transactions);
        setMonthlySeries(json.data.monthlySeries);
        setExpenseBreakdown(json.data.expenseBreakdown);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [branchId, year, month, sectionFilter]);

  const openAddModal = (sec: 'GENERAL_EXPENSE' | 'MAINTENANCE_EXPENSE' | 'OTHER_INCOME' | 'OTHER_EXPENSE') => {
    setModalSection(sec);
    setEntryBranchId(branchId !== 'ALL' ? branchId : branches[0]?.id ?? '');
    setTitle('');
    setCategoryLabel('');
    setAmount('');
    setTransactionDate(getTodayIST());
    setPaymentMethod('CASH');
    setDescription('');
    setReceiptFileId(null);
    setErr(null);
  };

  const handleReceiptUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingReceipt(true);
    setErr(null);
    try {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('category', 'EXPENSE_RECEIPT');
      const res = await fetch('/api/files/upload', { method: 'POST', body: fd });
      const json = await res.json();
      if (!res.ok || !json.ok) throw new Error(json.error || 'Receipt upload failed');
      setReceiptFileId(json.data.id);
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Receipt upload failed');
    } finally {
      setUploadingReceipt(false);
    }
  };

  const handleSaveEntry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!modalSection) return;
    setSaving(true);
    setErr(null);
    try {
      const res = await fetch('/api/account-book', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          branchId: entryBranchId,
          section: modalSection,
          title,
          categoryLabel,
          amount: Number(amount),
          transactionDate,
          paymentMethod,
          description,
          receiptFileId,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) throw new Error(json.error || 'Failed to save transaction.');
      setModalSection(null);
      load();
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Failed to save.');
    } finally {
      setSaving(false);
    }
  };

  const exportUrl = (format: 'pdf' | 'xlsx') => {
    const qs = new URLSearchParams({
      format,
      year: String(year),
      month: String(month),
      ...(branchId && branchId !== 'ALL' ? { branchId } : {}),
    });
    return `/api/reports/financial?${qs.toString()}`;
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-olive">Branch Account Book &amp; Monthly Financial Report</h2>
          <p className="text-xs text-ink-secondary">
            Real-time ledger syncing confirmed student fees, salary payouts, general &amp; maintenance expenses
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {canManage && (
            <>
              <button type="button" onClick={() => openAddModal('GENERAL_EXPENSE')} className="dd-btn-primary text-xs">
                <Plus className="h-3.5 w-3.5" /> Add Expense
              </button>
              <button type="button" onClick={() => openAddModal('MAINTENANCE_EXPENSE')} className="dd-btn-secondary text-xs">
                <Wrench className="h-3.5 w-3.5" /> Add Maintenance
              </button>
              <button type="button" onClick={() => openAddModal('OTHER_INCOME')} className="dd-btn-secondary text-xs">
                <Plus className="h-3.5 w-3.5" /> Other Transaction
              </button>
            </>
          )}
          {canExport && (
            <>
              <a href={exportUrl('pdf')} target="_blank" rel="noreferrer" className="dd-btn-secondary text-xs">
                <Download className="h-3.5 w-3.5" /> Export PDF
              </a>
              <a href={exportUrl('xlsx')} target="_blank" rel="noreferrer" className="dd-btn-secondary text-xs">
                <FileSpreadsheet className="h-3.5 w-3.5" /> Export Excel
              </a>
            </>
          )}
        </div>
      </div>

      {/* Filters */}
      <div className="dd-card p-4 grid grid-cols-1 sm:grid-cols-4 gap-3">
        <div>
          <label className="dd-label">Branch</label>
          <select
            value={branchId}
            onChange={(e) => setBranchId(e.target.value)}
            disabled={!canSwitchBranch}
            className="dd-input"
          >
            {canSwitchBranch && <option value="ALL">All Branches</option>}
            {branches.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="dd-label">Month</label>
          <select
            value={month}
            onChange={(e) => setMonth(e.target.value === 'ALL' ? 'ALL' : Number(e.target.value))}
            className="dd-input"
          >
            <option value="ALL">Full Year</option>
            {MONTHS.map((m) => (
              <option key={m.value} value={m.value}>
                {m.label}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="dd-label">Year</label>
          <select value={year} onChange={(e) => setYear(Number(e.target.value))} className="dd-input">
            {[now.year - 1, now.year, now.year + 1].map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="dd-label">Ledger Section</label>
          <select value={sectionFilter} onChange={(e) => setSectionFilter(e.target.value)} className="dd-input">
            <option value="ALL">All Sections</option>
            {Object.entries(ACCOUNT_SECTION_LABELS).map(([k, lbl]) => (
              <option key={k} value={k}>
                {lbl}
              </option>
            ))}
          </select>
        </div>
      </div>

      {loading ? (
        <LoadingSpinner label="Calculating account book..." />
      ) : (
        <>
          {/* Summary Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCard label="Total Income" value={formatINR(summary.totalIncome)} subtitle={`Fees: ${formatINR(summary.feeIncome)}`} icon={ArrowUpCircle} tone="success" />
            <StatCard label="Total Expenses" value={formatINR(summary.totalExpenses)} subtitle={`Salaries: ${formatINR(summary.salaryExpenses)}`} icon={ArrowDownCircle} tone="error" />
            <StatCard label="Net Monthly Balance" value={formatINR(summary.netMonthlyBalance)} icon={Wallet} tone={summary.netMonthlyBalance >= 0 ? 'olive' : 'warning'} />
            <StatCard label="Closing Balance" value={formatINR(summary.closingBalance)} subtitle={`Opening: ${formatINR(summary.openingBalance)}`} icon={Wallet} />
          </div>

          {/* Cash Summary / Balance Sheet */}
          <div className="dd-card p-5">
            <h3 className="text-sm font-bold text-olive mb-3">
              Balance Sheet / Cash Summary ({month === 'ALL' ? `FY ${year}` : `${getMonthLabel(month)} ${year}`})
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-9 gap-2.5 sm:gap-3 text-xs">
              <div className="bg-cream-off p-3 rounded-xl border border-border-olive">
                <span className="text-ink-secondary block">Opening</span>
                <strong className="text-ink">{formatINR(summary.openingBalance)}</strong>
              </div>
              <div className="bg-cream-off p-3 rounded-xl border border-border-olive">
                <span className="text-ink-secondary block">Fee Income</span>
                <strong className="text-status-success">{formatINR(summary.feeIncome)}</strong>
              </div>
              <div className="bg-cream-off p-3 rounded-xl border border-border-olive">
                <span className="text-ink-secondary block">Other Income</span>
                <strong className="text-status-success">{formatINR(summary.otherIncome)}</strong>
              </div>
              <div className="bg-cream-off p-3 rounded-xl border border-border-olive">
                <span className="text-ink-secondary block">Salaries</span>
                <strong className="text-status-error">{formatINR(summary.salaryExpenses)}</strong>
              </div>
              <div className="bg-cream-off p-3 rounded-xl border border-border-olive">
                <span className="text-ink-secondary block">General Exp</span>
                <strong className="text-status-error">{formatINR(summary.generalExpenses)}</strong>
              </div>
              <div className="bg-cream-off p-3 rounded-xl border border-border-olive">
                <span className="text-ink-secondary block">Maintenance</span>
                <strong className="text-status-error">{formatINR(summary.maintenanceExpenses)}</strong>
              </div>
              <div className="bg-cream-off p-3 rounded-xl border border-border-olive">
                <span className="text-ink-secondary block">Others</span>
                <strong className="text-status-error">{formatINR(summary.otherExpenses)}</strong>
              </div>
              <div className="bg-cream-off p-3 rounded-xl border border-border-olive">
                <span className="text-ink-secondary block">Net Monthly</span>
                <strong className="text-olive">{formatINR(summary.netMonthlyBalance)}</strong>
              </div>
              <div className="bg-olive text-cream p-3 rounded-xl col-span-2 sm:col-span-1">
                <span className="text-cream/80 block">Closing Balance</span>
                <strong className="text-sm">{formatINR(summary.closingBalance)}</strong>
              </div>
            </div>
          </div>

          {/* Charts */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            <IncomeVsExpenseChart data={monthlySeries} />
            <MonthlyBalanceChart data={monthlySeries} />
            <ExpenseBreakdownChart data={expenseBreakdown} />
          </div>

          {/* Account Book Section Tabs (Quick Filter) */}
          <div className="flex flex-wrap gap-1.5">
            {[
              { key: 'ALL', label: 'All Entries' },
              { key: 'FEE_INCOME', label: 'Student Fees' },
              { key: 'STAFF_SALARY', label: 'Staff Salaries' },
              { key: 'GENERAL_EXPENSE', label: 'General Expenses' },
              { key: 'MAINTENANCE_EXPENSE', label: 'Maintenance' },
              { key: 'OTHER_INCOME', label: 'Other Income' },
              { key: 'OTHER_EXPENSE', label: 'Others / Expenses' },
            ].map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setSectionFilter(tab.key)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold border transition-colors ${
                  sectionFilter === tab.key
                    ? 'bg-olive text-cream border-olive'
                    : 'bg-white text-ink-secondary border-border-olive hover:bg-cream-off hover:text-olive'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Ledger Table */}
          <div className="dd-card overflow-hidden">
            <div className="px-4 sm:px-5 py-3.5 bg-cream-off border-b border-border-olive flex items-center justify-between">
              <h3 className="text-sm font-bold text-olive">Account Book Transactions ({transactions.length})</h3>
            </div>

            {/* Mobile Single-Frame Card View */}
            <div className="md:hidden divide-y divide-border-olive/60">
              {transactions.map((t) => (
                <div key={t.id} className="p-3.5 space-y-2 bg-white">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-ink">{t.title}</p>
                      <p className="text-[11px] text-ink-secondary">
                        {formatDateIST(t.transactionDate)} · {ACCOUNT_SECTION_LABELS[t.section] ?? t.section}
                      </p>
                    </div>
                    <strong
                      className={`text-sm whitespace-nowrap shrink-0 ${
                        t.direction === 'INCOME' ? 'text-status-success' : 'text-status-error'
                      }`}
                    >
                      {t.direction === 'INCOME' ? '+' : '-'}{formatINR(t.amount)}
                    </strong>
                  </div>
                  {t.description && <p className="text-xs text-ink-secondary">{t.description}</p>}
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-ink-secondary">
                    <div className="flex items-center gap-1.5">
                      <StatusBadge status={t.direction} />
                      <span>{t.paymentMethod}</span>
                      <span>· {t.branch.name}</span>
                    </div>
                    {t.receiptFile && (
                      <a
                        href={`/api/files/${t.receiptFile.id}`}
                        target="_blank"
                        rel="noreferrer"
                        className="font-semibold text-olive hover:underline"
                      >
                        View Receipt
                      </a>
                    )}
                  </div>
                </div>
              ))}
              {transactions.length === 0 && (
                <p className="py-8 text-center text-xs text-ink-secondary">
                  No transactions recorded for the selected filters.
                </p>
              )}
            </div>

            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left text-xs sm:text-sm">
                <thead>
                  <tr className="border-b border-border-olive text-[11px] font-bold uppercase tracking-wider text-ink-secondary bg-cream-off/50">
                    <th className="py-3 px-3">Date</th>
                    <th className="py-3 px-3">Branch</th>
                    <th className="py-3 px-3">Section</th>
                    <th className="py-3 px-3">Title &amp; Notes</th>
                    <th className="py-3 px-3">Method</th>
                    <th className="py-3 px-3">Type</th>
                    <th className="py-3 px-3 text-right">Amount</th>
                    <th className="py-3 px-3 text-right">Receipt</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-olive/50">
                  {transactions.map((t) => (
                    <tr key={t.id} className="hover:bg-cream-off/60">
                      <td className="py-3 px-3 whitespace-nowrap">{formatDateIST(t.transactionDate)}</td>
                      <td className="py-3 px-3 text-xs">{t.branch.name}</td>
                      <td className="py-3 px-3 text-xs font-medium">{ACCOUNT_SECTION_LABELS[t.section] ?? t.section}</td>
                      <td className="py-3 px-3">
                        <p className="font-semibold text-ink">{t.title}</p>
                        {t.description && <p className="text-[11px] text-ink-secondary">{t.description}</p>}
                      </td>
                      <td className="py-3 px-3 text-xs">{t.paymentMethod}</td>
                      <td className="py-3 px-3"><StatusBadge status={t.direction} /></td>
                      <td className={`py-3 px-3 text-right font-bold whitespace-nowrap ${t.direction === 'INCOME' ? 'text-status-success' : 'text-status-error'}`}>
                        {t.direction === 'INCOME' ? '+' : '-'}{formatINR(t.amount)}
                      </td>
                      <td className="py-3 px-3 text-right">
                        {t.receiptFile ? (
                          <a href={`/api/files/${t.receiptFile.id}`} target="_blank" rel="noreferrer" className="text-xs font-semibold text-olive hover:underline">
                            View
                          </a>
                        ) : (
                          '—'
                        )}
                      </td>
                    </tr>
                  ))}
                  {transactions.length === 0 && (
                    <tr>
                      <td colSpan={8} className="py-10 text-center text-xs text-ink-secondary">
                        No transactions recorded for the selected filters.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {/* Add Expense / Maintenance / Other Transaction Modal */}
      <Modal
        open={Boolean(modalSection)}
        onClose={() => setModalSection(null)}
        title={
          modalSection === 'MAINTENANCE_EXPENSE'
            ? 'Add Maintenance Expense'
            : modalSection === 'OTHER_INCOME' || modalSection === 'OTHER_EXPENSE'
              ? 'Add Other Transaction'
              : 'Add General Expense'
        }
        size="md"
      >
        <form onSubmit={handleSaveEntry} className="space-y-4">
          {(modalSection === 'OTHER_INCOME' || modalSection === 'OTHER_EXPENSE') && (
            <div>
              <label className="dd-label">Transaction Type *</label>
              <select
                value={modalSection}
                onChange={(e) => setModalSection(e.target.value as 'OTHER_INCOME' | 'OTHER_EXPENSE')}
                className="dd-input"
              >
                <option value="OTHER_INCOME">Income</option>
                <option value="OTHER_EXPENSE">Expense</option>
              </select>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="dd-label">Branch *</label>
              <select
                value={entryBranchId}
                onChange={(e) => setEntryBranchId(e.target.value)}
                disabled={!canSwitchBranch}
                className="dd-input"
              >
                {branches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="dd-label">Date *</label>
              <input type="date" value={transactionDate} onChange={(e) => setTransactionDate(e.target.value)} required className="dd-input" />
            </div>
          </div>

          <div>
            <label className="dd-label">Title *</label>
            <input type="text" value={title} onChange={(e) => setTitle(e.target.value)} required className="dd-input" />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="dd-label">Amount (₹) *</label>
              <input type="number" step="0.01" min="1" value={amount} onChange={(e) => setAmount(e.target.value)} required className="dd-input" />
            </div>
            <div>
              <label className="dd-label">Payment Method *</label>
              <select value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)} className="dd-input">
                {PAYMENT_METHODS.map((m) => (
                  <option key={m} value={m}>
                    {PAYMENT_METHOD_LABELS[m]}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="dd-label">Category</label>
              <input type="text" value={categoryLabel} onChange={(e) => setCategoryLabel(e.target.value)} placeholder="e.g. Utilities" className="dd-input" />
            </div>
          </div>

          <div>
            <label className="dd-label">Description</label>
            <textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={2} className="dd-input" />
          </div>

          <div>
            <label className="dd-label">Receipt Upload (Optional, JPG/PNG/PDF)</label>
            <input type="file" accept="image/*,application/pdf" onChange={handleReceiptUpload} className="text-xs" />
            {uploadingReceipt && <p className="text-xs text-ink-secondary mt-1">Uploading receipt...</p>}
            {receiptFileId && <p className="text-xs text-status-success mt-1">Receipt attached.</p>}
          </div>

          {err && <p className="text-xs font-semibold text-status-error">{err}</p>}

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalSection(null)} className="dd-btn-secondary">Cancel</button>
            <button type="submit" disabled={saving || uploadingReceipt} className="dd-btn-primary">
              {saving ? 'Saving...' : 'Save Transaction'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
