import { NextRequest } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requirePermission, requireRole, requireSession } from '@/lib/auth';
import { handleApiError, jsonOk } from '@/lib/api-helpers';
import { computeAttendanceStats, computeCourseProgress, computeFeeStatus } from '@/lib/finance';
import { getTodayIST } from '@/lib/constants';

export async function GET(req: NextRequest) {
  try {
    const user = await requireSession();
    // Founder, Admins, and Staff can view students; Students can only view own details
    requireRole(user, ['FOUNDER', 'ADMIN', 'STAFF']);
    requirePermission(user, 'VIEW_STUDENTS');

    const sp = req.nextUrl.searchParams;
    const branchIdParam = sp.get('branchId');
    const courseIdParam = sp.get('courseId');
    const search = (sp.get('search') ?? '').trim().toLowerCase();
    const feeStatusFilter = sp.get('feeStatus') ?? '';
    const attendanceFilter = sp.get('attendanceStatus') ?? '';

    const where: Record<string, unknown> = {};
    if (user.role === 'FOUNDER' || user.permissions.has('VIEW_ALL_BRANCHES')) {
      if (branchIdParam && branchIdParam !== 'ALL') where.branchId = branchIdParam;
    } else {
      where.branchId = user.branchId ?? '__none__';
    }
    if (courseIdParam && courseIdParam !== 'ALL') where.courseId = courseIdParam;

    const students = await prisma.studentProfile.findMany({
      where,
      include: {
        branch: { select: { id: true, name: true, slug: true } },
        course: { select: { id: true, name: true, code: true, duration: true } },
        user: {
          select: {
            id: true,
            fullName: true,
            registerNumber: true,
            dateOfBirth: true,
            status: true,
            photoFileId: true,
            createdAt: true,
            attendanceRecords: { select: { date: true, status: true } },
          },
        },
        feeRecords: { select: { totalAmount: true, paidAmount: true, balance: true, dueDate: true } },
      },
      orderBy: { createdAt: 'desc' },
    });

    const todayStr = getTodayIST();
    let list = students.map((s) => {
      const todayRec = s.user.attendanceRecords.find((a) => a.date === todayStr);
      const attStats = computeAttendanceStats(s.user.attendanceRecords);
      const totalFee = s.feeRecords.reduce((acc, r) => acc + r.totalAmount, 0);
      const paidFee = s.feeRecords.reduce((acc, r) => acc + r.paidAmount, 0);
      const balanceFee = s.feeRecords.reduce((acc, r) => acc + r.balance, 0);
      const hasOverdue = s.feeRecords.some((r) => computeFeeStatus(r.totalAmount, r.paidAmount, r.dueDate) === 'OVERDUE');
      const feeStatus = balanceFee <= 0 ? 'PAID' : hasOverdue ? 'OVERDUE' : 'PENDING';
      const progress = computeCourseProgress(s.courseStartDate, s.courseEndDate);

      return {
        id: s.id,
        userId: s.user.id,
        fullName: s.user.fullName,
        registerNumber: s.user.registerNumber,
        dateOfBirth: s.user.dateOfBirth,
        status: s.user.status,
        photoFileId: s.user.photoFileId,
        createdAt: s.user.createdAt,
        branch: s.branch,
        course: s.course,
        courseDuration: s.courseDuration,
        courseStartDate: s.courseStartDate,
        courseEndDate: s.courseEndDate,
        progress,
        todayAttendance: todayRec?.status ?? 'NOT_MARKED',
        attendancePercentage: attStats.percentage,
        totalFee,
        paidFee,
        balanceFee,
        feeStatus,
      };
    });

    if (search) {
      list = list.filter(
        (s) =>
          s.fullName.toLowerCase().includes(search) ||
          (s.registerNumber ?? '').toLowerCase().includes(search) ||
          s.course.name.toLowerCase().includes(search)
      );
    }
    if (feeStatusFilter && feeStatusFilter !== 'ALL') {
      list = list.filter((s) => s.feeStatus === feeStatusFilter);
    }
    if (attendanceFilter && attendanceFilter !== 'ALL') {
      list = list.filter((s) => s.todayAttendance === attendanceFilter);
    }

    return jsonOk(list);
  } catch (err) {
    return handleApiError(err);
  }
}
