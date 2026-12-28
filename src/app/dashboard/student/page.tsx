'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Bell,
  BookOpen,
  CalendarCheck,
  ChevronDown,
  ChevronUp,
  CreditCard,
  LayoutDashboard,
  Settings,
  User as UserIcon,
} from 'lucide-react';
import { AppShell, type ClientUser, type NavItem } from '@/components/layout/AppShell';
import { Avatar } from '@/components/ui/Avatar';
import { StatCard } from '@/components/ui/StatCard';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { CourseProgressRing } from '@/components/ui/CourseProgressRing';
import { AttendanceCalendar } from '@/components/ui/AttendanceCalendar';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { NotificationsPanel } from '@/components/shared/NotificationsPanel';
import { ProfileSettingsView } from '@/components/shared/ProfileSettingsView';
import { COURSE_DURATION_LABELS, formatDateIST, formatINR, type CourseDuration } from '@/lib/constants';

interface StudentDashboardData {
  profile: {
    id: string;
    fullName: string;
    registerNumber: string;
    dateOfBirth: string;
    status: string;
    photoFileId: string | null;
    createdAt: string;
    branch: { id: string; name: string };
    course: { id: string; name: string; code: string };
    courseDuration: CourseDuration;
    courseStartDate: string;
    courseEndDate: string;
  };
  courseProgress: {
    totalDays: number;
    daysCompleted: number;
    daysRemaining: number;
    percentage: number;
    status: 'Upcoming' | 'Ongoing' | 'Completed';
  };
  attendance: {
    todayStatus: string;
    overall: { totalWorkingDays: number; present: number; absent: number; leave: number; percentage: number };
    monthly: { totalWorkingDays: number; present: number; absent: number; leave: number; percentage: number };
    month: number;
    year: number;
    records: Array<{ id: string; date: string; status: string }>;
  };
  fees: {
    totals: { totalFee: number; paidFee: number; balanceFee: number };
    admission: { summary: { totalFee: number; paidFee: number; balanceFee: number }; items: any[] };
    monthly: { summary: { totalFee: number; paidFee: number; balanceFee: number }; items: any[]; currentMonthFee: any; nextDueDate: string | null };
    others: { summary: { totalFee: number; paidFee: number; balanceFee: number }; items: any[] };
  };
}

export default function StudentDashboardPage() {
  const router = useRouter();
  const [user, setUser] = useState<ClientUser | null>(null);
  const [data, setData] = useState<StudentDashboardData | null>(null);
  const [activeTab, setActiveTab] = useState('dashboard');
  const [attYear, setAttYear] = useState<number | null>(null);
  const [attMonth, setAttMonth] = useState<number | null>(null);
  const [openFeeSection, setOpenFeeSection] = useState<'admission' | 'monthly' | 'others' | null>('monthly');
  const [loading, setLoading] = useState(true);

  const loadAll = async (y?: number, m?: number) => {
    try {
      const sRes = await fetch('/api/auth/session');
      const sJson = await sRes.json();
      if (!sJson.ok || !sJson.data.user) {
        router.push('/login');
        return;
      }
      if (sJson.data.user.role !== 'STUDENT') {
        router.push('/dashboard');
        return;
      }
      setUser(sJson.data.user);

      const qs = y && m ? `?year=${y}&month=${m}` : '';
      const dRes = await fetch(`/api/dashboard/student${qs}`);
      const dJson = await dRes.json();
      if (dJson.ok) {
        setData(dJson.data);
        setAttYear(dJson.data.attendance.year);
        setAttMonth(dJson.data.attendance.month);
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
        <LoadingSpinner label="Loading Student Dashboard..." />
      </div>
    );
  }

  const navItems: NavItem[] = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'profile', label: 'My Profile', icon: UserIcon },
    { id: 'progress', label: 'Course Progress', icon: BookOpen },
    { id: 'attendance', label: 'Attendance', icon: CalendarCheck },
    { id: 'fees', label: 'Fee Details', icon: CreditCard },
    { id: 'notifications', label: 'Notifications', icon: Bell },
    { id: 'settings', label: 'Settings', icon: Settings },
  ];

  const renderFeeSection = (
    key: 'admission' | 'monthly' | 'others',
    title: string,
    section: { summary: { totalFee: number; paidFee: number; balanceFee: number }; items: any[] }
  ) => {
    const isOpen = openFeeSection === key;
    return (
      <div className="dd-card overflow-hidden">
        <button
          type="button"
          onClick={() => setOpenFeeSection(isOpen ? null : key)}
          className="w-full px-5 py-4 flex flex-wrap items-center justify-between gap-4 bg-cream-off/70 hover:bg-cream-off transition-colors text-left"
        >
          <div>
            <h4 className="text-sm font-bold text-olive">{title}</h4>
            <p className="text-xs text-ink-secondary mt-0.5">
              Total: {formatINR(section.summary.totalFee)} · Paid: {formatINR(section.summary.paidFee)} · Balance:{' '}
              <strong className="text-ink">{formatINR(section.summary.balanceFee)}</strong>
            </p>
          </div>
          <div className="flex items-center gap-3">
            <StatusBadge status={section.summary.balanceFee <= 0 ? 'PAID' : 'PENDING'} />
            {isOpen ? <ChevronUp className="h-4 w-4 text-olive" /> : <ChevronDown className="h-4 w-4 text-olive" />}
          </div>
        </button>

        {isOpen && (
          <div className="p-4 overflow-x-auto border-t border-border-olive">
            {section.items.length === 0 ? (
              <p className="text-xs text-ink-secondary py-2">No fee records in this category.</p>
            ) : (
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-border-olive text-[11px] uppercase text-ink-secondary">
                    <th className="py-2 px-2">Title / Month</th>
                    <th className="py-2 px-2">Total Fee</th>
                    <th className="py-2 px-2">Paid Fee</th>
                    <th className="py-2 px-2">Balance</th>
                    <th className="py-2 px-2">Due Date</th>
                    <th className="py-2 px-2">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-olive/50">
                  {section.items.map((f) => (
                    <tr key={f.id}>
                      <td className="py-2.5 px-2 font-medium text-ink">
                        {f.title}
                        {f.payments?.length > 0 && (
                          <div className="text-[10px] text-ink-secondary mt-0.5">
                            Payments: {f.payments.map((p: any) => `${formatINR(p.amount)} (${p.receiptNumber})`).join(', ')}
                          </div>
                        )}
                      </td>
                      <td className="py-2.5 px-2">{formatINR(f.totalAmount)}</td>
                      <td className="py-2.5 px-2 text-status-success">{formatINR(f.paidAmount)}</td>
                      <td className="py-2.5 px-2 font-bold">{formatINR(f.balance)}</td>
                      <td className="py-2.5 px-2">{formatDateIST(f.dueDate)}</td>
                      <td className="py-2.5 px-2"><StatusBadge status={f.status} showIcon /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        )}
      </div>
    );
  };

  return (
    <AppShell
      user={user}
      navItems={navItems}
      activeTab={activeTab}
      onSelectTab={setActiveTab}
      title={`Student Portal · ${data.profile.course.name}`}
    >
      {activeTab === 'dashboard' && (
        <div className="space-y-6">
          {/* Student Profile Card First */}
          <div className="dd-card p-6 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6">
            <div className="flex flex-col sm:flex-row items-start sm:items-center gap-5">
              <Avatar name={data.profile.fullName} photoFileId={data.profile.photoFileId} size="xl" />
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="font-serif text-2xl font-bold text-olive">{data.profile.fullName}</h1>
                  <StatusBadge status={data.profile.status} />
                </div>
                <p className="text-xs font-mono text-ink-secondary mt-0.5">
                  Reg No: {data.profile.registerNumber} · {data.profile.branch.name} Branch
                </p>
                <div className="mt-3 flex flex-wrap gap-3 text-xs text-ink-secondary">
                  <span>Course: <strong className="text-ink">{data.profile.course.name}</strong></span>
                  <span>Duration: <strong className="text-ink">{COURSE_DURATION_LABELS[data.profile.courseDuration]}</strong></span>
                  <span>Start: <strong className="text-ink">{formatDateIST(data.profile.courseStartDate)}</strong></span>
                  <span>End: <strong className="text-ink">{formatDateIST(data.profile.courseEndDate)}</strong></span>
                </div>
              </div>
            </div>

            <div className="bg-cream-off border border-border-olive rounded-xl px-5 py-3.5 text-center shrink-0">
              <span className="text-[11px] font-bold uppercase tracking-wider text-ink-secondary block mb-1">
                Today&apos;s Attendance
              </span>
              <StatusBadge status={data.attendance.todayStatus} showIcon />
            </div>
          </div>

          {/* Key Summary Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCard
              label="Course Completion"
              value={`${data.courseProgress.percentage}%`}
              subtitle={`${data.courseProgress.daysRemaining} days remaining`}
              icon={BookOpen}
              onClick={() => setActiveTab('progress')}
            />
            <StatCard
              label="Attendance Rate"
              value={`${data.attendance.overall.percentage}%`}
              subtitle={`${data.attendance.overall.present} present of ${data.attendance.overall.totalWorkingDays} days`}
              icon={CalendarCheck}
              tone="success"
              onClick={() => setActiveTab('attendance')}
            />
            <StatCard
              label="Fees Paid"
              value={formatINR(data.fees.totals.paidFee)}
              subtitle={`Out of ${formatINR(data.fees.totals.totalFee)}`}
              icon={CreditCard}
              tone="success"
              onClick={() => setActiveTab('fees')}
            />
            <StatCard
              label="Balance Fee"
              value={formatINR(data.fees.totals.balanceFee)}
              subtitle={data.fees.monthly.nextDueDate ? `Next due: ${formatDateIST(data.fees.monthly.nextDueDate)}` : 'All settled'}
              icon={CreditCard}
              tone={data.fees.totals.balanceFee > 0 ? 'warning' : 'success'}
              onClick={() => setActiveTab('fees')}
            />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Course Progress Snapshot */}
            <div className="dd-card p-6 flex flex-col sm:flex-row items-center gap-6">
              <CourseProgressRing
                percentage={data.courseProgress.percentage}
                statusLabel={data.courseProgress.status}
              />
              <div className="space-y-2 text-xs flex-1">
                <h3 className="text-base font-bold text-olive">{data.profile.course.name}</h3>
                <p className="text-ink-secondary">
                  Total Days: <strong className="text-ink">{data.courseProgress.totalDays}</strong>
                </p>
                <p className="text-ink-secondary">
                  Days Completed: <strong className="text-olive">{data.courseProgress.daysCompleted}</strong>
                </p>
                <p className="text-ink-secondary">
                  Days Remaining: <strong className="text-ink">{data.courseProgress.daysRemaining}</strong>
                </p>
                <StatusBadge status={data.courseProgress.status} />
              </div>
            </div>

            {/* Attendance Snapshot */}
            {attYear && attMonth && (
              <AttendanceCalendar
                year={attYear}
                month={attMonth}
                records={data.attendance.records}
                onMonthChange={(y, m) => loadAll(y, m)}
              />
            )}
          </div>
        </div>
      )}

      {activeTab === 'progress' && (
        <div className="dd-card p-6 sm:p-8 max-w-3xl space-y-6">
          <h2 className="text-xl font-bold text-olive">Course Progress</h2>
          <div className="flex flex-col sm:flex-row items-center gap-8">
            <CourseProgressRing
              percentage={data.courseProgress.percentage}
              size={190}
              strokeWidth={16}
              statusLabel={data.courseProgress.status}
            />
            <div className="grid grid-cols-2 gap-4 flex-1 w-full text-xs">
              <div className="bg-cream-off p-3.5 rounded-xl border border-border-olive">
                <span className="text-ink-secondary block">Course Name</span>
                <strong className="text-sm text-olive">{data.profile.course.name}</strong>
              </div>
              <div className="bg-cream-off p-3.5 rounded-xl border border-border-olive">
                <span className="text-ink-secondary block">Duration</span>
                <strong className="text-sm text-ink">{COURSE_DURATION_LABELS[data.profile.courseDuration]}</strong>
              </div>
              <div className="bg-cream-off p-3.5 rounded-xl border border-border-olive">
                <span className="text-ink-secondary block">Start Date</span>
                <strong className="text-ink">{formatDateIST(data.profile.courseStartDate)}</strong>
              </div>
              <div className="bg-cream-off p-3.5 rounded-xl border border-border-olive">
                <span className="text-ink-secondary block">End Date</span>
                <strong className="text-ink">{formatDateIST(data.profile.courseEndDate)}</strong>
              </div>
              <div className="bg-cream-off p-3.5 rounded-xl border border-border-olive">
                <span className="text-ink-secondary block">Days Completed</span>
                <strong className="text-olive">{data.courseProgress.daysCompleted} / {data.courseProgress.totalDays}</strong>
              </div>
              <div className="bg-cream-off p-3.5 rounded-xl border border-border-olive">
                <span className="text-ink-secondary block">Days Remaining</span>
                <strong className="text-ink">{data.courseProgress.daysRemaining}</strong>
              </div>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'attendance' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-4">
            <StatCard label="Today" value={data.attendance.todayStatus.replace('_', ' ')} icon={CalendarCheck} />
            <StatCard label="Working Days" value={data.attendance.overall.totalWorkingDays} icon={CalendarCheck} />
            <StatCard label="Present" value={data.attendance.overall.present} icon={CalendarCheck} tone="success" />
            <StatCard label="Absent" value={data.attendance.overall.absent} icon={CalendarCheck} tone="error" />
            <StatCard label="Attendance %" value={`${data.attendance.overall.percentage}%`} icon={CalendarCheck} />
          </div>
          {attYear && attMonth && (
            <AttendanceCalendar
              year={attYear}
              month={attMonth}
              records={data.attendance.records}
              onMonthChange={(y, m) => loadAll(y, m)}
            />
          )}
        </div>
      )}

      {activeTab === 'fees' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <StatCard label="Total Course Fee" value={formatINR(data.fees.totals.totalFee)} icon={CreditCard} />
            <StatCard label="Total Paid" value={formatINR(data.fees.totals.paidFee)} icon={CreditCard} tone="success" />
            <StatCard
              label="Outstanding Balance"
              value={formatINR(data.fees.totals.balanceFee)}
              subtitle={data.fees.monthly.nextDueDate ? `Monthly fee due on 10th (${formatDateIST(data.fees.monthly.nextDueDate)})` : undefined}
              icon={CreditCard}
              tone={data.fees.totals.balanceFee > 0 ? 'warning' : 'success'}
            />
          </div>
          {renderFeeSection('admission', '1. Admission Fee', data.fees.admission)}
          {renderFeeSection('monthly', '2. Monthly Fee (Due 10th of Every Month)', data.fees.monthly)}
          {renderFeeSection('others', '3. Others', data.fees.others)}
        </div>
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
