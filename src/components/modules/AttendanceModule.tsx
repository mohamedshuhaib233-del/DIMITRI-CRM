'use client';

import React, { useEffect, useState } from 'react';
import { CalendarCheck, Check, Pencil, Save } from 'lucide-react';
import { Avatar } from '@/components/ui/Avatar';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { EmptyState } from '@/components/ui/EmptyState';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { DailyAttendanceList } from '@/components/modules/DailyAttendanceList';
import {
  ATTENDANCE_STATUS_LABELS,
  type AttendanceStatus,
  formatDateIST,
  getTodayIST,
  STAFF_ATTENDANCE_STATUSES,
  STAFF_CATEGORIES,
  STAFF_CATEGORY_LABELS,
  STUDENT_ATTENDANCE_STATUSES,
} from '@/lib/constants';

interface Branch {
  id: string;
  name: string;
}

interface Course {
  id: string;
  name: string;
  code: string;
  branchId: string;
}

interface RosterEntry {
  userId: string;
  fullName: string;
  registerNumber: string | null;
  photoFileId: string | null;
  subtitle: string;
  courseId: string | null;
  currentStatus: string;
  markedByName: string | null;
}

export function AttendanceModule({
  branches,
  defaultBranchId,
  canSwitchBranch,
  allowedRoles = ['STUDENT', 'STAFF'],
  initialRole,
  currentUserId,
  isFounder = false,
}: {
  branches: Branch[];
  defaultBranchId: string;
  canSwitchBranch: boolean;
  allowedRoles?: Array<'STUDENT' | 'STAFF'>;
  initialRole?: 'STUDENT' | 'STAFF';
  currentUserId?: string;
  isFounder?: boolean;
}) {
  const [branchId, setBranchId] = useState(defaultBranchId || branches[0]?.id || '');
  const [userRole, setUserRole] = useState<'STUDENT' | 'STAFF'>(initialRole ?? allowedRoles[0] ?? 'STUDENT');
  const [date, setDate] = useState(getTodayIST());
  const [courseId, setCourseId] = useState('ALL');
  const [staffCategory, setStaffCategory] = useState('ALL');
  const [courses, setCourses] = useState<Course[]>([]);

  const [roster, setRoster] = useState<RosterEntry[]>([]);
  const [statuses, setStatuses] = useState<Record<string, AttendanceStatus>>({});
  const [audits, setAudits] = useState<Array<{ id: string; previousStatus: string; newStatus: string; createdAt: string; changedBy: { fullName: string }; record: { date: string; user: { fullName: string } } }>>([]);
  const [reason, setReason] = useState('');
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [reportRefreshKey, setReportRefreshKey] = useState(0);
  const [message, setMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    if (!branchId && branches[0]?.id) setBranchId(branches[0].id);
  }, [branches, branchId]);

  useEffect(() => {
    if (initialRole && allowedRoles.includes(initialRole)) {
      setUserRole(initialRole);
    }
  }, [initialRole]);

  useEffect(() => {
    if (!branchId) return;
    fetch(`/api/courses?branchId=${encodeURIComponent(branchId)}`)
      .then((r) => r.json())
      .then((j) => {
        if (j.ok) setCourses(j.data);
      })
      .catch(() => {
        // Non-fatal; roster still loads without course filter
      });
  }, [branchId]);

  const loadRoster = async () => {
    if (!branchId) return;
    setLoading(true);
    setMessage(null);
    try {
      const qs = new URLSearchParams({
        branchId,
        date,
        userRole,
        ...(userRole === 'STUDENT' && courseId !== 'ALL' ? { courseId } : {}),
        ...(userRole === 'STAFF' && staffCategory !== 'ALL' ? { category: staffCategory } : {}),
      });
      const res = await fetch(`/api/attendance?${qs.toString()}`);
      const json = await res.json();
      if (!res.ok || !json.ok) {
        setRoster([]);
        setAudits([]);
        setMessage({ type: 'err', text: json.error || 'Could not load attendance roster. Please retry.' });
        return;
      }
      setRoster(json.data.roster);
      setAudits(json.data.recentAudits ?? []);
      const init: Record<string, AttendanceStatus> = {};
      const validSet = new Set<string>(STAFF_ATTENDANCE_STATUSES);
      for (const r of json.data.roster as RosterEntry[]) {
        if (validSet.has(r.currentStatus)) {
          init[r.userId] = r.currentStatus as AttendanceStatus;
        } else {
          init[r.userId] = 'PRESENT';
        }
      }
      setStatuses(init);
    } catch (err) {
      setRoster([]);
      setMessage({
        type: 'err',
        text: err instanceof Error ? err.message : 'Network error loading attendance roster.',
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadRoster();
  }, [branchId, date, userRole, courseId, staffCategory]);

  const availableStatuses: readonly AttendanceStatus[] =
    userRole === 'STAFF' ? STAFF_ATTENDANCE_STATUSES : STUDENT_ATTENDANCE_STATUSES;

  const markAll = (st: AttendanceStatus) => {
    const next: Record<string, AttendanceStatus> = { ...statuses };
    for (const r of roster) {
      if (currentUserId && r.userId === currentUserId) continue;
      next[r.userId] = st;
    }
    setStatuses(next);
  };

  const editableRoster = roster.filter((r) => !currentUserId || r.userId !== currentUserId);
  const hasSavedEntries = editableRoster.some((r) => r.currentStatus !== 'NOT_MARKED');
  const activeBranchName = branches.find((b) => b.id === branchId)?.name ?? '';

  const handleSave = async () => {
    if (!editableRoster.length) return;
    setSaving(true);
    setMessage(null);
    try {
      const entries = editableRoster.map((r) => ({
        userId: r.userId,
        status: statuses[r.userId] ?? 'PRESENT',
      }));
      const res = await fetch('/api/attendance', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          branchId,
          date,
          userRole,
          courseId: userRole === 'STUDENT' && courseId !== 'ALL' ? courseId : null,
          reason: reason.trim() || undefined,
          entries,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) throw new Error(json.error || 'Failed to save attendance.');
      setMessage({ type: 'ok', text: `${json.data.message} Full attendance list updated below.` });
      setReason('');
      setReportRefreshKey((k) => k + 1);
      loadRoster();
    } catch (err) {
      setMessage({ type: 'err', text: err instanceof Error ? err.message : 'Failed to save attendance.' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-olive flex flex-wrap items-center gap-2">
            Attendance Management
            {activeBranchName && (
              <span className="rounded-full bg-olive-light border border-border-olive px-3 py-0.5 text-xs font-semibold text-olive">
                {activeBranchName} Branch
              </span>
            )}
          </h2>
          <p className="text-xs text-ink-secondary">
            Mark daily attendance, edit saved entries anytime, and track correction audits
          </p>
        </div>

        {allowedRoles.length > 1 && (
          <div className="w-full sm:w-auto grid grid-cols-2 sm:flex rounded-xl border border-border-olive bg-white p-1">
            {allowedRoles.includes('STUDENT') && (
              <button
                type="button"
                onClick={() => setUserRole('STUDENT')}
                className={`rounded-lg px-3 sm:px-4 py-2 sm:py-1.5 text-xs font-semibold transition-colors ${
                  userRole === 'STUDENT' ? 'bg-olive text-cream' : 'text-ink-secondary hover:text-olive'
                }`}
              >
                Student Attendance
              </button>
            )}
            {allowedRoles.includes('STAFF') && (
              <button
                type="button"
                onClick={() => setUserRole('STAFF')}
                className={`rounded-lg px-3 sm:px-4 py-2 sm:py-1.5 text-xs font-semibold transition-colors ${
                  userRole === 'STAFF' ? 'bg-olive text-cream' : 'text-ink-secondary hover:text-olive'
                }`}
              >
                Staff Attendance
              </button>
            )}
          </div>
        )}
      </div>

      {/* Filters */}
      <div className="dd-card p-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div>
          <label className="dd-label">Branch</label>
          <select
            value={branchId}
            onChange={(e) => setBranchId(e.target.value)}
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
          <label className="dd-label">Date</label>
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="dd-input" />
        </div>

        {userRole === 'STUDENT' ? (
          <div>
            <label className="dd-label">Course Filter</label>
            <select value={courseId} onChange={(e) => setCourseId(e.target.value)} className="dd-input">
              <option value="ALL">All Branch Courses</option>
              {courses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
        ) : (
          <div>
            <label className="dd-label">Staff Category</label>
            <select value={staffCategory} onChange={(e) => setStaffCategory(e.target.value)} className="dd-input">
              <option value="ALL">All Categories</option>
              {STAFF_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {STAFF_CATEGORY_LABELS[c]}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* Roster */}
      <div className="dd-card p-3.5 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            <span className="text-xs font-semibold text-ink-secondary w-full sm:w-auto">Bulk Mark:</span>
            {availableStatuses.map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => markAll(st)}
                className="dd-btn-secondary py-1.5 px-2.5 text-[11px] sm:text-xs"
              >
                All {ATTENDANCE_STATUS_LABELS[st]}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={handleSave}
            disabled={saving || editableRoster.length === 0}
            className="dd-btn-primary w-full sm:w-auto shrink-0"
          >
            <Save className="h-4 w-4" />
            {saving ? 'Saving...' : hasSavedEntries ? 'Save / Update Attendance' : 'Save Attendance'}
          </button>
        </div>

        {message && (
          <div
            className={`rounded-xl p-3 text-xs font-semibold border ${
              message.type === 'ok'
                ? 'bg-emerald-50 text-status-success border-emerald-200'
                : 'bg-red-50 text-status-error border-red-200'
            }`}
          >
            {message.text}
          </div>
        )}

        {loading ? (
          <LoadingSpinner label="Loading roster..." />
        ) : roster.length === 0 ? (
          <EmptyState icon={CalendarCheck} title="No active members in this roster" />
        ) : (
          <>
            {/* Mobile Single-Frame Card View (no sideways swipe) */}
            <div className="md:hidden space-y-2.5">
              {roster.map((r) => {
                const isSelf = Boolean(currentUserId && r.userId === currentUserId);
                const isEdited = r.currentStatus !== 'NOT_MARKED' && statuses[r.userId] !== r.currentStatus;
                return (
                  <div
                    key={r.userId}
                    className={`rounded-xl border border-border-olive p-3 space-y-2.5 ${
                      isSelf ? 'bg-cream-off/70' : isEdited ? 'bg-amber-50/50 border-amber-300' : 'bg-white'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <Avatar name={r.fullName} photoFileId={r.photoFileId} size="sm" />
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-ink truncate flex items-center gap-1.5">
                            <span className="truncate">{r.fullName}</span>
                            {isSelf && (
                              <span className="rounded-full bg-olive-light px-1.5 py-0.5 text-[10px] font-semibold text-olive shrink-0">
                                You
                              </span>
                            )}
                          </p>
                          <p className="text-[11px] text-ink-secondary truncate">
                            <span className="font-mono">{r.registerNumber}</span> · {r.subtitle}
                          </p>
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <StatusBadge status={r.currentStatus} />
                        {r.markedByName && (
                          <span className="block text-[10px] text-ink-secondary mt-0.5">by {r.markedByName}</span>
                        )}
                      </div>
                    </div>

                    {isEdited && (
                      <p className="inline-flex items-center gap-1 text-[10px] font-semibold text-status-warning">
                        <Pencil className="h-2.5 w-2.5" /> Edited (unsaved)
                      </p>
                    )}

                    {isSelf ? (
                      <p className="text-xs text-ink-secondary italic bg-cream-off rounded-lg px-3 py-2 text-center border border-border-olive/60">
                        Cannot mark own attendance
                      </p>
                    ) : (
                      <div className={`grid gap-1.5 ${availableStatuses.length === 3 ? 'grid-cols-3' : 'grid-cols-3'}`}>
                        {availableStatuses.map((st) => {
                          const active = statuses[r.userId] === st;
                          const activeCls =
                            st === 'PRESENT'
                              ? 'bg-status-success text-white border-status-success'
                              : st === 'HALF_DAY'
                                ? 'bg-olive text-cream border-olive'
                                : st === 'LATE'
                                  ? 'bg-orange-600 text-white border-orange-600'
                                  : st === 'ABSENT'
                                    ? 'bg-status-error text-white border-status-error'
                                    : 'bg-status-warning text-white border-status-warning';
                          return (
                            <button
                              key={st}
                              type="button"
                              onClick={() => setStatuses((prev) => ({ ...prev, [r.userId]: st }))}
                              className={`w-full px-2 py-2 text-xs font-semibold transition-colors inline-flex items-center justify-center gap-1 rounded-lg border whitespace-nowrap ${
                                active ? activeCls : 'bg-cream-off/60 text-ink-secondary border-border-olive hover:bg-cream-off'
                              }`}
                            >
                              {active && <Check className="h-3 w-3 shrink-0" />}
                              <span>{ATTENDANCE_STATUS_LABELS[st]}</span>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Desktop Table View */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-border-olive text-[11px] font-bold uppercase tracking-wider text-ink-secondary bg-cream-off">
                    <th className="py-2.5 px-3">Member</th>
                    <th className="py-2.5 px-3">Course / Category</th>
                    <th className="py-2.5 px-3">Saved Status</th>
                    <th className="py-2.5 px-3">Mark Attendance</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-olive/50">
                  {roster.map((r) => {
                    const isSelf = Boolean(currentUserId && r.userId === currentUserId);
                    const isEdited = r.currentStatus !== 'NOT_MARKED' && statuses[r.userId] !== r.currentStatus;
                    return (
                    <tr key={r.userId} className={isSelf ? 'bg-cream-off/50' : isEdited ? 'bg-amber-50/40' : ''}>
                      <td className="py-3 px-3">
                        <div className="flex items-center gap-2.5">
                          <Avatar name={r.fullName} photoFileId={r.photoFileId} size="sm" />
                          <div>
                            <p className="font-semibold text-ink flex items-center gap-1.5">
                              {r.fullName}
                              {isSelf && (
                                <span className="rounded-full bg-olive-light px-2 py-0.5 text-[10px] font-semibold text-olive">
                                  You
                                </span>
                              )}
                            </p>
                            <p className="text-[11px] font-mono text-ink-secondary">{r.registerNumber}</p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-3 text-xs text-ink-secondary">{r.subtitle}</td>
                      <td className="py-3 px-3">
                        <StatusBadge status={r.currentStatus} />
                        {r.markedByName && (
                          <span className="block text-[10px] text-ink-secondary mt-0.5">by {r.markedByName}</span>
                        )}
                        {isEdited && (
                          <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-status-warning mt-0.5">
                            <Pencil className="h-2.5 w-2.5" /> Edited (unsaved)
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-3">
                        {isSelf ? (
                          <span className="text-xs text-ink-secondary italic">Cannot mark own attendance</span>
                        ) : (
                        <div className="inline-flex flex-nowrap rounded-lg border border-border-olive overflow-hidden">
                          {availableStatuses.map((st) => {
                            const active = statuses[r.userId] === st;
                            const activeCls =
                              st === 'PRESENT'
                                ? 'bg-status-success text-white'
                                : st === 'HALF_DAY'
                                  ? 'bg-olive text-cream'
                                  : st === 'LATE'
                                    ? 'bg-orange-600 text-white'
                                    : st === 'ABSENT'
                                      ? 'bg-status-error text-white'
                                      : 'bg-status-warning text-white';
                            return (
                              <button
                                key={st}
                                type="button"
                                onClick={() => setStatuses((prev) => ({ ...prev, [r.userId]: st }))}
                                className={`px-3 py-1.5 text-xs font-semibold transition-colors inline-flex items-center gap-1 whitespace-nowrap border-r last:border-r-0 border-border-olive/50 ${
                                  active ? activeCls : 'bg-white text-ink-secondary hover:bg-cream-off'
                                }`}
                              >
                                {active && <Check className="h-3 w-3" />}
                                {ATTENDANCE_STATUS_LABELS[st]}
                              </button>
                            );
                          })}
                        </div>
                        )}
                      </td>
                    </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}

        <div>
          <label className="dd-label">Correction Reason (Optional, logged when editing existing entries)</label>
          <input
            type="text"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="e.g. Medical leave approved"
            className="dd-input max-w-md text-xs"
          />
        </div>
      </div>

      {/* Full Saved Attendance List for Selected Date */}
      <DailyAttendanceList
        branches={branches}
        defaultBranchId={canSwitchBranch ? 'ALL' : branchId}
        canSwitchBranch={canSwitchBranch}
        isFounder={isFounder}
        dateOverride={date}
        refreshKey={reportRefreshKey}
        title="Full Attendance List"
      />

      {/* Audit Log */}
      {audits.length > 0 && (
        <div className="dd-card p-5">
          <h4 className="text-sm font-semibold text-olive mb-3">Recent Attendance Corrections</h4>
          <div className="space-y-2 text-xs">
            {audits.slice(0, 6).map((a) => (
              <div key={a.id} className="flex items-center justify-between gap-3 bg-cream-off px-3 py-2 rounded-lg border border-border-olive">
                <span>
                  <strong>{a.record.user.fullName}</strong> ({a.record.date}):{' '}
                  {ATTENDANCE_STATUS_LABELS[a.previousStatus] ?? a.previousStatus} →{' '}
                  <strong>{ATTENDANCE_STATUS_LABELS[a.newStatus] ?? a.newStatus}</strong>
                </span>
                <span className="text-ink-secondary">
                  by {a.changedBy.fullName} · {formatDateIST(a.createdAt)}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
