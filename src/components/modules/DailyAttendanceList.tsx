'use client';

import React, { useEffect, useState } from 'react';
import { ClipboardList, Download, Printer, Search } from 'lucide-react';
import { Avatar } from '@/components/ui/Avatar';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { EmptyState } from '@/components/ui/EmptyState';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { ATTENDANCE_STATUS_LABELS, getTodayIST } from '@/lib/constants';

interface Branch {
  id: string;
  name: string;
}

interface ReportRow {
  id: string;
  userId: string;
  fullName: string;
  registerNumber: string | null;
  photoFileId: string | null;
  role: string;
  subtitle: string;
  branchId: string;
  branchName: string;
  date: string;
  status: string;
  notes: string | null;
  markedByName: string;
  markedByRole: string;
  updatedAt: string;
}

interface ReportSummary {
  totalMarked: number;
  present: number;
  halfDay: number;
  late: number;
  absent: number;
  leave: number;
  studentCount: number;
  staffCount: number;
  adminCount: number;
}

export function DailyAttendanceList({
  branches,
  defaultBranchId = 'ALL',
  canSwitchBranch = false,
  isFounder = false,
  dateOverride,
  refreshKey = 0,
  title = 'Daily Full Attendance List',
}: {
  branches: Branch[];
  defaultBranchId?: string;
  canSwitchBranch?: boolean;
  isFounder?: boolean;
  dateOverride?: string;
  refreshKey?: number;
  title?: string;
}) {
  const [date, setDate] = useState(dateOverride ?? getTodayIST());
  const [branchId, setBranchId] = useState(canSwitchBranch ? defaultBranchId || 'ALL' : defaultBranchId);
  const [roleFilter, setRoleFilter] = useState<'ALL' | 'STUDENT' | 'STAFF' | 'ADMIN'>('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'PRESENT' | 'HALF_DAY' | 'LATE' | 'ABSENT' | 'LEAVE'>('ALL');
  const [search, setSearch] = useState('');
  const [rows, setRows] = useState<ReportRow[]>([]);
  const [summary, setSummary] = useState<ReportSummary>({
    totalMarked: 0,
    present: 0,
    halfDay: 0,
    late: 0,
    absent: 0,
    leave: 0,
    studentCount: 0,
    staffCount: 0,
    adminCount: 0,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (dateOverride) setDate(dateOverride);
  }, [dateOverride]);

  useEffect(() => {
    if (defaultBranchId && canSwitchBranch) {
      setBranchId(defaultBranchId);
    } else if (!branchId && branches[0]?.id) {
      setBranchId(canSwitchBranch ? 'ALL' : branches[0].id);
    }
  }, [defaultBranchId, canSwitchBranch, branches]);

  const loadReport = async () => {
    setLoading(true);
    setError(null);
    try {
      const qs = new URLSearchParams({
        date,
        branchId: branchId || 'ALL',
        userRole: roleFilter,
        status: statusFilter,
      });
      const res = await fetch(`/api/attendance/report?${qs.toString()}`);
      const json = await res.json();
      if (!res.ok || !json.ok) {
        throw new Error(json.error || 'Could not load attendance list.');
      }
      setRows(json.data.rows ?? []);
      setSummary(json.data.summary);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load attendance list.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadReport();
  }, [date, branchId, roleFilter, statusFilter, refreshKey]);

  const filtered = rows.filter((r) => {
    if (!search.trim()) return true;
    const q = search.trim().toLowerCase();
    return (
      r.fullName.toLowerCase().includes(q) ||
      (r.registerNumber ?? '').toLowerCase().includes(q) ||
      r.branchName.toLowerCase().includes(q) ||
      r.subtitle.toLowerCase().includes(q) ||
      r.markedByName.toLowerCase().includes(q)
    );
  });

  const handleExportCsv = () => {
    if (!filtered.length) return;
    const header = ['Date', 'Branch', 'Role', 'Name', 'Register No', 'Course / Category', 'Status', 'Marked By', 'Updated At'];
    const lines = [
      header.join(','),
      ...filtered.map((r) =>
        [
          r.date,
          r.branchName,
          r.role,
          `"${r.fullName.replace(/"/g, '""')}"`,
          `"${(r.registerNumber ?? '').replace(/"/g, '""')}"`,
          `"${r.subtitle.replace(/"/g, '""')}"`,
          ATTENDANCE_STATUS_LABELS[r.status] ?? r.status,
          `"${r.markedByName.replace(/"/g, '""')}"`,
          `"${new Date(r.updatedAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })}"`,
        ].join(',')
      ),
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `DIMITRI-Attendance-${date}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="dd-card overflow-hidden">
      <div className="px-5 py-4 bg-cream-off border-b border-border-olive flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-bold text-olive flex items-center gap-2">
            <ClipboardList className="h-4 w-4" />
            {title} — {date}
          </h3>
          <p className="text-xs text-ink-secondary">
            Complete marked attendance list for Students{isFounder ? ', Staff & Admins' : ' & Staff'} with who marked each record
          </p>
        </div>
        <div className="flex flex-wrap gap-2 no-print">
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={filtered.length === 0}
            className="dd-btn-secondary py-1.5 px-3 text-xs"
          >
            <Download className="h-3.5 w-3.5" /> Export CSV
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            disabled={filtered.length === 0}
            className="dd-btn-secondary py-1.5 px-3 text-xs"
          >
            <Printer className="h-3.5 w-3.5" /> Print
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="p-4 border-b border-border-olive/60 space-y-3 bg-white">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div>
            <label className="dd-label">Date</label>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="dd-input py-2 text-xs"
            />
          </div>

          {canSwitchBranch && (
            <div>
              <label className="dd-label">Branch</label>
              <select
                value={branchId}
                onChange={(e) => setBranchId(e.target.value)}
                className="dd-input py-2 text-xs"
              >
                <option value="ALL">All Branches</option>
                {branches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label className="dd-label">Role Filter</label>
            <select
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value as 'ALL' | 'STUDENT' | 'STAFF' | 'ADMIN')}
              className="dd-input py-2 text-xs"
            >
              <option value="ALL">All (Students, Staff &amp; Admins)</option>
              <option value="STUDENT">Students Only</option>
              <option value="STAFF">Staff &amp; Admins</option>
              {isFounder && <option value="ADMIN">Admins Only</option>}
            </select>
          </div>

          <div>
            <label className="dd-label">Search</label>
            <div className="relative">
              <Search className="h-3.5 w-3.5 text-ink-secondary absolute left-3 top-2.5" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Name, ID, branch..."
                className="dd-input pl-8 py-2 text-xs"
              />
            </div>
          </div>
        </div>

        {/* Summary & Status Pills */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <div className="flex flex-wrap gap-2 text-xs">
            <button
              type="button"
              onClick={() => setStatusFilter('ALL')}
              className={`rounded-lg px-3 py-1 font-semibold border transition-colors ${
                statusFilter === 'ALL'
                  ? 'bg-olive text-cream border-olive'
                  : 'bg-cream-off text-olive border-border-olive'
              }`}
            >
              Total Marked: {summary.totalMarked}
            </button>
            <button
              type="button"
              onClick={() => setStatusFilter('PRESENT')}
              className={`rounded-lg px-3 py-1 font-semibold border transition-colors ${
                statusFilter === 'PRESENT'
                  ? 'bg-status-success text-white border-status-success'
                  : 'bg-emerald-50 text-status-success border-emerald-200'
              }`}
            >
              Present: {summary.present}
            </button>
            <button
              type="button"
              onClick={() => setStatusFilter('HALF_DAY')}
              className={`rounded-lg px-3 py-1 font-semibold border transition-colors ${
                statusFilter === 'HALF_DAY'
                  ? 'bg-olive text-cream border-olive'
                  : 'bg-olive-light text-olive border-olive-pale'
              }`}
            >
              Half Day: {summary.halfDay ?? 0}
            </button>
            <button
              type="button"
              onClick={() => setStatusFilter('LATE')}
              className={`rounded-lg px-3 py-1 font-semibold border transition-colors ${
                statusFilter === 'LATE'
                  ? 'bg-orange-600 text-white border-orange-600'
                  : 'bg-orange-50 text-orange-700 border-orange-200'
              }`}
            >
              Late: {summary.late ?? 0}
            </button>
            <button
              type="button"
              onClick={() => setStatusFilter('ABSENT')}
              className={`rounded-lg px-3 py-1 font-semibold border transition-colors ${
                statusFilter === 'ABSENT'
                  ? 'bg-status-error text-white border-status-error'
                  : 'bg-red-50 text-status-error border-red-200'
              }`}
            >
              Absent: {summary.absent}
            </button>
            <button
              type="button"
              onClick={() => setStatusFilter('LEAVE')}
              className={`rounded-lg px-3 py-1 font-semibold border transition-colors ${
                statusFilter === 'LEAVE'
                  ? 'bg-status-warning text-white border-status-warning'
                  : 'bg-amber-50 text-status-warning border-amber-200'
              }`}
            >
              Leave: {summary.leave}
            </button>
          </div>
          <p className="text-[11px] text-ink-secondary">
            Students: <strong className="text-ink">{summary.studentCount}</strong> · Staff:{' '}
            <strong className="text-ink">{summary.staffCount}</strong>
            {isFounder && (
              <>
                {' '}· Admins: <strong className="text-ink">{summary.adminCount}</strong>
              </>
            )}
          </p>
        </div>
      </div>

      {error && (
        <div className="p-4 text-xs font-semibold text-status-error bg-red-50 border-b border-red-200">
          {error}
        </div>
      )}

      {loading ? (
        <div className="p-8">
          <LoadingSpinner label="Loading attendance list..." />
        </div>
      ) : filtered.length === 0 ? (
        <div className="p-6">
          <EmptyState
            icon={ClipboardList}
            title="No attendance marked for this date"
            description="Once Student or Staff attendance is saved for the selected date, the complete list will appear here automatically."
          />
        </div>
      ) : (
        <>
          {/* Mobile Single-Frame Card View */}
          <div className="md:hidden divide-y divide-border-olive/60">
            {filtered.map((r) => (
              <div key={r.id} className="p-3.5 space-y-2 bg-white">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Avatar name={r.fullName} photoFileId={r.photoFileId} size="sm" />
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-ink truncate">{r.fullName}</p>
                      <p className="text-[11px] font-mono text-ink-secondary truncate">{r.registerNumber ?? '—'}</p>
                    </div>
                  </div>
                  <StatusBadge status={r.status} />
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-ink-secondary pt-0.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="rounded-full bg-olive-light border border-border-olive px-2 py-0.5 text-[10px] font-bold text-olive">
                      {r.role}
                    </span>
                    <span className="font-medium text-ink">{r.branchName}</span>
                    <span>· {r.subtitle}</span>
                  </div>
                  <span className="text-[10px]">
                    by <strong className="text-ink">{r.markedByName}</strong> ·{' '}
                    {new Date(r.updatedAt).toLocaleTimeString('en-IN', {
                      timeZone: 'Asia/Kolkata',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                </div>
              </div>
            ))}
          </div>

          {/* Desktop Table View */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead>
                <tr className="bg-cream-off/70 border-b border-border-olive text-[11px] font-bold uppercase tracking-wider text-ink-secondary">
                  <th className="py-2.5 px-4">Member</th>
                  <th className="py-2.5 px-3">Role</th>
                  <th className="py-2.5 px-3">Branch</th>
                  <th className="py-2.5 px-3">Course / Category</th>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 px-4">Marked By</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-olive/50">
                {filtered.map((r) => (
                  <tr key={r.id} className="hover:bg-cream-off/50">
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2.5">
                        <Avatar name={r.fullName} photoFileId={r.photoFileId} size="sm" />
                        <div>
                          <p className="font-semibold text-ink">{r.fullName}</p>
                          <p className="text-[11px] font-mono text-ink-secondary">{r.registerNumber ?? '—'}</p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-3">
                      <span className="rounded-full bg-olive-light border border-border-olive px-2.5 py-0.5 text-[10px] font-bold text-olive">
                        {r.role}
                      </span>
                    </td>
                    <td className="py-3 px-3 text-xs font-medium text-ink">{r.branchName}</td>
                    <td className="py-3 px-3 text-xs text-ink-secondary">{r.subtitle}</td>
                    <td className="py-3 px-3">
                      <StatusBadge status={r.status} />
                    </td>
                    <td className="py-3 px-4 text-xs text-ink-secondary">
                      <span className="font-medium text-ink">{r.markedByName}</span>
                      <span className="block text-[10px]">
                        {new Date(r.updatedAt).toLocaleTimeString('en-IN', {
                          timeZone: 'Asia/Kolkata',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
