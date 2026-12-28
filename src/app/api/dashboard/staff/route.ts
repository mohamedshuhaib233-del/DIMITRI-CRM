import { NextRequest } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireRole, requireSession } from '@/lib/auth';
import { AppError, handleApiError, jsonOk } from '@/lib/api-helpers';
import { computeAttendanceStats } from '@/lib/finance';
import { getNowISTParts, getTodayIST, MONTHS } from '@/lib/constants';

export async function GET(req: NextRequest) {
  try {
    const user = await requireSession();
    requireRole(user, ['STAFF', 'ADMIN']);

    const { year, month } = getNowISTParts();
    const salaryYear = Number(req.nextUrl.searchParams.get('year')) || year;
    const attMonth = Number(req.nextUrl.searchParams.get('month')) || month;
    const attYear = Number(req.nextUrl.searchParams.get('attYear')) || year;

    const fullUser = await prisma.user.findUnique({
      where: { id: user.id },
      include: { branch: true, staffProfile: true, adminProfile: true },
    });
    if (!fullUser) throw new AppError('Profile not found.', 404);

    const allAttendance = await prisma.attendanceRecord.findMany({
      where: { userId: user.id },
      orderBy: { date: 'desc' },
    });
    const todayRecord = allAttendance.find((a) => a.date === getTodayIST());
    const overallStats = computeAttendanceStats(allAttendance);
    const monthPrefix = `${attYear}-${String(attMonth).padStart(2, '0')}`;
    const monthRecords = allAttendance.filter((a) => a.date.startsWith(monthPrefix));
    const monthlyStats = computeAttendanceStats(monthRecords);

    // Salary records strictly for this user and selected year
    const salaryRecords = await prisma.salaryRecord.findMany({
      where: { userId: user.id, year: salaryYear },
      orderBy: { month: 'asc' },
    });

    const baseSalary = fullUser.staffProfile?.baseSalary ?? 0;
    const salaryMonths = MONTHS.map((m) => {
      const rec = salaryRecords.find((r) => r.month === m.value);
      return {
        month: m.value,
        monthLabel: m.label,
        year: salaryYear,
        amount: rec?.amount ?? baseSalary,
        status: rec?.status ?? 'PENDING',
        paidDate: rec?.paidDate ?? null,
      };
    });

    return jsonOk({
      profile: {
        id: fullUser.id,
        fullName: fullUser.fullName,
        registerNumber: fullUser.registerNumber,
        dateOfBirth: fullUser.dateOfBirth,
        role: fullUser.role,
        status: fullUser.status,
        photoFileId: fullUser.photoFileId,
        branch: fullUser.branch,
        category: fullUser.staffProfile?.category ?? null,
        designation: fullUser.staffProfile?.designation ?? fullUser.adminProfile?.designation ?? null,
        createdAt: fullUser.createdAt,
      },
      permissions: user.permissionsList,
      attendance: {
        todayStatus: todayRecord?.status ?? 'NOT_MARKED',
        overall: overallStats,
        monthly: monthlyStats,
        month: attMonth,
        year: attYear,
        records: allAttendance,
        monthRecords,
      },
      salary: {
        year: salaryYear,
        months: salaryMonths,
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}
