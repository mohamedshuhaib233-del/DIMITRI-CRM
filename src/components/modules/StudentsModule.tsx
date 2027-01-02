'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, BookOpen, CalendarCheck, Eye, GraduationCap, Search } from 'lucide-react';
import { Avatar } from '@/components/ui/Avatar';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { Modal } from '@/components/ui/Modal';
import { CourseProgressRing } from '@/components/ui/CourseProgressRing';
import { EmptyState } from '@/components/ui/EmptyState';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { COURSE_DURATION_LABELS, formatDateIST, formatINR, type CourseDuration } from '@/lib/constants';

interface StudentRow {
  id: string;
  userId: string;
  fullName: string;
  registerNumber: string | null;
  status: string;
  photoFileId: string | null;
  branch: { id: string; name: string };
  course: { id: string; name: string; code: string; duration: string };
  courseDuration: CourseDuration;
  todayAttendance: string;
  attendancePercentage: number;
  totalFee: number;
  paidFee: number;
  balanceFee: number;
  feeStatus: string;
}

interface StudentDetail {
  profile: {
    id: string;
    fullName: string;
    registerNumber: string | null;
    dateOfBirth: string | null;
    status: string;
    photoFileId: string | null;
    createdAt: string;
    branch: { name: string };
    course: { name: string; code: string };
    courseDuration: CourseDuration;
    courseStartDate: string;
    courseEndDate: string;
  };
  courseProgress: {
    totalDays: number;
    daysCompleted: number;
    daysRemaining: number;
    percentage: number;
    status: string;
  };
  attendance: {
    todayStatus: string;
    overall: { totalWorkingDays: number; present: number; absent: number; leave: number; percentage: number };
    records: Array<{ id: string; date: string; status: string }>;
  };
  fees: {
    admission: Array<{ id: string; title: string; totalAmount: number; paidAmount: number; balance: number; dueDate: string; status: string }>;
    monthly: Array<{ id: string; title: string; totalAmount: number; paidAmount: number; balance: number; dueDate: string; status: string }>;
    others: Array<{ id: string; title: string; totalAmount: number; paidAmount: number; balance: number; dueDate: string; status: string }>;
    totalFee: number;
    totalPaid: number;
    totalBalance: number;
  };
}

export function StudentsModule({
  branchIdFilter,
  initialCourseId,
  onMarkAttendance,
}: {
  branchIdFilter?: string;
  initialCourseId?: string | null;
  onMarkAttendance?: () => void;
}) {
  const [students, setStudents] = useState<StudentRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedCourseId, setSelectedCourseId] = useState<string | null>(initialCourseId ?? null);
  const [search, setSearch] = useState('');
  const [feeStatus, setFeeStatus] = useState('ALL');
  const [attendanceStatus, setAttendanceStatus] = useState('ALL');

  const [detailOpen, setDetailOpen] = useState(false);
  const [detail, setDetail] = useState<StudentDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  useEffect(() => {
    if (initialCourseId) setSelectedCourseId(initialCourseId);
  }, [initialCourseId]);

  const load = async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (branchIdFilter && branchIdFilter !== 'ALL') qs.set('branchId', branchIdFilter);
      const res = await fetch(`/api/students?${qs.toString()}`);
      const json = await res.json();
      if (json.ok) setStudents(json.data);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [branchIdFilter]);

  const courseGroups = useMemo(() => {
    const map = new Map<
      string,
      { courseId: string; courseName: string; courseCode: string; branchName: string; duration: string; total: number; active: number }
    >();
    for (const s of students) {
      const existing = map.get(s.course.id);
      if (existing) {
        existing.total += 1;
        if (s.status === 'ACTIVE') existing.active += 1;
      } else {
        map.set(s.course.id, {
          courseId: s.course.id,
          courseName: s.course.name,
          courseCode: s.course.code,
          branchName: s.branch.name,
          duration: s.course.duration,
          total: 1,
          active: s.status === 'ACTIVE' ? 1 : 0,
        });
      }
    }
    return Array.from(map.values());
  }, [students]);

  const filteredStudents = useMemo(() => {
    return students.filter((s) => {
      if (selectedCourseId && s.course.id !== selectedCourseId) return false;
      if (feeStatus !== 'ALL' && s.feeStatus !== feeStatus) return false;
      if (attendanceStatus !== 'ALL' && s.todayAttendance !== attendanceStatus) return false;
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        if (
          !s.fullName.toLowerCase().includes(q) &&
          !(s.registerNumber ?? '').toLowerCase().includes(q) &&
          !s.course.name.toLowerCase().includes(q)
        ) {
          return false;
        }
      }
      return true;
    });
  }, [students, selectedCourseId, feeStatus, attendanceStatus, search]);

  const openProfile = async (studentId: string) => {
    setDetailOpen(true);
    setDetailLoading(true);
    setDetail(null);
    try {
      const res = await fetch(`/api/students/${studentId}`);
      const json = await res.json();
      if (json.ok) setDetail(json.data);
    } finally {
      setDetailLoading(false);
    }
  };

  if (loading) return <LoadingSpinner label="Loading students..." />;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-olive">
            {selectedCourseId
              ? courseGroups.find((c) => c.courseId === selectedCourseId)?.courseName ?? 'Course Students'
              : 'Students — Grouped by Course'}
          </h2>
          <p className="text-xs text-ink-secondary">
            {selectedCourseId
              ? 'Viewing enrolled students for the selected course'
              : 'Select a course card to view its student roster, or search across all courses'}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {onMarkAttendance && (
            <button type="button" onClick={onMarkAttendance} className="dd-btn-primary text-xs py-2 px-4">
              <CalendarCheck className="h-4 w-4" /> Mark / Edit Student Attendance
            </button>
          )}
          {selectedCourseId && (
            <button type="button" onClick={() => setSelectedCourseId(null)} className="dd-btn-secondary text-xs">
              <ArrowLeft className="h-3.5 w-3.5" /> Back to Course Cards
            </button>
          )}
        </div>
      </div>

      {/* Course Cards (shown when no course is drilled into) */}
      {!selectedCourseId && (
        <>
          {courseGroups.length === 0 ? (
            <EmptyState
              icon={GraduationCap}
              title="No students enrolled yet"
              description="Students who sign up for courses in this branch will automatically appear here."
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {courseGroups.map((cg) => (
                <div key={cg.courseId} className="dd-card p-5 flex flex-col justify-between gap-4 hover:shadow-card-hover">
                  <div>
                    <span className="text-[11px] font-bold uppercase tracking-wider text-ink-secondary">
                      {cg.branchName} · {cg.courseCode}
                    </span>
                    <h3 className="text-base font-bold text-olive mt-0.5 flex items-center gap-2">
                      <BookOpen className="h-4 w-4 shrink-0" />
                      {cg.courseName}
                    </h3>
                    <div className="mt-3 grid grid-cols-3 gap-2 text-xs bg-cream-off rounded-xl p-3 border border-border-olive">
                      <div>
                        <span className="text-ink-secondary block">Total</span>
                        <span className="font-bold text-ink">{cg.total}</span>
                      </div>
                      <div>
                        <span className="text-ink-secondary block">Active</span>
                        <span className="font-bold text-status-success">{cg.active}</span>
                      </div>
                      <div>
                        <span className="text-ink-secondary block">Duration</span>
                        <span className="font-bold text-ink">
                          {COURSE_DURATION_LABELS[cg.duration as CourseDuration] ?? cg.duration}
                        </span>
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedCourseId(cg.courseId)}
                    className="dd-btn-primary w-full py-2 text-xs"
                  >
                    View Students ({cg.total})
                  </button>
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {/* Search & Filters + Student Table */}
      {(selectedCourseId || students.length > 0) && (
        <div className="dd-card p-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <div className="sm:col-span-2 relative">
              <Search className="h-4 w-4 text-ink-secondary absolute left-3.5 top-3" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by student name, register number, or course..."
                className="dd-input pl-10"
              />
            </div>
            <select value={feeStatus} onChange={(e) => setFeeStatus(e.target.value)} className="dd-input">
              <option value="ALL">All Fee Statuses</option>
              <option value="PAID">Paid</option>
              <option value="PENDING">Pending</option>
              <option value="OVERDUE">Overdue</option>
            </select>
            <select
              value={attendanceStatus}
              onChange={(e) => setAttendanceStatus(e.target.value)}
              className="dd-input"
            >
              <option value="ALL">All Today Attendance</option>
              <option value="PRESENT">Present</option>
              <option value="ABSENT">Absent</option>
              <option value="LEAVE">Leave</option>
              <option value="NOT_MARKED">Not Marked</option>
            </select>
          </div>

          {/* Mobile Single-Frame Card View */}
          <div className="md:hidden space-y-2.5">
            {filteredStudents.map((s) => (
              <div key={s.id} className="rounded-xl border border-border-olive bg-cream-off/40 p-3 space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Avatar name={s.fullName} photoFileId={s.photoFileId} size="sm" />
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-ink truncate">{s.fullName}</p>
                      <p className="text-[11px] font-mono text-ink-secondary truncate">{s.registerNumber}</p>
                    </div>
                  </div>
                  <StatusBadge status={s.todayAttendance} />
                </div>
                <p className="text-xs text-ink-secondary">
                  {s.course.name} · <strong className="text-ink">{s.branch.name}</strong>
                </p>
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="text-ink-secondary">Attendance: <strong className="text-olive">{s.attendancePercentage}%</strong></span>
                  <div className="flex items-center gap-1.5">
                    <StatusBadge status={s.feeStatus} />
                    {s.balanceFee > 0 && <span className="text-[11px] text-ink-secondary">Bal {formatINR(s.balanceFee)}</span>}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => openProfile(s.id)}
                  className="dd-btn-secondary w-full py-2 text-xs"
                >
                  <Eye className="h-3.5 w-3.5" /> View Profile
                </button>
              </div>
            ))}
            {filteredStudents.length === 0 && (
              <p className="py-6 text-center text-xs text-ink-secondary">No matching students found.</p>
            )}
          </div>

          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-border-olive text-[11px] font-bold uppercase tracking-wider text-ink-secondary bg-cream-off">
                  <th className="py-3 px-3">Student</th>
                  <th className="py-3 px-3">Register No</th>
                  <th className="py-3 px-3">Course</th>
                  <th className="py-3 px-3">Branch</th>
                  <th className="py-3 px-3">Attendance</th>
                  <th className="py-3 px-3">Fee Status</th>
                  <th className="py-3 px-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-olive/60">
                {filteredStudents.map((s) => (
                  <tr key={s.id} className="hover:bg-cream-off/60">
                    <td className="py-3 px-3">
                      <div className="flex items-center gap-2.5">
                        <Avatar name={s.fullName} photoFileId={s.photoFileId} size="sm" />
                        <span className="font-semibold text-ink">{s.fullName}</span>
                      </div>
                    </td>
                    <td className="py-3 px-3 font-mono text-xs text-ink-secondary">{s.registerNumber}</td>
                    <td className="py-3 px-3 text-xs">{s.course.name}</td>
                    <td className="py-3 px-3 text-xs">{s.branch.name}</td>
                    <td className="py-3 px-3">
                      <div className="flex items-center gap-2">
                        <StatusBadge status={s.todayAttendance} />
                        <span className="text-[11px] text-ink-secondary">({s.attendancePercentage}%)</span>
                      </div>
                    </td>
                    <td className="py-3 px-3">
                      <div className="flex items-center gap-2">
                        <StatusBadge status={s.feeStatus} />
                        {s.balanceFee > 0 && (
                          <span className="text-[11px] text-ink-secondary">Bal {formatINR(s.balanceFee)}</span>
                        )}
                      </div>
                    </td>
                    <td className="py-3 px-3 text-right">
                      <button
                        type="button"
                        onClick={() => openProfile(s.id)}
                        className="dd-btn-secondary py-1.5 px-3 text-xs"
                      >
                        <Eye className="h-3.5 w-3.5" /> View Profile
                      </button>
                    </td>
                  </tr>
                ))}
                {filteredStudents.length === 0 && (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-xs text-ink-secondary">
                      No matching students found.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Full Student Profile Modal */}
      <Modal
        open={detailOpen}
        onClose={() => setDetailOpen(false)}
        title={detail?.profile.fullName ?? 'Student Profile'}
        subtitle={detail ? `${detail.profile.registerNumber} · ${detail.profile.branch.name} Branch` : undefined}
        size="xl"
      >
        {detailLoading || !detail ? (
          <LoadingSpinner label="Loading student profile..." />
        ) : (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 bg-cream-off p-4 rounded-xl border border-border-olive">
              <div className="flex items-center gap-4">
                <Avatar name={detail.profile.fullName} photoFileId={detail.profile.photoFileId} size="lg" />
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-lg font-bold text-olive">{detail.profile.fullName}</h3>
                    <StatusBadge status={detail.profile.status} />
                  </div>
                  <p className="text-xs text-ink-secondary mt-0.5">
                    {detail.profile.course.name} ({COURSE_DURATION_LABELS[detail.profile.courseDuration]})
                  </p>
                  <p className="text-xs text-ink-secondary">
                    DOB: {formatDateIST(detail.profile.dateOfBirth)} · Start: {formatDateIST(detail.profile.courseStartDate)} · End: {formatDateIST(detail.profile.courseEndDate)}
                  </p>
                </div>
              </div>
              <CourseProgressRing percentage={detail.courseProgress.percentage} size={110} strokeWidth={10} statusLabel={detail.courseProgress.status} />
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div className="dd-card p-3">
                <span className="text-ink-secondary block">Attendance Rate</span>
                <span className="text-lg font-bold text-olive">{detail.attendance.overall.percentage}%</span>
              </div>
              <div className="dd-card p-3">
                <span className="text-ink-secondary block">Total Fee</span>
                <span className="text-lg font-bold text-ink">{formatINR(detail.fees.totalFee)}</span>
              </div>
              <div className="dd-card p-3">
                <span className="text-ink-secondary block">Total Paid</span>
                <span className="text-lg font-bold text-status-success">{formatINR(detail.fees.totalPaid)}</span>
              </div>
              <div className="dd-card p-3">
                <span className="text-ink-secondary block">Outstanding</span>
                <span className="text-lg font-bold text-status-warning">{formatINR(detail.fees.totalBalance)}</span>
              </div>
            </div>

            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider text-olive mb-2">Fee Schedule</h4>
              <div className="overflow-x-auto border border-border-olive rounded-xl">
                <table className="w-full text-left text-xs">
                  <thead className="bg-cream-off border-b border-border-olive text-ink-secondary">
                    <tr>
                      <th className="py-2 px-3">Title</th>
                      <th className="py-2 px-3">Total</th>
                      <th className="py-2 px-3">Paid</th>
                      <th className="py-2 px-3">Balance</th>
                      <th className="py-2 px-3">Due Date</th>
                      <th className="py-2 px-3">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border-olive/50">
                    {[...detail.fees.admission, ...detail.fees.monthly, ...detail.fees.others].map((f) => (
                      <tr key={f.id}>
                        <td className="py-2 px-3 font-medium">{f.title}</td>
                        <td className="py-2 px-3">{formatINR(f.totalAmount)}</td>
                        <td className="py-2 px-3 text-status-success">{formatINR(f.paidAmount)}</td>
                        <td className="py-2 px-3 font-semibold">{formatINR(f.balance)}</td>
                        <td className="py-2 px-3">{formatDateIST(f.dueDate)}</td>
                        <td className="py-2 px-3"><StatusBadge status={f.status} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
