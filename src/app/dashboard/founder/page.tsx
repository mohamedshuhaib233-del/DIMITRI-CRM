'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  ArrowRight,
  Banknote,
  Bell,
  BookOpen,
  Briefcase,
  Building2,
  CalendarCheck,
  CheckCircle2,
  CreditCard,
  FileText,
  GraduationCap,
  LayoutDashboard,
  Lock,
  Settings,
  Shield,
  UserCheck,
  Users,
  Wallet,
  XCircle,
} from 'lucide-react';
import { AppShell, type ClientUser, type NavItem } from '@/components/layout/AppShell';
import { StatCard } from '@/components/ui/StatCard';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { Avatar } from '@/components/ui/Avatar';
import { ConfirmDialog } from '@/components/ui/Modal';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { BranchComparisonChart, IncomeVsExpenseChart } from '@/components/charts/FinancialCharts';
import { NotificationsPanel } from '@/components/shared/NotificationsPanel';
import { ProfileSettingsView } from '@/components/shared/ProfileSettingsView';
import { CoursesModule } from '@/components/modules/CoursesModule';
import { StudentsModule } from '@/components/modules/StudentsModule';
import { StaffsModule } from '@/components/modules/StaffsModule';
import { AttendanceModule } from '@/components/modules/AttendanceModule';
import { DailyAttendanceList } from '@/components/modules/DailyAttendanceList';
import { FeeManagementModule } from '@/components/modules/FeeManagementModule';
import { SalaryManagementModule } from '@/components/modules/SalaryManagementModule';
import { AccountBookModule } from '@/components/modules/AccountBookModule';
import { formatDateIST, formatINR } from '@/lib/constants';

export default function FounderDashboardPage() {
  const router = useRouter();
  const [user, setUser] = useState<ClientUser | null>(null);
  const [branches, setBranches] = useState<Array<{ id: string; name: string }>>([]);
  const [branchFilter, setBranchFilter] = useState<string>('ALL');
  const [data, setData] = useState<any>(null);
  const [admins, setAdmins] = useState<any[]>([]);
  const [approvals, setApprovals] = useState<any[]>([]);
  const [permMatrix, setPermMatrix] = useState<any>(null);
  const [activeTab, setActiveTab] = useState('dashboard');
  const [selectedCourseForStudents, setSelectedCourseForStudents] = useState<string | null>(null);
  const [confirmToggle, setConfirmToggle] = useState<{ userId: string; name: string; nextStatus: 'ACTIVE' | 'DISABLED' } | null>(null);
  const [approvalBusyId, setApprovalBusyId] = useState<string | null>(null);
  const [approvalMsg, setApprovalMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const loadAll = async (bFilter = branchFilter) => {
    setLoadError(null);
    try {
      const sRes = await fetch('/api/auth/session');
      const sJson = await sRes.json();
      if (!sJson.ok || !sJson.data.user) {
        router.push('/login');
        return;
      }
      if (sJson.data.user.role !== 'FOUNDER') {
        router.push('/dashboard');
        return;
      }
      setUser(sJson.data.user);

      const bRes = await fetch('/api/branches');
      const bJson = await bRes.json();
      if (bJson.ok) setBranches(bJson.data);

      const qs = bFilter !== 'ALL' ? `?branchId=${encodeURIComponent(bFilter)}` : '';
      const fRes = await fetch(`/api/dashboard/founder${qs}`);
      const fJson = await fRes.json();
      if (!fRes.ok || !fJson.ok) {
        setLoadError(fJson.error || 'Could not load Founder dashboard data. Please try again.');
        return;
      }
      setData(fJson.data);

      const [aRes, apRes, pRes] = await Promise.all([
        fetch(`/api/admins${qs}`),
        fetch('/api/approvals'),
        fetch('/api/permissions'),
      ]);
      const [aJson, apJson, pJson] = await Promise.all([
        aRes.json().catch(() => ({ ok: false })),
        apRes.json().catch(() => ({ ok: false })),
        pRes.json().catch(() => ({ ok: false })),
      ]);
      if (aJson.ok) setAdmins(aJson.data);
      if (apJson.ok) setApprovals(apJson.data);
      if (pJson.ok) setPermMatrix(pJson.data);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Network error loading Founder dashboard.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, [branchFilter]);

  const handleApprovalDecision = async (approvalId: string, decision: 'APPROVE' | 'REJECT', name?: string) => {
    setApprovalBusyId(approvalId);
    setApprovalMsg(null);
    try {
      const res = await fetch('/api/approvals', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ approvalId, decision }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        throw new Error(json.error || 'Could not update approval status.');
      }
      setApprovalMsg({
        type: 'ok',
        text:
          decision === 'APPROVE'
            ? `${name ? `${name} ` : 'Account '}approved and activated!`
            : `${name ? `${name} ` : 'Account '}rejected and disabled.`,
      });
      await loadAll();
    } catch (err) {
      setApprovalMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'Approval action failed.',
      });
    } finally {
      setApprovalBusyId(null);
    }
  };

  const handleToggleUserStatus = async () => {
    if (!confirmToggle) return;
    await fetch(`/api/users/${confirmToggle.userId}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: confirmToggle.nextStatus }),
    });
    setConfirmToggle(null);
    loadAll();
  };

  const handleTogglePermission = async (role: string | null, category: string | null, permission: string, granted: boolean) => {
    await fetch('/api/permissions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ role, category, permission, granted }),
    });
    loadAll();
  };

  if (loadError && !data) {
    return (
      <div className="min-h-screen bg-cream-off flex items-center justify-center p-4">
        <div className="max-w-md w-full dd-card p-6 text-center space-y-4">
          <h2 className="font-serif text-2xl font-bold text-olive">Unable to Load Dashboard</h2>
          <p className="text-xs text-ink-secondary leading-relaxed">{loadError}</p>
          <div className="flex flex-col sm:flex-row gap-2 justify-center">
            <button
              type="button"
              onClick={() => {
                setLoading(true);
                loadAll();
              }}
              className="dd-btn-primary text-xs px-5 py-2.5"
            >
              Retry
            </button>
            <button
              type="button"
              onClick={() => router.push('/login')}
              className="dd-btn-secondary text-xs px-5 py-2.5"
            >
              Back to Login
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (loading || !user || !data) {
    return (
      <div className="min-h-screen bg-cream-off flex items-center justify-center">
        <LoadingSpinner label="Loading Founder Command Center..." />
      </div>
    );
  }

  const navItems: NavItem[] = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'branches', label: 'Branch Overview', icon: Building2 },
    { id: 'admins', label: 'Admins', icon: Shield },
    { id: 'students', label: 'Students', icon: GraduationCap },
    { id: 'staffs', label: 'Staffs', icon: Briefcase },
    { id: 'courses', label: 'Courses', icon: BookOpen },
    { id: 'attendance', label: 'Attendance', icon: CalendarCheck },
    { id: 'fees', label: 'Fees', icon: CreditCard },
    { id: 'salaries', label: 'Salaries', icon: Banknote },
    { id: 'account-books', label: 'Account Books', icon: Wallet },
    { id: 'reports', label: 'Financial Reports', icon: FileText },
    { id: 'users', label: 'User Management', icon: UserCheck, badge: data.pendingApprovals },
    { id: 'permissions', label: 'Permissions', icon: Lock },
    { id: 'notifications', label: 'Notifications', icon: Bell },
    { id: 'settings', label: 'Settings', icon: Settings },
  ];

  const t = data.totals;
  const pendingApprovalsList = approvals.filter((ap) => ap.status === 'PENDING');

  return (
    <AppShell
      user={user}
      navItems={navItems}
      activeTab={activeTab}
      onSelectTab={setActiveTab}
      title="Founder Institution Command Center · Nilambur · Calicut · Edakkara"
    >
      {/* Global Branch Filter Bar */}
      {['dashboard', 'branches', 'admins', 'students', 'staffs', 'courses', 'fees', 'salaries'].includes(activeTab) && (
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 bg-white border border-border-olive rounded-xl px-4 py-3 shadow-sm">
          <span className="text-xs font-bold uppercase tracking-wider text-olive">
            Institution Branch Filter
          </span>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setBranchFilter('ALL')}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                branchFilter === 'ALL' ? 'bg-olive text-cream' : 'bg-cream-off text-olive border border-border-olive'
              }`}
            >
              All Branches
            </button>
            {branches.map((b) => (
              <button
                key={b.id}
                type="button"
                onClick={() => setBranchFilter(b.id)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  branchFilter === b.id ? 'bg-olive text-cream' : 'bg-cream-off text-olive border border-border-olive'
                }`}
              >
                {b.name}
              </button>
            ))}
          </div>
        </div>
      )}

      {activeTab === 'dashboard' && (
        <div className="space-y-6">
          {approvalMsg && (
            <div
              className={`rounded-xl px-4 py-3 text-xs font-semibold border ${
                approvalMsg.type === 'ok'
                  ? 'bg-emerald-50 text-status-success border-emerald-200'
                  : 'bg-red-50 text-status-error border-red-200'
              }`}
            >
              {approvalMsg.text}
            </div>
          )}

          {pendingApprovalsList.length > 0 && (
            <div className="dd-card overflow-hidden border-amber-300">
              <div className="px-5 py-3.5 bg-amber-50/80 border-b border-amber-200 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-bold text-olive flex items-center gap-2">
                    <UserCheck className="h-4 w-4 text-status-warning" />
                    Pending Founder Approvals ({pendingApprovalsList.length})
                  </h2>
                  <p className="text-[11px] text-ink-secondary">
                    Review and approve or reject newly registered Admin and Staff accounts
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTab('users')}
                  className="dd-btn-secondary py-1.5 px-3 text-xs"
                >
                  Open User Management
                </button>
              </div>
              <div className="divide-y divide-border-olive/50">
                {pendingApprovalsList.map((ap) => (
                  <div
                    key={ap.id}
                    className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <Avatar name={ap.user.fullName} photoFileId={ap.user.photoFileId} size="sm" />
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-ink truncate">{ap.user.fullName}</p>
                        <p className="text-[11px] text-ink-secondary">
                          {ap.user.role}
                          {ap.user.staffProfile ? ` · ${ap.user.staffProfile.category}` : ''} ·{' '}
                          {ap.user.branch?.name ?? '—'} · <span className="font-mono">{ap.user.registerNumber}</span>
                          {ap.user.phone ? ` · +91 ${ap.user.phone}` : ''}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        disabled={approvalBusyId === ap.id}
                        onClick={() => handleApprovalDecision(ap.id, 'APPROVE', ap.user.fullName)}
                        className="dd-btn-primary py-1.5 px-3.5 text-xs"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        {approvalBusyId === ap.id ? 'Saving...' : 'Approve'}
                      </button>
                      <button
                        type="button"
                        disabled={approvalBusyId === ap.id}
                        onClick={() => handleApprovalDecision(ap.id, 'REJECT', ap.user.fullName)}
                        className="dd-btn-danger py-1.5 px-3.5 text-xs"
                      >
                        <XCircle className="h-3.5 w-3.5" /> Reject
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            <StatCard label="Total Branches" value={t.totalBranches} icon={Building2} onClick={() => setActiveTab('branches')} />
            <StatCard label="Total Students" value={t.totalStudents} icon={GraduationCap} onClick={() => setActiveTab('students')} />
            <StatCard label="Total Staff" value={t.totalStaff} icon={Briefcase} onClick={() => setActiveTab('staffs')} />
            <StatCard label="Total Admins" value={t.totalAdmins} icon={Shield} onClick={() => setActiveTab('admins')} />
            <StatCard
              label="Active Courses"
              value={t.activeCourses}
              subtitle={branchFilter === 'ALL' ? `Offered across ${t.totalBranches} branches` : undefined}
              icon={BookOpen}
              onClick={() => setActiveTab('courses')}
            />
            <StatCard label="Fees Collected" value={formatINR(t.totalFeesCollected)} icon={CreditCard} tone="success" onClick={() => setActiveTab('fees')} />
            <StatCard label="Outstanding Fees" value={formatINR(t.totalOutstandingFees)} icon={CreditCard} tone="warning" onClick={() => setActiveTab('fees')} />
            <StatCard label="Total Income" value={formatINR(t.totalIncome)} icon={Wallet} tone="success" onClick={() => setActiveTab('account-books')} />
            <StatCard label="Total Expenses" value={formatINR(t.totalExpenses)} icon={Banknote} tone="error" onClick={() => setActiveTab('account-books')} />
            <StatCard label="Net Balance" value={formatINR(t.netBalance)} icon={Wallet} onClick={() => setActiveTab('reports')} />
          </div>

          {/* Three Branch Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {data.branches.map((b: any) => (
              <div
                key={b.id}
                onClick={() => {
                  setBranchFilter(b.id);
                  setActiveTab('branches');
                }}
                className="dd-card p-5 cursor-pointer hover:shadow-card-hover hover:-translate-y-0.5 hover:border-olive transition-all"
              >
                <div className="flex items-center justify-between mb-3">
                  <h3 className="font-serif text-xl font-bold text-olive">{b.name}</h3>
                  <ArrowRight className="h-4 w-4 text-olive" />
                </div>
                <div className="grid grid-cols-3 gap-2 text-xs bg-cream-off rounded-xl p-3 border border-border-olive mb-3">
                  <div><span className="text-ink-secondary block">Students</span><strong>{b.totalStudents}</strong></div>
                  <div><span className="text-ink-secondary block">Staff</span><strong>{b.totalStaff}</strong></div>
                  <div><span className="text-ink-secondary block">Admins</span><strong>{b.totalAdmins}</strong></div>
                </div>
                <div className="space-y-1.5 text-xs">
                  <div className="flex justify-between"><span className="text-ink-secondary">Attendance Today</span><strong>{b.todayPresent} / {b.todayMarked}</strong></div>
                  <div className="flex justify-between"><span className="text-ink-secondary">Fees Collected</span><strong className="text-status-success">{formatINR(b.feesCollected)}</strong></div>
                  <div className="flex justify-between"><span className="text-ink-secondary">Pending Fees</span><strong className="text-status-warning">{formatINR(b.pendingFees)}</strong></div>
                  <div className="flex justify-between"><span className="text-ink-secondary">Salary Expenses</span><strong>{formatINR(b.salaryExpenses)}</strong></div>
                  <div className="flex justify-between"><span className="text-ink-secondary">Other Expenses</span><strong>{formatINR(b.otherExpenses)}</strong></div>
                  <div className="flex justify-between pt-1.5 border-t border-border-olive"><span className="font-semibold text-olive">Net Balance</span><strong className="text-olive">{formatINR(b.netBalance)}</strong></div>
                </div>
              </div>
            ))}
          </div>

          <DailyAttendanceList
            branches={branches}
            defaultBranchId={branchFilter}
            canSwitchBranch={true}
            isFounder={true}
            title="Today's Full Attendance List (Students, Staff & Admins)"
          />

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <BranchComparisonChart branches={data.branches} />
            <IncomeVsExpenseChart data={data.monthlySeries} />
          </div>
        </div>
      )}

      {activeTab === 'branches' && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {data.branches.map((b: any) => (
            <div key={b.id} className="dd-card p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-serif text-2xl font-bold text-olive">{b.name}</h3>
                <span className="text-xs font-mono bg-cream-off px-2.5 py-1 rounded-lg border border-border-olive">{b.code}</span>
              </div>
              <div className="space-y-2 text-xs">
                <div className="flex justify-between"><span>Students</span><strong>{b.totalStudents}</strong></div>
                <div className="flex justify-between"><span>Staff</span><strong>{b.totalStaff}</strong></div>
                <div className="flex justify-between"><span>Admins</span><strong>{b.totalAdmins}</strong></div>
                <div className="flex justify-between"><span>Active Courses</span><strong>{b.activeCourses}</strong></div>
                <div className="flex justify-between"><span>Total Income</span><strong className="text-status-success">{formatINR(b.totalIncome)}</strong></div>
                <div className="flex justify-between"><span>Total Expenses</span><strong className="text-status-error">{formatINR(b.totalExpenses)}</strong></div>
                <div className="flex justify-between font-bold text-olive pt-2 border-t border-border-olive"><span>Net Balance</span><span>{formatINR(b.netBalance)}</span></div>
              </div>
              <div className="grid grid-cols-2 gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setBranchFilter(b.id);
                    setActiveTab('students');
                  }}
                  className="dd-btn-secondary py-2 text-xs"
                >
                  Students
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setBranchFilter(b.id);
                    setActiveTab('account-books');
                  }}
                  className="dd-btn-primary py-2 text-xs"
                >
                  Account Book
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {activeTab === 'admins' && (
        <div className="space-y-4">
          <h2 className="text-xl font-bold text-olive">Branch Administrators</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {admins.map((a) => (
              <div key={a.id} className="dd-card p-5 space-y-3">
                <div className="flex items-start gap-3">
                  <Avatar name={a.fullName} photoFileId={a.photoFileId} size="md" />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-sm font-bold text-ink truncate">{a.fullName}</h3>
                      <StatusBadge status={a.status} />
                    </div>
                    <p className="text-xs font-mono text-ink-secondary">{a.registerNumber}</p>
                    <p className="text-xs font-semibold text-olive mt-0.5">{a.branch.name} Branch</p>
                  </div>
                </div>
                <div className="flex items-center justify-between text-xs bg-cream-off rounded-xl p-3 border border-border-olive">
                  <span>Account Book Access</span>
                  <StatusBadge status={a.canAccountBook ? 'ACTIVE' : 'DISABLED'} label={a.canAccountBook ? 'Authorized' : 'Restricted'} />
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setConfirmToggle({
                        userId: a.userId,
                        name: a.fullName,
                        nextStatus: a.status === 'ACTIVE' ? 'DISABLED' : 'ACTIVE',
                      })
                    }
                    className="dd-btn-secondary flex-1 py-1.5 text-xs"
                  >
                    {a.status === 'ACTIVE' ? 'Disable Account' : 'Reactivate'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {activeTab === 'users' && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-xl font-bold text-olive flex items-center gap-2">
                Account Approvals &amp; User Management
                {pendingApprovalsList.length > 0 && (
                  <span className="rounded-full bg-amber-100 text-status-warning border border-amber-300 px-2.5 py-0.5 text-xs font-bold">
                    {pendingApprovalsList.length} pending
                  </span>
                )}
              </h2>
              <p className="text-xs text-ink-secondary">Approve or reject Admin and Staff registrations, or disable/reactivate accounts</p>
            </div>
          </div>
          {approvalMsg && (
            <div
              className={`rounded-xl px-4 py-3 text-xs font-semibold border ${
                approvalMsg.type === 'ok'
                  ? 'bg-emerald-50 text-status-success border-emerald-200'
                  : 'bg-red-50 text-status-error border-red-200'
              }`}
            >
              {approvalMsg.text}
            </div>
          )}
          <div className="dd-card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs sm:text-sm">
                <thead>
                  <tr className="bg-cream-off border-b border-border-olive text-[11px] font-bold uppercase text-ink-secondary">
                    <th className="py-3 px-4">Applicant</th>
                    <th className="py-3 px-4">Role / Category</th>
                    <th className="py-3 px-4">Branch</th>
                    <th className="py-3 px-4">Requested</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-olive/50">
                  {approvals.map((ap) => (
                    <tr key={ap.id}>
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2.5">
                          <Avatar name={ap.user.fullName} photoFileId={ap.user.photoFileId} size="xs" />
                          <div>
                            <p className="font-semibold text-ink">{ap.user.fullName}</p>
                            <p className="text-[11px] font-mono text-ink-secondary">
                              {ap.user.registerNumber}
                              {ap.user.phone ? ` · +91 ${ap.user.phone}` : ''}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-4 text-xs">
                        {ap.user.role}
                        {ap.user.staffProfile ? ` · ${ap.user.staffProfile.category}` : ''}
                      </td>
                      <td className="py-3 px-4 text-xs">{ap.user.branch?.name ?? '—'}</td>
                      <td className="py-3 px-4 text-xs">{formatDateIST(ap.requestedAt)}</td>
                      <td className="py-3 px-4"><StatusBadge status={ap.status} /></td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        {ap.status === 'PENDING' ? (
                          <div className="inline-flex gap-2">
                            <button
                              type="button"
                              disabled={approvalBusyId === ap.id}
                              onClick={() => handleApprovalDecision(ap.id, 'APPROVE', ap.user.fullName)}
                              className="dd-btn-primary py-1.5 px-3 text-xs"
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              {approvalBusyId === ap.id ? 'Saving...' : 'Approve'}
                            </button>
                            <button
                              type="button"
                              disabled={approvalBusyId === ap.id}
                              onClick={() => handleApprovalDecision(ap.id, 'REJECT', ap.user.fullName)}
                              className="dd-btn-danger py-1.5 px-3 text-xs"
                            >
                              <XCircle className="h-3.5 w-3.5" /> Reject
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() =>
                              setConfirmToggle({
                                userId: ap.user.id,
                                name: ap.user.fullName,
                                nextStatus: ap.user.status === 'ACTIVE' ? 'DISABLED' : 'ACTIVE',
                              })
                            }
                            className="dd-btn-secondary py-1 px-2.5 text-xs"
                          >
                            {ap.user.status === 'ACTIVE' ? 'Disable' : 'Reactivate'}
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                  {approvals.length === 0 && (
                    <tr>
                      <td colSpan={6} className="py-8 text-center text-xs text-ink-secondary">
                        No approval requests recorded yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'permissions' && permMatrix && (
        <div className="space-y-5">
          <div>
            <h2 className="text-xl font-bold text-olive">Role &amp; Staff Category Permissions</h2>
            <p className="text-xs text-ink-secondary">
              Manage backend-enforced permissions for Admins and Managing/Accounting/Teaching/Administration staff
            </p>
          </div>
          <div className="dd-card overflow-x-auto p-4">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-border-olive text-[11px] font-bold uppercase text-ink-secondary">
                  <th className="py-2.5 px-3">Permission</th>
                  {['ADMIN', 'TEACHING', 'ADMINISTRATION', 'MANAGING', 'ACCOUNTING'].map((col) => (
                    <th key={col} className="py-2.5 px-3 text-center">{col}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-border-olive/50">
                {permMatrix.allPermissions.map((p: { key: string; label: string }) => (
                  <tr key={p.key}>
                    <td className="py-2.5 px-3 font-medium text-ink">{p.label}</td>
                    {(['ADMIN', 'TEACHING', 'ADMINISTRATION', 'MANAGING', 'ACCOUNTING'] as const).map((col) => {
                      const role = col === 'ADMIN' ? 'ADMIN' : 'STAFF';
                      const category = col === 'ADMIN' ? null : col;
                      const override = permMatrix.overrides.find(
                        (o: any) => o.role === role && o.category === category && o.permission === p.key
                      );
                      const isGranted = override
                        ? override.granted
                        : (permMatrix.defaults[col] ?? []).includes(p.key);
                      return (
                        <td key={col} className="py-2.5 px-3 text-center">
                          <input
                            type="checkbox"
                            checked={isGranted}
                            onChange={(e) => handleTogglePermission(role, category, p.key, e.target.checked)}
                            className="h-4 w-4 accent-[#455230] cursor-pointer"
                          />
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === 'students' && (
        <StudentsModule branchIdFilter={branchFilter} initialCourseId={selectedCourseForStudents} />
      )}
      {activeTab === 'staffs' && <StaffsModule branchIdFilter={branchFilter} groupByCategory />}
      {activeTab === 'courses' && (
        <CoursesModule
          branchIdFilter={branchFilter}
          branches={branches}
          canManage={true}
          onViewCourseStudents={(cid) => {
            setSelectedCourseForStudents(cid);
            setActiveTab('students');
          }}
        />
      )}
      {activeTab === 'attendance' && (
        <AttendanceModule
          branches={branches}
          defaultBranchId={branchFilter !== 'ALL' ? branchFilter : branches[0]?.id ?? ''}
          canSwitchBranch={true}
          isFounder={true}
        />
      )}
      {activeTab === 'fees' && <FeeManagementModule branchIdFilter={branchFilter} canManage={true} />}
      {activeTab === 'salaries' && (
        <SalaryManagementModule branchIdFilter={branchFilter} canManage={true} currentUserId={user.id} />
      )}
      {(activeTab === 'account-books' || activeTab === 'reports') && (
        <AccountBookModule
          branches={branches}
          defaultBranchId={branchFilter}
          canSwitchBranch={true}
          canManage={true}
          canExport={true}
        />
      )}
      {activeTab === 'notifications' && <NotificationsPanel />}
      {activeTab === 'settings' && (
        <ProfileSettingsView user={user} mode="settings" onUpdated={() => loadAll()} />
      )}

      <ConfirmDialog
        open={Boolean(confirmToggle)}
        onClose={() => setConfirmToggle(null)}
        onConfirm={handleToggleUserStatus}
        title={confirmToggle?.nextStatus === 'DISABLED' ? 'Disable Account?' : 'Reactivate Account?'}
        message={`Are you sure you want to ${confirmToggle?.nextStatus === 'DISABLED' ? 'disable' : 'reactivate'} ${confirmToggle?.name}?`}
        confirmLabel={confirmToggle?.nextStatus === 'DISABLED' ? 'Disable Account' : 'Reactivate'}
        danger={confirmToggle?.nextStatus === 'DISABLED'}
      />
    </AppShell>
  );
}
