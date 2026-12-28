'use client';

import React, { useEffect, useState } from 'react';
import { BookOpen, Plus, Users, Edit3 } from 'lucide-react';
import { Modal } from '@/components/ui/Modal';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { EmptyState } from '@/components/ui/EmptyState';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import {
  computeSuggestedEndDate,
  COURSE_DURATION_LABELS,
  COURSE_DURATIONS,
  formatDateInput,
  formatDateIST,
  formatINR,
  type CourseDuration,
} from '@/lib/constants';

interface Branch {
  id: string;
  name: string;
}

interface CourseItem {
  id: string;
  name: string;
  code: string;
  branchId: string;
  branch: { id: string; name: string };
  duration: CourseDuration;
  startDate: string;
  endDate: string;
  admissionFee: number;
  monthlyFee: number;
  otherFee: number;
  description: string | null;
  status: string;
  activeStudents: number;
  _count: { students: number };
}

export function CoursesModule({
  branchIdFilter,
  branches,
  canManage,
  onViewCourseStudents,
}: {
  branchIdFilter?: string;
  branches: Branch[];
  canManage: boolean;
  onViewCourseStudents?: (courseId: string) => void;
}) {
  const [courses, setCourses] = useState<CourseItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<CourseItem | null>(null);
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  // Form fields
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [branchId, setBranchId] = useState('');
  const [duration, setDuration] = useState<CourseDuration>('1_YEAR');
  const [startDate, setStartDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [endDate, setEndDate] = useState(() => computeSuggestedEndDate(new Date().toISOString().slice(0, 10), '1_YEAR'));
  const [admissionFee, setAdmissionFee] = useState('10000');
  const [monthlyFee, setMonthlyFee] = useState('4500');
  const [otherFee, setOtherFee] = useState('2000');
  const [description, setDescription] = useState('');
  const [status, setStatus] = useState('ACTIVE');

  const load = async () => {
    setLoading(true);
    try {
      const qs = branchIdFilter && branchIdFilter !== 'ALL' ? `?branchId=${encodeURIComponent(branchIdFilter)}` : '';
      const res = await fetch(`/api/courses${qs}`);
      const json = await res.json();
      if (json.ok) setCourses(json.data);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [branchIdFilter]);

  const openCreate = () => {
    setEditing(null);
    setName('');
    setCode('');
    setBranchId(branchIdFilter && branchIdFilter !== 'ALL' ? branchIdFilter : branches[0]?.id ?? '');
    setDuration('1_YEAR');
    const today = new Date().toISOString().slice(0, 10);
    setStartDate(today);
    setEndDate(computeSuggestedEndDate(today, '1_YEAR'));
    setAdmissionFee('10000');
    setMonthlyFee('4500');
    setOtherFee('2000');
    setDescription('');
    setStatus('ACTIVE');
    setErr(null);
    setModalOpen(true);
  };

  const openEdit = (c: CourseItem) => {
    setEditing(c);
    setName(c.name);
    setCode(c.code);
    setBranchId(c.branchId);
    setDuration(c.duration);
    setStartDate(formatDateInput(c.startDate));
    setEndDate(formatDateInput(c.endDate));
    setAdmissionFee(String(c.admissionFee));
    setMonthlyFee(String(c.monthlyFee));
    setOtherFee(String(c.otherFee));
    setDescription(c.description ?? '');
    setStatus(c.status);
    setErr(null);
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setErr(null);
    try {
      const url = editing ? `/api/courses/${editing.id}` : '/api/courses';
      const method = editing ? 'PATCH' : 'POST';
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name,
          code,
          branchId,
          duration,
          startDate,
          endDate,
          admissionFee: Number(admissionFee),
          monthlyFee: Number(monthlyFee),
          otherFee: Number(otherFee),
          description,
          status,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) throw new Error(json.error || 'Failed to save course.');
      setModalOpen(false);
      load();
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Failed to save course.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <LoadingSpinner label="Loading courses..." />;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-olive">Course Management</h2>
          <p className="text-xs text-ink-secondary">
            Manage branch courses, fee structures, and active student rosters
          </p>
        </div>
        {canManage && (
          <button type="button" onClick={openCreate} className="dd-btn-primary">
            <Plus className="h-4 w-4" /> Add Course
          </button>
        )}
      </div>

      {courses.length === 0 ? (
        <EmptyState
          icon={BookOpen}
          title="No courses found"
          description="Create a course so students can enroll and link their fee schedule."
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {courses.map((c) => (
            <div key={c.id} className="dd-card p-5 flex flex-col justify-between gap-4">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="text-[11px] font-bold uppercase tracking-wider text-ink-secondary">
                      {c.branch.name} · {c.code}
                    </span>
                    <h3 className="text-base font-bold text-olive mt-0.5">{c.name}</h3>
                  </div>
                  <StatusBadge status={c.status} />
                </div>

                <div className="mt-3 grid grid-cols-2 gap-2 text-xs bg-cream-off rounded-xl p-3 border border-border-olive">
                  <div>
                    <span className="text-ink-secondary block">Duration</span>
                    <span className="font-semibold text-ink">{COURSE_DURATION_LABELS[c.duration]}</span>
                  </div>
                  <div>
                    <span className="text-ink-secondary block">Students</span>
                    <span className="font-semibold text-ink">
                      {c.activeStudents} active / {c._count.students} total
                    </span>
                  </div>
                  <div>
                    <span className="text-ink-secondary block">Start</span>
                    <span className="font-semibold text-ink">{formatDateIST(c.startDate)}</span>
                  </div>
                  <div>
                    <span className="text-ink-secondary block">End</span>
                    <span className="font-semibold text-ink">{formatDateIST(c.endDate)}</span>
                  </div>
                </div>

                <div className="mt-3 flex items-center justify-between text-xs text-ink-secondary">
                  <span>Adm: <strong className="text-ink">{formatINR(c.admissionFee)}</strong></span>
                  <span>Monthly: <strong className="text-ink">{formatINR(c.monthlyFee)}</strong></span>
                  <span>Other: <strong className="text-ink">{formatINR(c.otherFee)}</strong></span>
                </div>
              </div>

              <div className="flex items-center gap-2 pt-2 border-t border-border-olive">
                {onViewCourseStudents && (
                  <button
                    type="button"
                    onClick={() => onViewCourseStudents(c.id)}
                    className="dd-btn-secondary flex-1 py-2 text-xs"
                  >
                    <Users className="h-3.5 w-3.5" /> View Students
                  </button>
                )}
                {canManage && (
                  <button
                    type="button"
                    onClick={() => openEdit(c)}
                    className="dd-btn-ghost text-xs border border-border-olive"
                  >
                    <Edit3 className="h-3.5 w-3.5" /> Edit
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Course' : 'Create New Course'}
        size="lg"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="dd-label">Course Name *</label>
              <input type="text" value={name} onChange={(e) => setName(e.target.value)} required className="dd-input" />
            </div>
            <div>
              <label className="dd-label">Course Code *</label>
              <input
                type="text"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                required
                disabled={Boolean(editing)}
                className="dd-input uppercase"
              />
            </div>
            <div>
              <label className="dd-label">Branch *</label>
              <select
                value={branchId}
                onChange={(e) => setBranchId(e.target.value)}
                required
                disabled={Boolean(editing)}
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
              <label className="dd-label">Duration *</label>
              <select
                value={duration}
                onChange={(e) => {
                  const d = e.target.value as CourseDuration;
                  setDuration(d);
                  setEndDate(computeSuggestedEndDate(startDate, d));
                }}
                className="dd-input"
              >
                {COURSE_DURATIONS.map((d) => (
                  <option key={d} value={d}>
                    {COURSE_DURATION_LABELS[d]}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="dd-label">Course Status</label>
              <select value={status} onChange={(e) => setStatus(e.target.value)} className="dd-input">
                <option value="ACTIVE">Active</option>
                <option value="COMPLETED">Completed</option>
                <option value="INACTIVE">Inactive</option>
              </select>
            </div>
            <div>
              <label className="dd-label">Start Date *</label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => {
                  setStartDate(e.target.value);
                  setEndDate(computeSuggestedEndDate(e.target.value, duration));
                }}
                required
                className="dd-input"
              />
            </div>
            <div>
              <label className="dd-label">End Date *</label>
              <input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} required className="dd-input" />
            </div>
            <div>
              <label className="dd-label">Admission Fee (₹) *</label>
              <input type="number" min="0" value={admissionFee} onChange={(e) => setAdmissionFee(e.target.value)} required className="dd-input" />
            </div>
            <div>
              <label className="dd-label">Monthly Fee (₹) *</label>
              <input type="number" min="0" value={monthlyFee} onChange={(e) => setMonthlyFee(e.target.value)} required className="dd-input" />
            </div>
            <div>
              <label className="dd-label">Other Fee (₹)</label>
              <input type="number" min="0" value={otherFee} onChange={(e) => setOtherFee(e.target.value)} className="dd-input" />
            </div>
            <div className="sm:col-span-2">
              <label className="dd-label">Description</label>
              <textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={2} className="dd-input" />
            </div>
          </div>

          {err && <p className="text-xs font-semibold text-status-error">{err}</p>}

          <div className="flex justify-end gap-3 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="dd-btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="dd-btn-primary">
              {saving ? 'Saving...' : editing ? 'Update Course' : 'Create Course'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
