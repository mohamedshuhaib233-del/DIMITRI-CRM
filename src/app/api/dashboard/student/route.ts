import { NextRequest } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireRole, requireSession } from '@/lib/auth';
import { AppError, handleApiError, jsonOk } from '@/lib/api-helpers';
import { computeAttendanceStats, computeCourseProgress, computeFeeStatus } from '@/lib/finance';
import { getNowISTParts, getTodayIST } from '@/lib/constants';

export async function GET(req: NextRequest) {
  try {
    const user = await requireSession();
    requireRole(user, ['STUDENT']);

    const { year, month } = getNowISTParts();
    const reqMonth = Number(req.nextUrl.searchParams.get('month')) || month;
    const reqYear = Number(req.nextUrl.searchParams.get('year')) || year;

    const student = await prisma.studentProfile.findUnique({
      where: { userId: user.id },
      include: {
        branch: true,
        course: true,
        user: {
          select: {
            id: true,
            fullName: true,
            registerNumber: true,
            dateOfBirth: true,
            email: true,
            phone: true,
            photoFileId: true,
            status: true,
            createdAt: true,
          },
        },
        feeRecords: {
          orderBy: { dueDate: 'asc' },
          include: {
            payments: {
              orderBy: { paymentDate: 'desc' },
            },
          },
        },
      },
    });

    if (!student) throw new AppError('Student profile not found.', 404);

    const progress = computeCourseProgress(student.courseStartDate, student.courseEndDate);

    // Attendance records
    const allAttendance = await prisma.attendanceRecord.findMany({
      where: { userId: user.id },
      orderBy: { date: 'desc' },
    });
    const todayStr = getTodayIST();
    const todayRecord = allAttendance.find((a) => a.date === todayStr);
    const overallStats = computeAttendanceStats(allAttendance);

    const monthPrefix = `${reqYear}-${String(reqMonth).padStart(2, '0')}`;
    const monthRecords = allAttendance.filter((a) => a.date.startsWith(monthPrefix));
    const monthlyStats = computeAttendanceStats(monthRecords);

    // Recalculate dynamic fee status (OVERDUE if past dueDate & unpaid)
    const feesNormalized = student.feeRecords.map((f) => ({
      ...f,
      status: computeFeeStatus(f.totalAmount, f.paidAmount, f.dueDate),
    }));

    const admissionFees = feesNormalized.filter((f) => f.feeType === 'ADMISSION');
    const monthlyFees = feesNormalized.filter((f) => f.feeType === 'MONTHLY');
    const otherFees = feesNormalized.filter((f) => f.feeType === 'OTHER');

    const summarize = (list: typeof feesNormalized) => ({
      totalFee: list.reduce((s, r) => s + r.totalAmount, 0),
      paidFee: list.reduce((s, r) => s + r.paidAmount, 0),
      balanceFee: list.reduce((s, r) => s + r.balance, 0),
    });

    const currentMonthKey = `${year}-${String(month).padStart(2, '0')}`;
    const currentMonthFee = monthlyFees.find((f) => f.monthKey === currentMonthKey) ?? null;
    const nextPendingMonthlyFee =
      monthlyFees.find((f) => f.status !== 'PAID') ?? null;

    return jsonOk({
      profile: {
        ...student.user,
        branch: student.branch,
        course: student.course,
        courseDuration: student.courseDuration,
        courseStartDate: student.courseStartDate,
        courseEndDate: student.courseEndDate,
        guardianName: student.guardianName,
        guardianPhone: student.guardianPhone,
        address: student.address,
      },
      courseProgress: progress,
      attendance: {
        todayStatus: todayRecord?.status ?? 'NOT_MARKED',
        overall: overallStats,
        monthly: monthlyStats,
        month: reqMonth,
        year: reqYear,
        records: allAttendance,
        monthRecords,
      },
      fees: {
        totals: summarize(feesNormalized),
        admission: { summary: summarize(admissionFees), items: admissionFees },
        monthly: {
          summary: summarize(monthlyFees),
          items: monthlyFees,
          currentMonthFee,
          nextDueDate: nextPendingMonthlyFee?.dueDate ?? null,
        },
        others: { summary: summarize(otherFees), items: otherFees },
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}
