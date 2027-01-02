'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Banknote,
  Bell,
  BookOpen,
  Briefcase,
  CalendarCheck,
  CheckCircle2,
  CreditCard,
  FileText,
  GraduationCap,
  LayoutDashboard,
  Settings,
  User as UserIcon,
} from 'lucide-react';
import { AppShell, type ClientUser, type NavItem } from '@/components/layout/AppShell';
import { Avatar } from '@/components/ui/Avatar';
import { StatCard } from '@/components/ui/StatCard';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { AttendanceCalendar } from '@/components/ui/AttendanceCalendar';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { NotificationsPanel } from '@/components/shared/NotificationsPanel';
import { ProfileSettingsView } from '@/components/shared/ProfileSettingsView';
import { StudentsModule } from '@/components/modules/StudentsModule';
import { StaffsModule } from '@/components/modules/StaffsModule';
import { AttendanceModule } from '@/components/modules/AttendanceModule';
import { FeeManagementModule } from '@/components/modules/FeeManagementModule';
import { SalaryManagementModule } from '@/components/modules/SalaryManagementModule';
import { AccountBookModule } from '@/components/modules/AccountBookModule';
import {
  ATTENDANCE_STATUS_LABELS,
  formatDateIST,
  formatINR,
  getNowISTParts,
  STAFF_CATEGORY_LABELS,
  type StaffCategory,
} from '@/lib/constants';

export default function StaffDashboardPage() {
  const router = useRouter();
  const now = getNowISTParts();
  const [user, setUser] = useState<ClientUser | null>(null);
  const [branches, setBranches] = useState<Array<{ id: string; name: string }>>([]);
  const [data, setData] = useState<any>(null);
  const [branchStudents, setBranchStudents] = useState<any[]>([]);
  const [branchStaff, setBranchStaff] = useState<any[]>([]);
  const [attEntryRole, setAttEntryRole] = useState<'STUDENT' | 'STAFF'>('STUDENT');
  const [attEntryKey, setAttEntryKey] = useState(0);
  const [accountBookSection, setAccountBookSection] = useState('ALL');
  const [accountBookKey, setAccountBookKey] = useState(0);
  const [activeTab, setActiveTab] = useState('dashboard');

  const openAccountBookSection = (sec: string) => {
    setAccountBookSection(sec);
    setAccountBookKey((k) => k + 1);
    setActiveTab('account-book');
  };
  const [salaryYear, setSalaryYear] = useState(now.year);
  const [attYear, setAttYear] = useState(now.year);
  const [attMonth, setAttMonth] = useState(now.month);
  const [loading, setLoading] = useState(true);

  const openAttendanceEntry = (role: 'STUDENT' | 'STAFF') => {
    setAttEntryRole(role);
    setAttEntryKey((k) => k + 1);
    setActiveTab('att-entry');
  };

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const sp = new URLSearchParams(window.location.search);
    const tab = sp.get('tab');
    if (tab) setActiveTab(tab);
    const role = sp.get('role');
    if (role === 'STAFF' || role === 'STUDENT') setAttEntryRole(role);
  }, []);

  const loadAll = async (sYear = salaryYear, aYear = attYear, aMonth = attMonth) => {
    try {
      // Sequential fetches avoid Supabase pooler connection_limit=1 contention
      const sRes = await fetch('/api/auth/session');
      const sJson = await sRes.json();
      if (!sJson.ok || !sJson.data.user) {
        router.push('/login');
        return;
      }
      if (sJson.data.user.role !== 'STAFF') {
        router.push('/dashboard');
        return;
      }
      setUser(sJson.data.user);

      const bRes = await fetch('/api/branches');
      const bJson = await bRes.json();
      if (bJson.ok) setBranches(bJson.data);

      const userPerms = new Set(sJson.data.user.permissions ?? []);
      const dRes = await fetch(`/api/dashboard/staff?year=${sYear}&attYear=${aYear}&month=${aMonth}`);
      const dJson = await dRes.json();
      if (dJson.ok) setData(dJson.data);

      const stRes = await fetch('/api/students');
      if (stRes.ok) {
        const stJson = await stRes.json();
        if (stJson.ok) setBranchStudents(stJson.data);
      }

      if (userPerms.has('VIEW_STAFF')) {
        const sfRes = await fetch('/api/staff');
        if (sfRes.ok) {
          const sfJson = await sfRes.json();
          if (sfJson.ok) setBranchStaff(sfJson.data);
        }
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  if (loading || !user || !data) {
    return (
      <div className="min-h-screen bg-cream-off flex items-center justify-center">
        <LoadingSpinner label="Loading Staff Dashboard..." />
      </div>
    );
  }

  const perms = new Set(user.permissions);
  const isAdminStaff = data.profile.category === 'ADMINISTRATION';
  const isAccountingStaff = data.profile.category === 'ACCOUNTING';
  const navItems: NavItem[] = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'profile', label: 'My Profile', icon: UserIcon },
    ...(!isAccountingStaff ? [{ id: 'attendance', label: 'My Attendance', icon: CalendarCheck }] : []),
    { id: 'salary', label: 'My Salary', icon: Banknote },
    ...(perms.has('VIEW_SALARIES') && isAccountingStaff ? [{ id: 'salaries', label: 'Staff Salaries', icon: Banknote }] : []),
    ...(perms.has('VIEW_FEES') ? [{ id: 'fees', label: perms.has('MANAGE_FEES') ? 'Fee Collection' : 'Student Fees', icon: CreditCard }] : []),
    ...(perms.has('VIEW_ACCOUNT_BOOK') ? [{ id: 'account-book', label: 'Account Book', icon: BookOpen }] : []),
    ...(perms.has('VIEW_STUDENTS') ? [{ id: 'students', label: 'Students', icon: GraduationCap }] : []),
    ...(perms.has('VIEW_STAFF') && isAdminStaff ? [{ id: 'staffs', label: 'Staffs', icon: Briefcase }] : []),
    ...(perms.has('MANAGE_ATTENDANCE') && !isAccountingStaff
      ? [{ id: 'att-entry', label: isAdminStaff ? 'Attendance Management' : 'Student Attendance', icon: CalendarCheck }]
      : []),
    ...(perms.has('VIEW_REPORTS') && !perms.has('VIEW_ACCOUNT_BOOK') ? [{ id: 'reports', label: 'Reports', icon: FileText }] : []),
    { id: 'notifications', label: 'Notifications', icon: Bell },
    { id: 'settings', label: 'Settings', icon: Settings },
  ];

  const catLabel = STAFF_CATEGORY_LABELS[(data.profile.category as StaffCategory) ?? 'TEACHING'] ?? data.profile.category;

  return (
    <AppShell
      user={user}
      navItems={navItems}
      activeTab={activeTab}
      onSelectTab={setActiveTab}
      title={`${catLabel} Staff Portal · ${data.profile.branch?.name ?? ''}`}
    >
      {activeTab === 'dashboard' && (
        <div className="space-y-6">
          <div className="dd-card p-6 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6">
            <div className="flex flex-col sm:flex-row items-start sm:items-center gap-5 min-w-0">
              <Avatar name={data.profile.fullName} photoFileId={data.profile.photoFileId} size="xl" />
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="font-serif text-2xl font-bold text-olive truncate">{data.profile.fullName}</h1>
                  <StatusBadge status={data.profile.status} />
                </div>
                <p className="text-xs font-mono text-ink-secondary mt-0.5">
                  Reg No: {data.profile.registerNumber} · {catLabel} Category · {data.profile.branch?.name} Branch
                </p>
                <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-ink-secondary">
                  <span>
                    Role: <strong className="text-ink">{data.profile.designation ?? `${catLabel} Staff`}</strong>
                  </span>
                  <span>
                    DOB: <strong className="text-ink">{formatDateIST(data.profile.dateOfBirth)}</strong>
                  </span>
                  <span>
                    Joined: <strong className="text-ink">{formatDateIST(data.profile.createdAt)}</strong>
                  </span>
                </div>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-3 shrink-0">
              {!isAccountingStaff && (
                <div className="bg-cream-off border border-border-olive rounded-xl px-5 py-3 text-center">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-ink-secondary block mb-1">Today&apos;s Attendance</span>
                  <StatusBadge status={data.attendance.todayStatus} showIcon />
                </div>
              )}
              <button
                type="button"
                onClick={() => setActiveTab('profile')}
                className="dd-btn-secondary text-xs py-2.5 px-4"
              >
                <UserIcon className="h-3.5 w-3.5" /> View Profile
              </button>
            </div>
          </div>

          {isAccountingStaff ? (
            <>
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
                <StatCard
                  label="Staff Salaries"
                  value="Manage"
                  subtitle="View, edit & pay salaries"
                  icon={Banknote}
                  tone="olive"
                  onClick={() => setActiveTab('salaries')}
                />
                <StatCard
                  label="Account Book"
                  value="Open Ledger"
                  subtitle={`${data.profile.branch?.name ?? ''} Branch`}
                  icon={BookOpen}
                  tone="success"
                  onClick={() => openAccountBookSection('ALL')}
                />
                <StatCard
                  label="Fee Collection"
                  value="Fees"
                  subtitle="Student payments & receipts"
                  icon={CreditCard}
                  onClick={() => setActiveTab('fees')}
                />
                <StatCard
                  label="Branch Students"
                  value={branchStudents.length}
                  subtitle={`${data.profile.branch?.name ?? ''} Branch`}
                  icon={GraduationCap}
                  onClick={() => setActiveTab('students')}
                />
              </div>

              <div className="dd-card p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-cream-off">
                <div>
                  <h3 className="text-sm font-bold text-olive flex items-center gap-2">
                    <BookOpen className="h-4 w-4" />
                    Account Book &amp; Salaries — {data.profile.branch?.name} Branch
                  </h3>
                  <p className="text-xs text-ink-secondary mt-0.5">
                    Manage staff salaries, student fee collections, general &amp; maintenance expenses, and other transactions
                  </p>
                </div>
                <div className="grid grid-cols-2 sm:flex sm:flex-wrap gap-2 shrink-0">
                  <button type="button" onClick={() => setActiveTab('salaries')} className="dd-btn-primary text-xs py-2 px-3.5">
                    <Banknote className="h-3.5 w-3.5" /> Staff Salaries
                  </button>
                  <button type="button" onClick={() => openAccountBookSection('ALL')} className="dd-btn-secondary text-xs py-2 px-3.5">
                    <BookOpen className="h-3.5 w-3.5" /> Account Book
                  </button>
                  <button type="button" onClick={() => openAccountBookSection('OTHER_EXPENSE')} className="dd-btn-secondary text-xs py-2 px-3.5">
                    <FileText className="h-3.5 w-3.5" /> Others
                  </button>
                  <button type="button" onClick={() => setActiveTab('fees')} className="dd-btn-secondary text-xs py-2 px-3.5">
                    <CreditCard className="h-3.5 w-3.5" /> Fee Collection
                  </button>
                </div>
              </div>
            </>
          ) : (
            <div className={`grid grid-cols-1 sm:grid-cols-2 ${isAdminStaff && perms.has('VIEW_STAFF') ? 'lg:grid-cols-5' : 'lg:grid-cols-4'} gap-4`}>
              <StatCard
                label="Attendance Rate"
                value={`${data.attendance.overall.percentage}%`}
                subtitle={`${data.attendance.overall.present} present · ${data.attendance.overall.halfDay ?? 0} half day · ${data.attendance.overall.late ?? 0} late`}
                icon={CalendarCheck}
                tone="success"
              />
              <StatCard label="Leave Days" value={data.attendance.overall.leave} icon={CalendarCheck} tone="warning" />
              <StatCard
                label="Current Month Salary"
                value={data.salary.months.find((m: any) => m.month === now.month)?.status ?? 'PENDING'}
                icon={Banknote}
                onClick={() => setActiveTab('salary')}
              />
              <StatCard
                label="Branch Students"
                value={branchStudents.length}
                subtitle={`${data.profile.branch?.name ?? ''} Branch`}
                icon={GraduationCap}
                onClick={() => setActiveTab('students')}
              />
              {isAdminStaff && perms.has('VIEW_STAFF') && (
                <StatCard
                  label="Branch Staff"
                  value={branchStaff.length}
                  subtitle={`${data.profile.branch?.name ?? ''} Branch`}
                  icon={Briefcase}
                  onClick={() => setActiveTab('staffs')}
                />
              )}
            </div>
          )}

          {isAdminStaff && perms.has('MANAGE_ATTENDANCE') && (
            <div className="dd-card p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-cream-off">
              <div>
                <h3 className="text-sm font-bold text-olive flex items-center gap-2">
                  <CalendarCheck className="h-4 w-4" />
                  Mark &amp; Edit Attendance — {data.profile.branch?.name} Branch
                </h3>
                <p className="text-xs text-ink-secondary mt-0.5">
                  Mark or edit daily attendance for both Students and Staff in your branch
                </p>
              </div>
              <div className="flex flex-wrap gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => openAttendanceEntry('STUDENT')}
                  className="dd-btn-primary text-xs py-2 px-4"
                >
                  <GraduationCap className="h-3.5 w-3.5" /> Student Attendance
                </button>
                <button
                  type="button"
                  onClick={() => openAttendanceEntry('STAFF')}
                  className="dd-btn-secondary text-xs py-2 px-4"
                >
                  <Briefcase className="h-3.5 w-3.5" /> Staff Attendance
                </button>
                {perms.has('VIEW_FEES') && (
                  <button
                    type="button"
                    onClick={() => setActiveTab('fees')}
                    className="dd-btn-secondary text-xs py-2 px-4"
                  >
                    <CreditCard className="h-3.5 w-3.5" /> Student Fees
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Live Students List on Staff Home Page */}
          <div className="dd-card overflow-hidden">
            <div className="px-5 py-4 bg-cream-off border-b border-border-olive flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-olive flex items-center gap-2">
                  <GraduationCap className="h-4 w-4" />
                  Students List — {data.profile.branch?.name} Branch ({branchStudents.length})
                </h2>
                <p className="text-xs text-ink-secondary">
                  {isAccountingStaff ? 'View student course and fee status' : 'View student course, attendance, and fee status'}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                {isAdminStaff && perms.has('MANAGE_ATTENDANCE') && (
                  <button
                    type="button"
                    onClick={() => openAttendanceEntry('STUDENT')}
                    className="dd-btn-primary text-xs py-1.5 px-3"
                  >
                    Mark / Edit Attendance
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setActiveTab('students')}
                  className="dd-btn-secondary text-xs py-1.5 px-3"
                >
                  Open Full Students View
                </button>
              </div>
            </div>
            {/* Mobile Single-Frame Cards */}
            <div className="md:hidden divide-y divide-border-olive/60">
              {branchStudents.map((s) => (
                <div key={s.id} className="p-3.5 space-y-2 bg-white">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Avatar name={s.fullName} photoFileId={s.photoFileId} size="sm" />
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-ink truncate">{s.fullName}</p>
                        <p className="text-[11px] font-mono text-ink-secondary truncate">{s.registerNumber}</p>
                      </div>
                    </div>
                    {!isAccountingStaff && <StatusBadge status={s.todayAttendance} />}
                  </div>
                  <p className="text-xs text-ink-secondary">{s.course?.name}</p>
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-1.5">
                      <StatusBadge status={s.feeStatus} />
                      {s.balanceFee > 0 && <span className="text-[11px] text-ink-secondary">Bal {formatINR(s.balanceFee)}</span>}
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveTab('students')}
                      className="dd-btn-secondary py-1.5 px-3 text-xs"
                    >
                      Details
                    </button>
                  </div>
                </div>
              ))}
              {branchStudents.length === 0 && (
                <p className="py-8 text-center text-xs text-ink-secondary">No students enrolled in this branch yet.</p>
              )}
            </div>

            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left text-xs sm:text-sm">
                <thead>
                  <tr className="border-b border-border-olive text-[11px] font-bold uppercase tracking-wider text-ink-secondary bg-cream-off/50">
                    <th className="py-3 px-4">Student</th>
                    <th className="py-3 px-3">Register No</th>
                    <th className="py-3 px-3">Course</th>
                    {!isAccountingStaff && <th className="py-3 px-3">Attendance</th>}
                    <th className="py-3 px-3">Fee Status</th>
                    <th className="py-3 px-4 text-right">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-olive/50">
                  {branchStudents.map((s) => (
                    <tr key={s.id} className="hover:bg-cream-off/60">
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2.5">
                          <Avatar name={s.fullName} photoFileId={s.photoFileId} size="sm" />
                          <span className="font-semibold text-ink">{s.fullName}</span>
                        </div>
                      </td>
                      <td className="py-3 px-3 font-mono text-xs text-ink-secondary">{s.registerNumber}</td>
                      <td className="py-3 px-3 text-xs">{s.course?.name}</td>
                      {!isAccountingStaff && (
                        <td className="py-3 px-3">
                          <div className="flex items-center gap-1.5">
                            <StatusBadge status={s.todayAttendance} />
                            <span className="text-[11px] text-ink-secondary">({s.attendancePercentage}%)</span>
                          </div>
                        </td>
                      )}
                      <td className="py-3 px-3">
                        <div className="flex items-center gap-1.5">
                          <StatusBadge status={s.feeStatus} />
                          {s.balanceFee > 0 && (
                            <span className="text-[11px] text-ink-secondary">Bal {formatINR(s.balanceFee)}</span>
                          )}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => setActiveTab('students')}
                          className="dd-btn-secondary py-1.5 px-3 text-xs"
                        >
                          View Details
                        </button>
                      </td>
                    </tr>
                  ))}
                  {branchStudents.length === 0 && (
                    <tr>
                      <td colSpan={6} className="py-8 text-center text-xs text-ink-secondary">
                        No students enrolled in this branch yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {isAdminStaff && perms.has('VIEW_STAFF') && (
            <div className="dd-card overflow-hidden">
              <div className="px-5 py-4 bg-cream-off border-b border-border-olive flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-bold text-olive flex items-center gap-2">
                    <Briefcase className="h-4 w-4" />
                    Staff List — {data.profile.branch?.name} Branch ({branchStaff.length})
                  </h2>
                  <p className="text-xs text-ink-secondary">View branch staff and mark or edit daily staff attendance</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {perms.has('MANAGE_ATTENDANCE') && (
                    <button
                      type="button"
                      onClick={() => openAttendanceEntry('STAFF')}
                      className="dd-btn-primary text-xs py-1.5 px-3"
                    >
                      Mark / Edit Attendance
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setActiveTab('staffs')}
                    className="dd-btn-secondary text-xs py-1.5 px-3"
                  >
                    Open Full Staff View
                  </button>
                </div>
              </div>
              {/* Mobile Single-Frame Cards */}
              <div className="md:hidden divide-y divide-border-olive/60">
                {branchStaff.map((sf) => (
                  <div key={sf.id} className="p-3.5 space-y-2 bg-white">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <Avatar name={sf.fullName} photoFileId={sf.photoFileId} size="sm" />
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-ink truncate flex items-center gap-1.5">
                            <span className="truncate">{sf.fullName}</span>
                            {sf.isAdmin && (
                              <span className="rounded-full bg-olive text-cream px-1.5 py-0.5 text-[9px] font-bold shrink-0">
                                Admin
                              </span>
                            )}
                            {sf.userId === user.id && (
                              <span className="rounded-full bg-olive-light px-1.5 py-0.5 text-[9px] font-semibold text-olive shrink-0">
                                You
                              </span>
                            )}
                          </p>
                          <p className="text-[11px] font-mono text-ink-secondary truncate">{sf.registerNumber}</p>
                        </div>
                      </div>
                      <StatusBadge status={sf.todayAttendance} />
                    </div>
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="text-ink-secondary">
                        {sf.isAdmin ? 'Branch Admin · Administration' : (STAFF_CATEGORY_LABELS[sf.category as StaffCategory] ?? sf.category)} ·{' '}
                        <strong className="text-olive">{sf.attendanceStats?.percentage ?? 0}%</strong>
                      </span>
                      <button
                        type="button"
                        onClick={() => setActiveTab('staffs')}
                        className="dd-btn-secondary py-1.5 px-3 text-xs shrink-0"
                      >
                        Profile
                      </button>
                    </div>
                  </div>
                ))}
                {branchStaff.length === 0 && (
                  <p className="py-8 text-center text-xs text-ink-secondary">No staff members in this branch yet.</p>
                )}
              </div>

              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left text-xs sm:text-sm">
                  <thead>
                    <tr className="border-b border-border-olive text-[11px] font-bold uppercase tracking-wider text-ink-secondary bg-cream-off/50">
                      <th className="py-3 px-4">Staff Member</th>
                      <th className="py-3 px-3">Register No</th>
                      <th className="py-3 px-3">Category</th>
                      <th className="py-3 px-3">Today Attendance</th>
                      <th className="py-3 px-4 text-right">Details</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border-olive/50">
                    {branchStaff.map((sf) => (
                      <tr key={sf.id} className="hover:bg-cream-off/60">
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-2.5">
                            <Avatar name={sf.fullName} photoFileId={sf.photoFileId} size="sm" />
                            <span className="font-semibold text-ink">
                              {sf.fullName}
                              {sf.isAdmin && (
                                <span className="ml-1.5 rounded-full bg-olive text-cream px-2 py-0.5 text-[10px] font-bold">
                                  Admin
                                </span>
                              )}
                              {sf.userId === user.id && (
                                <span className="ml-1.5 rounded-full bg-olive-light px-2 py-0.5 text-[10px] font-semibold text-olive">
                                  You
                                </span>
                              )}
                            </span>
                          </div>
                        </td>
                        <td className="py-3 px-3 font-mono text-xs text-ink-secondary">{sf.registerNumber}</td>
                        <td className="py-3 px-3 text-xs">
                          {sf.isAdmin ? 'Branch Admin · Administration' : (STAFF_CATEGORY_LABELS[sf.category as StaffCategory] ?? sf.category)}
                        </td>
                        <td className="py-3 px-3">
                          <div className="flex items-center gap-1.5">
                            <StatusBadge status={sf.todayAttendance} />
                            <span className="text-[11px] text-ink-secondary">({sf.attendanceStats?.percentage ?? 0}%)</span>
                          </div>
                        </td>
                        <td className="py-3 px-4 text-right">
                          <button
                            type="button"
                            onClick={() => setActiveTab('staffs')}
                            className="dd-btn-secondary py-1.5 px-3 text-xs"
                          >
                            View Profile
                          </button>
                        </td>
                      </tr>
                    ))}
                    {branchStaff.length === 0 && (
                      <tr>
                        <td colSpan={5} className="py-8 text-center text-xs text-ink-secondary">
                          No staff members in this branch yet.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {!isAccountingStaff && (
            <AttendanceCalendar
              year={attYear}
              month={attMonth}
              records={data.attendance.records}
              onMonthChange={(y, m) => {
                setAttYear(y);
                setAttMonth(m);
                loadAll(salaryYear, y, m);
              }}
            />
          )}
        </div>
      )}

      {activeTab === 'attendance' && !isAccountingStaff && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-4">
            <StatCard label="Today" value={ATTENDANCE_STATUS_LABELS[data.attendance.todayStatus] ?? data.attendance.todayStatus.replace(/_/g, ' ')} icon={CalendarCheck} />
            <StatCard label="Present" value={data.attendance.overall.present} icon={CalendarCheck} tone="success" />
            <StatCard label="Half Day" value={data.attendance.overall.halfDay ?? 0} icon={CalendarCheck} />
            <StatCard label="Late" value={data.attendance.overall.late ?? 0} icon={CalendarCheck} tone="warning" />
            <StatCard label="Absent" value={data.attendance.overall.absent} icon={CalendarCheck} tone="error" />
            <StatCard label="Leave" value={data.attendance.overall.leave} icon={CalendarCheck} tone="warning" />
            <StatCard label="Rate" value={`${data.attendance.overall.percentage}%`} icon={CalendarCheck} />
          </div>
          {isAdminStaff && perms.has('VIEW_STAFF') && (
            <div className="dd-card overflow-hidden">
              <div className="px-5 py-4 bg-cream-off border-b border-border-olive flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-bold text-olive flex items-center gap-2">
                    <Briefcase className="h-4 w-4" />
                    Staff List — {data.profile.branch?.name} Branch ({branchStaff.length})
                  </h2>
                  <p className="text-xs text-ink-secondary">View branch staff and mark or edit daily staff attendance</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {perms.has('MANAGE_ATTENDANCE') && (
                    <button
                      type="button"
                      onClick={() => openAttendanceEntry('STAFF')}
                      className="dd-btn-primary text-xs py-1.5 px-3"
                    >
                      Mark / Edit Attendance
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setActiveTab('staffs')}
                    className="dd-btn-secondary text-xs py-1.5 px-3"
                  >
                    Open Full Staff View
                  </button>
                </div>
              </div>
              {/* Mobile Single-Frame Cards */}
              <div className="md:hidden divide-y divide-border-olive/60">
                {branchStaff.map((sf) => (
                  <div key={sf.id} className="p-3.5 space-y-2 bg-white">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <Avatar name={sf.fullName} photoFileId={sf.photoFileId} size="sm" />
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-ink truncate flex items-center gap-1.5">
                            <span className="truncate">{sf.fullName}</span>
                            {sf.isAdmin && (
                              <span className="rounded-full bg-olive text-cream px-1.5 py-0.5 text-[9px] font-bold shrink-0">
                                Admin
                              </span>
                            )}
                            {sf.userId === user.id && (
                              <span className="rounded-full bg-olive-light px-1.5 py-0.5 text-[9px] font-semibold text-olive shrink-0">
                                You
                              </span>
                            )}
                          </p>
                          <p className="text-[11px] font-mono text-ink-secondary truncate">{sf.registerNumber}</p>
                        </div>
                      </div>
                      <StatusBadge status={sf.todayAttendance} />
                    </div>
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="text-ink-secondary">
                        {sf.isAdmin ? 'Branch Admin · Administration' : (STAFF_CATEGORY_LABELS[sf.category as StaffCategory] ?? sf.category)} ·{' '}
                        <strong className="text-olive">{sf.attendanceStats?.percentage ?? 0}%</strong>
                      </span>
                      <button
                        type="button"
                        onClick={() => setActiveTab('staffs')}
                        className="dd-btn-secondary py-1.5 px-3 text-xs shrink-0"
                      >
                        Profile
                      </button>
                    </div>
                  </div>
                ))}
                {branchStaff.length === 0 && (
                  <p className="py-8 text-center text-xs text-ink-secondary">No staff members in this branch yet.</p>
                )}
              </div>

              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left text-xs sm:text-sm">
                  <thead>
                    <tr className="border-b border-border-olive text-[11px] font-bold uppercase tracking-wider text-ink-secondary bg-cream-off/50">
                      <th className="py-3 px-4">Staff Member</th>
                      <th className="py-3 px-3">Register No</th>
                      <th className="py-3 px-3">Category</th>
                      <th className="py-3 px-3">Today Attendance</th>
                      <th className="py-3 px-4 text-right">Details</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border-olive/50">
                    {branchStaff.map((sf) => (
                      <tr key={sf.id} className="hover:bg-cream-off/60">
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-2.5">
                            <Avatar name={sf.fullName} photoFileId={sf.photoFileId} size="sm" />
                            <span className="font-semibold text-ink">
                              {sf.fullName}
                              {sf.isAdmin && (
                                <span className="ml-1.5 rounded-full bg-olive text-cream px-2 py-0.5 text-[10px] font-bold">
                                  Admin
                                </span>
                              )}
                              {sf.userId === user.id && (
                                <span className="ml-1.5 rounded-full bg-olive-light px-2 py-0.5 text-[10px] font-semibold text-olive">
                                  You
                                </span>
                              )}
                            </span>
                          </div>
                        </td>
                        <td className="py-3 px-3 font-mono text-xs text-ink-secondary">{sf.registerNumber}</td>
                        <td className="py-3 px-3 text-xs">
                          {sf.isAdmin ? 'Branch Admin · Administration' : (STAFF_CATEGORY_LABELS[sf.category as StaffCategory] ?? sf.category)}
                        </td>
                        <td className="py-3 px-3">
                          <div className="flex items-center gap-1.5">
                            <StatusBadge status={sf.todayAttendance} />
                            <span className="text-[11px] text-ink-secondary">({sf.attendanceStats?.percentage ?? 0}%)</span>
                          </div>
                        </td>
                        <td className="py-3 px-4 text-right">
                          <button
                            type="button"
                            onClick={() => setActiveTab('staffs')}
                            className="dd-btn-secondary py-1.5 px-3 text-xs"
                          >
                            View Profile
                          </button>
                        </td>
                      </tr>
                    ))}
                    {branchStaff.length === 0 && (
                      <tr>
                        <td colSpan={5} className="py-8 text-center text-xs text-ink-secondary">
                          No staff members in this branch yet.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          <AttendanceCalendar
            year={attYear}
            month={attMonth}
            records={data.attendance.records}
            onMonthChange={(y, m) => {
              setAttYear(y);
              setAttMonth(m);
              loadAll(salaryYear, y, m);
            }}
          />
        </div>
      )}

      {activeTab === 'salary' && (
        <div className="dd-card p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-xl font-bold text-olive">My Monthly Salary ({salaryYear})</h2>
              <p className="text-xs text-ink-secondary">January to December salary tracking</p>
            </div>
            <select
              value={salaryYear}
              onChange={(e) => {
                const y = Number(e.target.value);
                setSalaryYear(y);
                loadAll(y, attYear, attMonth);
              }}
              className="dd-input w-32 py-2 text-xs"
            >
              {[now.year - 1, now.year, now.year + 1].map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="bg-cream-off border-b border-border-olive text-[11px] font-bold uppercase text-ink-secondary">
                  <th className="py-3 px-4">Month</th>
                  <th className="py-3 px-4">Salary Amount</th>
                  <th className="py-3 px-4">Payment Status</th>
                  <th className="py-3 px-4">Payment Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-olive/50">
                {data.salary.months.map((m: any) => (
                  <tr key={m.month}>
                    <td className="py-3 px-4 font-semibold text-ink">{m.monthLabel}</td>
                    <td className="py-3 px-4">{formatINR(m.amount)}</td>
                    <td className="py-3 px-4">
                      {m.status === 'PAID' ? (
                        <span className="inline-flex items-center gap-1.5 text-xs font-bold text-status-success">
                          <CheckCircle2 className="h-4 w-4" /> Paid
                        </span>
                      ) : (
                        <StatusBadge status="PENDING" />
                      )}
                    </td>
                    <td className="py-3 px-4 text-xs text-ink-secondary">
                      {m.paidDate ? formatDateIST(m.paidDate) : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === 'students' && perms.has('VIEW_STUDENTS') && (
        <StudentsModule
          branchIdFilter={user.branchId ?? undefined}
          onMarkAttendance={perms.has('MANAGE_ATTENDANCE') ? () => openAttendanceEntry('STUDENT') : undefined}
        />
      )}
      {activeTab === 'staffs' && isAdminStaff && perms.has('VIEW_STAFF') && (
        <StaffsModule
          branchIdFilter={user.branchId ?? undefined}
          hideSalary
          onMarkAttendance={perms.has('MANAGE_ATTENDANCE') ? () => openAttendanceEntry('STAFF') : undefined}
        />
      )}
      {activeTab === 'att-entry' && perms.has('MANAGE_ATTENDANCE') && (
        <AttendanceModule
          key={`staff-att-${attEntryKey}`}
          branches={branches}
          defaultBranchId={user.branchId ?? ''}
          canSwitchBranch={perms.has('VIEW_ALL_BRANCHES')}
          allowedRoles={isAdminStaff ? ['STUDENT', 'STAFF'] : ['STUDENT']}
          initialRole={attEntryRole}
          currentUserId={user.id}
        />
      )}
      {activeTab === 'fees' && perms.has('VIEW_FEES') && (
        <FeeManagementModule branchIdFilter={user.branchId ?? undefined} canManage={perms.has('MANAGE_FEES')} />
      )}
      {activeTab === 'salaries' && isAccountingStaff && perms.has('VIEW_SALARIES') && (
        <SalaryManagementModule
          branchIdFilter={user.branchId ?? undefined}
          canManage={perms.has('MANAGE_SALARIES')}
          currentUserId={user.id}
        />
      )}
      {(activeTab === 'account-book' || activeTab === 'reports') && perms.has('VIEW_ACCOUNT_BOOK') && (
        <AccountBookModule
          key={`staff-ab-${accountBookKey}`}
          branches={branches}
          defaultBranchId={user.branchId ?? ''}
          canSwitchBranch={perms.has('VIEW_ALL_BRANCHES')}
          canManage={perms.has('MANAGE_ACCOUNT_BOOK')}
          canExport={perms.has('EXPORT_REPORTS')}
          initialSectionFilter={accountBookSection}
        />
      )}

      {activeTab === 'notifications' && <NotificationsPanel />}

      {(activeTab === 'profile' || activeTab === 'settings') && (
        <ProfileSettingsView
          user={user}
          mode={activeTab === 'profile' ? 'profile' : 'settings'}
          onUpdated={() => loadAll()}
          extraProfile={{
            dateOfBirth: data.profile.dateOfBirth,
            createdAt: data.profile.createdAt,
            status: data.profile.status,
          }}
        />
      )}
    </AppShell>
  );
}
