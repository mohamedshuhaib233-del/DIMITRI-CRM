import { NextRequest } from 'next/server';
import { prisma } from '@/lib/prisma';
import { assertBranchAccess, requirePermission, requireRole, requireSession } from '@/lib/auth';
import { AppError, handleApiError, jsonOk } from '@/lib/api-helpers';
import { computeAttendanceStats, computeCourseProgress, computeFeeStatus } from '@/lib/finance';
import { getTodayIST } from '@/lib/constants';
import { logAudit } from '@/lib/audit';

export async function GET(_req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const user = await requireSession();
    // Students can only view own profile via /api/dashboard/student
    requireRole(user, ['FOUNDER', 'ADMIN', 'STAFF']);
    requirePermission(user, 'VIEW_STUDENTS');

    const student = await prisma.studentProfile.findUnique({
      where: { id: params.id },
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
            status: true,
            photoFileId: true,
            createdAt: true,
            attendanceRecords: { orderBy: { date: 'desc' } },
          },
        },
        feeRecords: {
          orderBy: { dueDate: 'asc' },
          include: {
            payments: {
              orderBy: { paymentDate: 'desc' },
              include: { recordedBy: { select: { fullName: true } } },
            },
          },
        },
      },
    });

    if (!student) throw new AppError('Student not found.', 404);
    assertBranchAccess(user, student.branchId);

    const feesNormalized = student.feeRecords.map((f) => ({
      ...f,
      status: computeFeeStatus(f.totalAmount, f.paidAmount, f.dueDate),
    }));

    return jsonOk({
      profile: {
        id: student.id,
        userId: student.user.id,
        fullName: student.user.fullName,
        registerNumber: student.user.registerNumber,
        dateOfBirth: student.user.dateOfBirth,
        email: student.user.email,
        phone: student.user.phone,
        status: student.user.status,
        photoFileId: student.user.photoFileId,
        createdAt: student.user.createdAt,
        branch: student.branch,
        course: student.course,
        courseDuration: student.courseDuration,
        courseStartDate: student.courseStartDate,
        courseEndDate: student.courseEndDate,
        guardianName: student.guardianName,
        guardianPhone: student.guardianPhone,
        address: student.address,
      },
      courseProgress: computeCourseProgress(student.courseStartDate, student.courseEndDate),
      attendance: {
        todayStatus:
          student.user.attendanceRecords.find((a) => a.date === getTodayIST())?.status ?? 'NOT_MARKED',
        overall: computeAttendanceStats(student.user.attendanceRecords),
        records: student.user.attendanceRecords,
      },
      fees: {
        admission: feesNormalized.filter((f) => f.feeType === 'ADMISSION'),
        monthly: feesNormalized.filter((f) => f.feeType === 'MONTHLY'),
        others: feesNormalized.filter((f) => f.feeType === 'OTHER'),
        totalFee: feesNormalized.reduce((s, r) => s + r.totalAmount, 0),
        totalPaid: feesNormalized.reduce((s, r) => s + r.paidAmount, 0),
        totalBalance: feesNormalized.reduce((s, r) => s + r.balance, 0),
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const user = await requireSession();
    requirePermission(user, 'MANAGE_STUDENTS');

    const student = await prisma.studentProfile.findUnique({ where: { id: params.id } });
    if (!student) throw new AppError('Student not found.', 404);
    assertBranchAccess(user, student.branchId);

    const body = await req.json();
    const updated = await prisma.studentProfile.update({
      where: { id: params.id },
      data: {
        ...(body.courseStartDate ? { courseStartDate: new Date(`${body.courseStartDate}T00:00:00.000Z`) } : {}),
        ...(body.courseEndDate ? { courseEndDate: new Date(`${body.courseEndDate}T00:00:00.000Z`) } : {}),
        ...(body.guardianName !== undefined ? { guardianName: body.guardianName } : {}),
        ...(body.guardianPhone !== undefined ? { guardianPhone: body.guardianPhone } : {}),
        ...(body.address !== undefined ? { address: body.address } : {}),
      },
    });

    await logAudit({
      actorId: user.id,
      branchId: student.branchId,
      action: 'STUDENT_UPDATED',
      entityType: 'StudentProfile',
      entityId: student.id,
    });

    return jsonOk(updated);
  } catch (err) {
    return handleApiError(err);
  }
}
