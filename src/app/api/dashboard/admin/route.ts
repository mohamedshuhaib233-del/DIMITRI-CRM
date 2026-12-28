import { NextRequest } from 'next/server';
import { prisma } from '@/lib/prisma';
import { assertBranchAccess, requireRole, requireSession } from '@/lib/auth';
import { AppError, handleApiError, jsonOk } from '@/lib/api-helpers';
import { getNowISTParts, getTodayIST } from '@/lib/constants';
import { computeFeeStatus } from '@/lib/finance';

export async function GET(req: NextRequest) {
  try {
    const user = await requireSession();
    requireRole(user, ['ADMIN', 'FOUNDER', 'STAFF']);

    const requestedBranchId = req.nextUrl.searchParams.get('branchId');
    const branchId = user.role === 'FOUNDER' && requestedBranchId ? requestedBranchId : user.branchId;
    if (!branchId) throw new AppError('Branch ID required.', 400);
    assertBranchAccess(user, branchId);

    const { year, month } = getNowISTParts();
    const todayStr = getTodayIST();
    const monthStart = new Date(Date.UTC(year, month - 1, 1));
    const nextMonthStart = new Date(Date.UTC(year, month, 1));

    const [
      branch,
      totalStudents,
      totalStaff,
      activeCourses,
      todayStudentAtt,
      todayStaffAtt,
      feeRecords,
      monthFeePayments,
      pendingSalaries,
      monthlyBalance,
      recentRegistrations,
    ] = await Promise.all([
      prisma.branch.findUnique({ where: { id: branchId } }),
      prisma.studentProfile.count({ where: { branchId } }),
      prisma.staffProfile.count({ where: { branchId } }),
      prisma.course.count({ where: { branchId, status: 'ACTIVE' } }),
      prisma.attendanceRecord.findMany({ where: { branchId, userRole: 'STUDENT', date: todayStr } }),
      prisma.attendanceRecord.findMany({ where: { branchId, userRole: 'STAFF', date: todayStr } }),
      prisma.feeRecord.findMany({ where: { branchId } }),
      prisma.feePayment.aggregate({
        where: { branchId, confirmed: true, paymentDate: { gte: monthStart, lt: nextMonthStart } },
        _sum: { amount: true },
      }),
      prisma.salaryRecord.count({ where: { branchId, year, month, status: 'PENDING' } }),
      prisma.monthlyBalance.findUnique({
        where: { branchId_year_month: { branchId, year, month } },
      }),
      prisma.user.findMany({
        where: { branchId, role: { in: ['STUDENT', 'STAFF'] } },
        orderBy: { createdAt: 'desc' },
        take: 6,
        select: {
          id: true,
          fullName: true,
          registerNumber: true,
          role: true,
          status: true,
          photoFileId: true,
          createdAt: true,
        },
      }),
    ]);

    const pendingFeesAmount = feeRecords.reduce((s, r) => s + r.balance, 0);
    const overdueCount = feeRecords.filter(
      (r) => computeFeeStatus(r.totalAmount, r.paidAmount, r.dueDate) === 'OVERDUE'
    ).length;

    const studentPresent = todayStudentAtt.filter((a) => a.status === 'PRESENT').length;
    const staffPresent = todayStaffAtt.filter((a) => a.status === 'PRESENT').length;

    return jsonOk({
      branch,
      stats: {
        totalStudents,
        totalStaff,
        activeCourses,
        todayStudentAttendance: {
          present: studentPresent,
          totalMarked: todayStudentAtt.length,
          absent: todayStudentAtt.filter((a) => a.status === 'ABSENT').length,
          leave: todayStudentAtt.filter((a) => a.status === 'LEAVE').length,
        },
        todayStaffAttendance: {
          present: staffPresent,
          totalMarked: todayStaffAtt.length,
          absent: todayStaffAtt.filter((a) => a.status === 'ABSENT').length,
          leave: todayStaffAtt.filter((a) => a.status === 'LEAVE').length,
        },
        pendingStudentFees: pendingFeesAmount,
        overdueFeesCount: overdueCount,
        feesCollectedThisMonth: monthFeePayments._sum.amount ?? 0,
        pendingSalaries,
        monthlyBalance: monthlyBalance ?? {
          openingBalance: 0,
          totalIncome: 0,
          totalExpenses: 0,
          netMonthlyBalance: 0,
          closingBalance: 0,
        },
      },
      recentRegistrations,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
