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
  Users,
} from 'lucide-react';
import { AppShell, type ClientUser, type NavItem } from '@/components/layout/AppShell';
import { StatCard } from '@/components/ui/StatCard';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { Avatar } from '@/components/ui/Avatar';
import { AttendanceCalendar } from '@/components/ui/AttendanceCalendar';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { NotificationsPanel } from '@/components/shared/NotificationsPanel';
import { ProfileSettingsView } from '@/components/shared/ProfileSettingsView';
import { CoursesModule } from '@/components/modules/CoursesModule';
import { StudentsModule } from '@/components/modules/StudentsModule';
import { StaffsModule } from '@/components/modules/StaffsModule';
import { AttendanceModule } from '@/components/modules/AttendanceModule';
import { FeeManagementModule } from '@/components/modules/FeeManagementModule';
import { SalaryManagementModule } from '@/components/modules/SalaryManagementModule';
import { AccountBookModule } from '@/components/modules/AccountBookModule';
import { ATTENDANCE_STATUS_LABELS, formatDateIST, formatINR, getNowISTParts } from '@/lib/constants';

export default function AdminDashboardPage() {
  const router = useRouter();
  const now = getNowISTParts();
  const [user, setUser] = useState<ClientUser | null>(null);
  const [branches, setBranches] = useState<Array<{ id: string; name: string }>>([]);
  const [overview, setOverview] = useState<any>(null);
  const [personal, setPersonal] = useState<any>(null);
  const [activeTab, setActiveTab] = useState('dashboard');
  const [attEntryRole, setAttEntryRole] = useState<'STUDENT' | 'STAFF'>('STUDENT');
  const [attEntryKey, setAttEntryKey] = useState(0);
  const [selectedCourseForStudents, setSelectedCourseForStudents] = useState<string | null>(null);
  const [salaryYear, setSalaryYear] = useState(now.year);
  const [attYear, setAttYear] = useState(now.year);
  const [attMonth, setAttMonth] = useState(now.month);
  const [loading, setLoading] = useState(true);

  const openAttendanceEntry = (role: 'STUDENT' | 'STAFF') => {
    setAttEntryRole(role);
    setAttEntryKey((k) => k + 1);
    setActiveTab('attendance');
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
      if (sJson.data.user.role !== 'ADMIN') {
        router.push('/dashboard');
        return;
      }
      setUser(sJson.data.user);

      const bRes = await fetch('/api/branches');
      const bJson = await bRes.json();
      if (bJson.ok) setBranches(bJson.data);

      const oRes = await fetch('/api/dashboard/admin');
      const oJson = await oRes.json();
      if (oJson.ok) setOverview(oJson.data);

      const pRes = await fetch(`/api/dashboard/staff?year=${sYear}&attYear=${aYear}&month=${aMonth}`);
      const pJson = await pRes.json();
      if (pJson.ok) setPersonal(pJson.data);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  if (loading || !user || !overview) {
    return (
      <div className="min-h-screen bg-cream-off flex items-center justify-center">
        <LoadingSpinner label="Loading Admin Dashboard..." />
      </div>
    );
  }

  const perms = new Set(user.permissions);
  const navItems: NavItem[] = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'profile', label: 'My Profile', icon: UserIcon },
    { id: 'my-attendance', label: 'My Attendance', icon: CalendarCheck },
    { id: 'my-salary', label: 'My Salary', icon: Banknote },
    { id: 'students', label: 'Students', icon: GraduationCap },
    { id: 'staffs', label: 'Staffs', icon: Briefcase },
    { id: 'courses', label: 'Courses', icon: BookOpen },
    { id: 'attendance', label: 'Attendance Management', icon: CalendarCheck },
    { id: 'fees', label: 'Fee Management', icon: CreditCard },
    { id: 'salaries', label: 'Salary Management', icon: Banknote },
    ...(perms.has('VIEW_ACCOUNT_BOOK') ? [{ id: 'account-book', label: 'Account Book', icon: BookOpen }] : []),
    ...(perms.has('VIEW_REPORTS') ? [{ id: 'reports', label: 'Reports', icon: FileText }] : []),
    { id: 'notifications', label: 'Notifications', icon: Bell },
    { id: 'settings', label: 'Settings', icon: Settings },
  ];

  const st = overview.stats;

  return (
    <AppShell
      user={user}
      navItems={navItems}
      activeTab={activeTab}
      onSelectTab={setActiveTab}
      title={`Admin Portal · ${overview.branch?.name ?? ''} Branch`}
    >
      {activeTab === 'dashboard' && (
        <div className="space-y-6">
          {/* Admin Profile Card */}
          <div className="dd-card p-6 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6">
            <div className="flex flex-col sm:flex-row items-start sm:items-center gap-5 min-w-0">
              <Avatar
                name={personal?.profile?.fullName ?? user.fullName}
                photoFileId={personal?.profile?.photoFileId ?? user.photoFileId}
                size="xl"
              />
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="font-serif text-2xl font-bold text-olive truncate">
                    {personal?.profile?.fullName ?? user.fullName}
                  </h1>
                  <StatusBadge status={personal?.profile?.status ?? 'ACTIVE'} />
                </div>
                <p className="text-xs font-mono text-ink-secondary mt-0.5">
                  Reg No: {personal?.profile?.registerNumber ?? user.registerNumber ?? '—'} · {overview.branch?.name} Branch
                </p>
                <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-ink-secondary">
                  <span>
                    Role: <strong className="text-ink">{personal?.profile?.designation ?? 'Branch Administrator'}</strong>
                  </span>
                  <span>
                    DOB: <strong className="text-ink">{formatDateIST(personal?.profile?.dateOfBirth)}</strong>
                  </span>
                  <span>
                    Joined: <strong className="text-ink">{formatDateIST(personal?.profile?.createdAt)}</strong>
                  </span>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <div className="bg-cream-off border border-border-olive rounded-xl px-5 py-3 text-center">
                <span className="text-[11px] font-bold uppercase tracking-wider text-ink-secondary block mb-1">
                  Today&apos;s Attendance
                </span>
                <StatusBadge status={personal?.attendance?.todayStatus ?? 'NOT_MARKED'} showIcon />
              </div>
              <button
                type="button"
                onClick={() => setActiveTab('profile')}
                className="dd-btn-secondary text-xs py-2.5 px-4"
              >
                <UserIcon className="h-3.5 w-3.5" /> View Profile
              </button>
            </div>
          </div>

          <div>
            <h2 className="font-serif text-2xl sm:text-3xl font-bold text-olive">
              {overview.branch?.name} Branch Overview
            </h2>
            <p className="text-xs text-ink-secondary">Real-time branch operations, attendance, fees, and salaries</p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCard label="Total Students" value={st.totalStudents} icon={GraduationCap} onClick={() => setActiveTab('students')} />
            <StatCard label="Total Staff" value={st.totalStaff} icon={Users} onClick={() => setActiveTab('staffs')} />
            <StatCard
              label="Today's Student Attendance"
              value={`${st.todayStudentAttendance.present} / ${st.todayStudentAttendance.totalMarked}`}
              subtitle={`${st.todayStudentAttendance.absent} absent · ${st.todayStudentAttendance.leave} leave`}
              icon={CalendarCheck}
              tone="success"
              onClick={() => openAttendanceEntry('STUDENT')}
            />
            <StatCard
              label="Today's Staff Attendance"
              value={`${st.todayStaffAttendance.attended ?? st.todayStaffAttendance.present} / ${st.todayStaffAttendance.totalMarked}`}
              subtitle={`${st.todayStaffAttendance.present} present · ${st.todayStaffAttendance.halfDay ?? 0} half day · ${st.todayStaffAttendance.late ?? 0} late · ${st.todayStaffAttendance.absent} absent`}
              icon={CalendarCheck}
              onClick={() => openAttendanceEntry('STAFF')}
            />
            <StatCard
              label="Pending Student Fees"
              value={formatINR(st.pendingStudentFees)}
              subtitle={`${st.overdueFeesCount} overdue items`}
              icon={CreditCard}
              tone="warning"
              onClick={() => setActiveTab('fees')}
            />
            <StatCard
              label="Fees Collected This Month"
              value={formatINR(st.feesCollectedThisMonth)}
              icon={CreditCard}
              tone="success"
              onClick={() => setActiveTab('fees')}
            />
            <StatCard
              label="Pending Salaries"
              value={st.pendingSalaries}
              subtitle="Employees awaiting payout this month"
              icon={Banknote}
              tone={st.pendingSalaries > 0 ? 'warning' : 'success'}
              onClick={() => setActiveTab('salaries')}
            />
            <StatCard
              label="Active Courses"
              value={st.activeCourses}
              icon={BookOpen}
              onClick={() => setActiveTab('courses')}
            />
          </div>

          <div className="dd-card p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-cream-off">
            <div>
              <h3 className="text-sm font-bold text-olive flex items-center gap-2">
                <CalendarCheck className="h-4 w-4" />
                Mark &amp; Edit Attendance — {overview.branch?.name} Branch
              </h3>
              <p className="text-xs text-ink-secondary mt-0.5">
                Mark or edit daily attendance for both Students and Staff (Present, Half Day, Late, Absent, Leave)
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
              <button
                type="button"
                onClick={() => setActiveTab('fees')}
                className="dd-btn-secondary text-xs py-2 px-4"
              >
                <CreditCard className="h-3.5 w-3.5" /> Student Fees
              </button>
            </div>
          </div>

          <div className="dd-card p-5">
            <h3 className="text-sm font-bold text-olive mb-3">Recent Registrations in {overview.branch?.name}</h3>
            <div className="divide-y divide-border-olive/60">
              {overview.recentRegistrations.map((r: any) => (
                <div key={r.id} className="py-3 flex items-center justify-between gap-3 text-xs">
                  <div className="flex items-center gap-3">
                    <Avatar name={r.fullName} photoFileId={r.photoFileId} size="sm" />
                    <div>
                      <p className="font-semibold text-ink">{r.fullName}</p>
                      <p className="text-ink-secondary">{r.registerNumber} · {r.role}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-ink-secondary hidden sm:inline">{formatDateIST(r.createdAt)}</span>
                    <StatusBadge status={r.status} />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {activeTab === 'my-attendance' && personal && (
        <div className="space-y-5">
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
            <StatCard label="Today" value={ATTENDANCE_STATUS_LABELS[personal.attendance.todayStatus] ?? personal.attendance.todayStatus.replace(/_/g, ' ')} icon={CalendarCheck} />
            <StatCard label="Present" value={personal.attendance.overall.present} icon={CalendarCheck} tone="success" />
            <StatCard label="Half Day" value={personal.attendance.overall.halfDay ?? 0} icon={CalendarCheck} />
            <StatCard label="Late" value={personal.attendance.overall.late ?? 0} icon={CalendarCheck} tone="warning" />
            <StatCard label="Leave" value={personal.attendance.overall.leave} icon={CalendarCheck} tone="warning" />
            <StatCard label="Attendance %" value={`${personal.attendance.overall.percentage}%`} icon={CalendarCheck} />
          </div>
          <AttendanceCalendar
            year={attYear}
            month={attMonth}
            records={personal.attendance.records}
            onMonthChange={(y, m) => {
              setAttYear(y);
              setAttMonth(m);
              loadAll(salaryYear, y, m);
            }}
          />
        </div>
      )}

      {activeTab === 'my-salary' && personal && (
        <div className="dd-card p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-bold text-olive">My Monthly Salary ({salaryYear})</h2>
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
                <option key={y} value={y}>{y}</option>
              ))}
            </select>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="bg-cream-off border-b border-border-olive text-[11px] font-bold uppercase text-ink-secondary">
                  <th className="py-3 px-4">Month</th>
                  <th className="py-3 px-4">Amount</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Paid Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-olive/50">
                {personal.salary.months.map((m: any) => (
                  <tr key={m.month}>
                    <td className="py-3 px-4 font-semibold">{m.monthLabel}</td>
                    <td className="py-3 px-4">{formatINR(m.amount)}</td>
                    <td className="py-3 px-4">
                      {m.status === 'PAID' ? (
                        <span className="inline-flex items-center gap-1 text-xs font-bold text-status-success">
                          <CheckCircle2 className="h-4 w-4" /> Paid
                        </span>
                      ) : (
                        <StatusBadge status="PENDING" />
                      )}
                    </td>
                    <td className="py-3 px-4 text-xs text-ink-secondary">{m.paidDate ? formatDateIST(m.paidDate) : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === 'students' && (
        <StudentsModule
          branchIdFilter={user.branchId ?? undefined}
          initialCourseId={selectedCourseForStudents}
          onMarkAttendance={perms.has('MANAGE_ATTENDANCE') ? () => openAttendanceEntry('STUDENT') : undefined}
        />
      )}

      {activeTab === 'staffs' && (
        <StaffsModule
          branchIdFilter={user.branchId ?? undefined}
          onMarkAttendance={perms.has('MANAGE_ATTENDANCE') ? () => openAttendanceEntry('STAFF') : undefined}
        />
      )}

      {activeTab === 'courses' && (
        <CoursesModule
          branchIdFilter={user.branchId ?? undefined}
          branches={branches}
          canManage={perms.has('MANAGE_COURSES')}
          onViewCourseStudents={(cid) => {
            setSelectedCourseForStudents(cid);
            setActiveTab('students');
          }}
        />
      )}

      {activeTab === 'attendance' && (
        <AttendanceModule
          key={`admin-att-${attEntryKey}`}
          branches={branches}
          defaultBranchId={user.branchId ?? ''}
          canSwitchBranch={false}
          allowedRoles={['STUDENT', 'STAFF']}
          initialRole={attEntryRole}
          currentUserId={user.id}
        />
      )}

      {activeTab === 'fees' && (
        <FeeManagementModule branchIdFilter={user.branchId ?? undefined} canManage={perms.has('MANAGE_FEES')} />
      )}

      {activeTab === 'salaries' && (
        <SalaryManagementModule
          branchIdFilter={user.branchId ?? undefined}
          canManage={perms.has('MANAGE_SALARIES')}
          currentUserId={user.id}
        />
      )}

      {(activeTab === 'account-book' || activeTab === 'reports') && perms.has('VIEW_ACCOUNT_BOOK') && (
        <AccountBookModule
          branches={branches}
          defaultBranchId={user.branchId ?? ''}
          canSwitchBranch={false}
          canManage={perms.has('MANAGE_ACCOUNT_BOOK')}
          canExport={perms.has('EXPORT_REPORTS')}
        />
      )}

      {activeTab === 'notifications' && <NotificationsPanel />}

      {(activeTab === 'profile' || activeTab === 'settings') && (
        <ProfileSettingsView
          user={user}
          mode={activeTab === 'profile' ? 'profile' : 'settings'}
          onUpdated={() => loadAll()}
          extraProfile={{
            dateOfBirth: personal?.profile?.dateOfBirth,
            createdAt: personal?.profile?.createdAt,
            status: personal?.profile?.status ?? 'ACTIVE',
          }}
        />
      )}
    </AppShell>
  );
}
