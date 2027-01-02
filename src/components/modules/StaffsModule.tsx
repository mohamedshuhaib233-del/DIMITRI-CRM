'use client';

import React, { useEffect, useState } from 'react';
import { Briefcase, CalendarCheck, Eye, Search, Users } from 'lucide-react';
import { Avatar } from '@/components/ui/Avatar';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { Modal } from '@/components/ui/Modal';
import { EmptyState } from '@/components/ui/EmptyState';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import {
  formatDateIST,
  formatINR,
  getMonthLabel,
  STAFF_CATEGORIES,
  STAFF_CATEGORY_LABELS,
  type StaffCategory,
} from '@/lib/constants';

interface StaffRow {
  id: string;
  userId: string;
  role?: 'STAFF' | 'ADMIN';
  isAdmin?: boolean;
  fullName: string;
  registerNumber: string | null;
  phone?: string | null;
  dateOfBirth: string | null;
  status: string;
  photoFileId: string | null;
  createdAt?: string | null;
  branch: { id: string; name: string };
  category: StaffCategory;
  designation: string | null;
  baseSalary: number;
  todayAttendance: string;
  attendanceStats: {
    totalWorkingDays: number;
    present: number;
    halfDay?: number;
    late?: number;
    absent: number;
    leave: number;
    percentage: number;
  };
  currentMonthSalaryStatus: string;
  salaryRecords: Array<{ month: number; year: number; amount: number; status: string; paidDate: string | null }>;
  attendanceRecords: Array<{ id: string; date: string; status: string }>;
}

export function StaffsModule({
  branchIdFilter,
  hideSalary = false,
  groupByCategory = false,
  onMarkAttendance,
}: {
  branchIdFilter?: string;
  hideSalary?: boolean;
  groupByCategory?: boolean;
  onMarkAttendance?: () => void;
}) {
  const [allStaff, setAllStaff] = useState<StaffRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [category, setCategory] = useState('ALL');
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<StaffRow | null>(null);

  const load = async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (branchIdFilter && branchIdFilter !== 'ALL') qs.set('branchId', branchIdFilter);
      const res = await fetch(`/api/staff?${qs.toString()}`);
      const json = await res.json();
      if (json.ok) setAllStaff(json.data);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [branchIdFilter]);

  const categoryCounts: Record<string, number> = {};
  for (const c of STAFF_CATEGORIES) categoryCounts[c] = 0;
  for (const s of allStaff) {
    categoryCounts[s.category] = (categoryCounts[s.category] ?? 0) + 1;
  }

  const filtered = allStaff.filter((s) => {
    if (category !== 'ALL' && s.category !== category) return false;
    if (!search.trim()) return true;
    const q = search.trim().toLowerCase();
    return (
      s.fullName.toLowerCase().includes(q) ||
      (s.registerNumber ?? '').toLowerCase().includes(q) ||
      s.category.toLowerCase().includes(q) ||
      s.branch.name.toLowerCase().includes(q) ||
      (s.phone ?? '').includes(q)
    );
  });

  const renderStaffCard = (s: StaffRow) => (
    <div key={s.id} className="dd-card p-5 flex flex-col justify-between gap-4">
      <div className="flex items-start gap-3.5">
        <Avatar name={s.fullName} photoFileId={s.photoFileId} size="md" />
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-ink truncate flex items-center gap-1.5">
              <span className="truncate">{s.fullName}</span>
              {s.isAdmin && (
                <span className="shrink-0 rounded-full bg-olive text-cream px-2 py-0.5 text-[10px] font-bold">
                  Admin
                </span>
              )}
            </h3>
            <StatusBadge status={s.status} />
          </div>
          <p className="text-xs font-mono text-ink-secondary">{s.registerNumber}</p>
          <p className="text-xs font-semibold text-olive mt-1">
            {s.isAdmin ? 'Branch Admin · Administration' : STAFF_CATEGORY_LABELS[s.category]} · {s.branch.name}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2 text-xs bg-cream-off rounded-xl p-3 border border-border-olive">
        <div>
          <span className="text-ink-secondary block">Today Attendance</span>
          <StatusBadge status={s.todayAttendance} />
        </div>
        <div>
          {hideSalary ? (
            <>
              <span className="text-ink-secondary block">Attendance Rate</span>
              <span className="font-bold text-olive text-sm">{s.attendanceStats.percentage}%</span>
            </>
          ) : (
            <>
              <span className="text-ink-secondary block">This Month Salary</span>
              <StatusBadge status={s.currentMonthSalaryStatus} />
            </>
          )}
        </div>
      </div>

      <button
        type="button"
        onClick={() => setSelected(s)}
        className="dd-btn-secondary w-full py-2 text-xs"
      >
        <Eye className="h-3.5 w-3.5" /> View Profile
      </button>
    </div>
  );

  if (loading) return <LoadingSpinner label="Loading staff directory..." />;

  const categoriesToShow =
    category === 'ALL'
      ? STAFF_CATEGORIES
      : STAFF_CATEGORIES.filter((c) => c === category);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-olive">
            {groupByCategory ? 'Staff Profiles by Category' : 'Staff Directory'}
          </h2>
          <p className="text-xs text-ink-secondary">
            Filter or browse staff profiles across Teaching, Administration, Managing, and Accounting
          </p>
        </div>
        {onMarkAttendance && (
          <button type="button" onClick={onMarkAttendance} className="dd-btn-primary text-xs py-2 px-4">
            <CalendarCheck className="h-4 w-4" /> Mark / Edit Staff Attendance
          </button>
        )}
      </div>

      {/* Category Summary Cards (Founder / Grouped Mode) */}
      {groupByCategory && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
          {STAFF_CATEGORIES.map((c) => {
            const active = category === c;
            const catCount = categoryCounts[c] ?? 0;
            const activeCount = allStaff.filter((s) => s.category === c && s.status === 'ACTIVE').length;
            return (
              <button
                key={c}
                type="button"
                onClick={() => setCategory((prev) => (prev === c ? 'ALL' : c))}
                className={`text-left rounded-2xl border p-4 transition-all ${
                  active
                    ? 'bg-olive text-cream border-olive shadow-md'
                    : 'bg-white text-olive border-border-olive hover:border-olive hover:bg-cream-off shadow-sm'
                }`}
              >
                <div className="flex items-center justify-between mb-2">
                  <span className={`text-xs font-bold uppercase tracking-wider ${active ? 'text-cream/90' : 'text-ink-secondary'}`}>
                    {STAFF_CATEGORY_LABELS[c]}
                  </span>
                  <Users className={`h-4 w-4 ${active ? 'text-cream' : 'text-olive'}`} />
                </div>
                <p className={`text-2xl font-bold ${active ? 'text-cream' : 'text-olive'}`}>{catCount}</p>
                <p className={`text-[11px] mt-0.5 ${active ? 'text-cream/80' : 'text-ink-secondary'}`}>
                  {activeCount} active · Click to {active ? 'show all' : 'view profiles'}
                </p>
              </button>
            );
          })}
        </div>
      )}

      {/* Category Filter Pills + Search */}
      <div className="dd-card p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setCategory('ALL')}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
              category === 'ALL' ? 'bg-olive text-cream' : 'bg-cream-off text-olive border border-border-olive'
            }`}
          >
            All Categories ({allStaff.length})
          </button>
          {STAFF_CATEGORIES.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setCategory(c)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                category === c ? 'bg-olive text-cream' : 'bg-cream-off text-olive border border-border-olive'
              }`}
            >
              {STAFF_CATEGORY_LABELS[c]} ({categoryCounts[c] ?? 0})
            </button>
          ))}
        </div>

        <div className="relative w-full md:w-72">
          <Search className="h-4 w-4 text-ink-secondary absolute left-3 top-2.5" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name, ID, branch or phone..."
            className="dd-input pl-9 py-2 text-xs"
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState icon={Briefcase} title="No staff members found" description="Try changing the category filter or branch." />
      ) : groupByCategory ? (
        <div className="space-y-6">
          {categoriesToShow.map((c) => {
            const members = filtered.filter((s) => s.category === c);
            if (members.length === 0) return null;
            return (
              <section key={c} className="space-y-3">
                <div className="flex items-center justify-between border-b border-border-olive pb-2">
                  <h3 className="font-serif text-lg font-bold text-olive flex items-center gap-2">
                    <Briefcase className="h-4 w-4" />
                    {STAFF_CATEGORY_LABELS[c]}
                    <span className="rounded-full bg-olive-light border border-border-olive px-2.5 py-0.5 font-sans text-xs font-semibold text-olive">
                      {members.length}
                    </span>
                  </h3>
                  {category === 'ALL' && (
                    <button
                      type="button"
                      onClick={() => setCategory(c)}
                      className="text-xs font-semibold text-olive hover:underline"
                    >
                      Focus {STAFF_CATEGORY_LABELS[c]}
                    </button>
                  )}
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                  {members.map(renderStaffCard)}
                </div>
              </section>
            );
          })}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map(renderStaffCard)}
        </div>
      )}

      <Modal
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={selected?.fullName ?? 'Staff Profile'}
        subtitle={selected ? `${selected.registerNumber} · ${STAFF_CATEGORY_LABELS[selected.category]} · ${selected.branch.name}` : undefined}
        size="lg"
      >
        {selected && (
          <div className="space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center gap-4 bg-cream-off p-4 rounded-xl border border-border-olive">
              <Avatar name={selected.fullName} photoFileId={selected.photoFileId} size="lg" />
              <div className="text-xs space-y-1 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-base font-bold text-olive">{selected.fullName}</p>
                  <StatusBadge status={selected.status} />
                </div>
                <p className="text-ink-secondary">
                  Category: <strong className="text-ink">{STAFF_CATEGORY_LABELS[selected.category]}</strong> · Branch:{' '}
                  <strong className="text-ink">{selected.branch.name}</strong>
                  {selected.designation ? ` · ${selected.designation}` : ''}
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-2">
                  <div className="rounded-lg bg-white px-2.5 py-1.5 border border-border-olive">
                    <span className="text-ink-secondary block">DOB</span>
                    <strong className="text-ink">{formatDateIST(selected.dateOfBirth)}</strong>
                  </div>
                  <div className="rounded-lg bg-white px-2.5 py-1.5 border border-border-olive">
                    <span className="text-ink-secondary block">Attendance Rate</span>
                    <strong className="text-olive">
                      {selected.attendanceStats.percentage}% ({selected.attendanceStats.present}P / {selected.attendanceStats.halfDay ?? 0}HD / {selected.attendanceStats.late ?? 0}LT / {selected.attendanceStats.absent}A / {selected.attendanceStats.leave}L)
                    </strong>
                  </div>
                  {!hideSalary && (
                    <div className="rounded-lg bg-white px-2.5 py-1.5 border border-border-olive">
                      <span className="text-ink-secondary block">Phone (OTP)</span>
                      <strong className="text-ink">{selected.phone ? `+91 ${selected.phone}` : 'Not linked'}</strong>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {hideSalary ? (
              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider text-olive mb-2">Recent Attendance History</h4>
                {selected.attendanceRecords.length === 0 ? (
                  <p className="text-xs text-ink-secondary">No attendance records yet.</p>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {selected.attendanceRecords.slice(0, 12).map((ar) => (
                      <div key={ar.id} className="rounded-lg border border-border-olive bg-cream-off p-2.5 text-xs">
                        <p className="font-semibold text-ink">{ar.date}</p>
                        <div className="mt-1"><StatusBadge status={ar.status} /></div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider text-olive mb-2">Salary History</h4>
                {selected.salaryRecords.length === 0 ? (
                  <p className="text-xs text-ink-secondary">No salary records for this year yet.</p>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {selected.salaryRecords.map((sr) => (
                      <div key={`${sr.year}-${sr.month}`} className="rounded-lg border border-border-olive bg-cream-off p-2.5 text-xs">
                        <p className="font-semibold text-ink">{getMonthLabel(sr.month)}</p>
                        <p className="text-ink-secondary">{formatINR(sr.amount)}</p>
                        <div className="mt-1"><StatusBadge status={sr.status} showIcon /></div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
