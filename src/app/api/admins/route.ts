import { NextRequest } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireRole, requireSession } from '@/lib/auth';
import { AppError, handleApiError, jsonOk } from '@/lib/api-helpers';
import { getNowISTParts, getTodayIST } from '@/lib/constants';
import { computeAttendanceStats } from '@/lib/finance';
import { logAudit } from '@/lib/audit';

export async function GET(req: NextRequest) {
  try {
    const user = await requireSession();
    requireRole(user, ['FOUNDER']);

    const branchIdParam = req.nextUrl.searchParams.get('branchId');
    const where: Record<string, unknown> = {};
    if (branchIdParam && branchIdParam !== 'ALL') where.branchId = branchIdParam;

    const { year, month } = getNowISTParts();
    const todayStr = getTodayIST();

    const admins = await prisma.adminProfile.findMany({
      where,
      include: {
        branch: { select: { id: true, name: true, slug: true } },
        user: {
          select: {
            id: true,
            fullName: true,
            registerNumber: true,
            dateOfBirth: true,
            status: true,
            photoFileId: true,
            createdAt: true,
            attendanceRecords: { orderBy: { date: 'desc' }, take: 60 },
            salaryRecords: { where: { year }, orderBy: { month: 'asc' } },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    const list = admins.map((a) => ({
      id: a.id,
      userId: a.user.id,
      fullName: a.user.fullName,
      registerNumber: a.user.registerNumber,
      dateOfBirth: a.user.dateOfBirth,
      status: a.user.status,
      photoFileId: a.user.photoFileId,
      createdAt: a.user.createdAt,
      branch: a.branch,
      canAccountBook: a.canAccountBook,
      designation: a.designation,
      todayAttendance: a.user.attendanceRecords.find((r) => r.date === todayStr)?.status ?? 'NOT_MARKED',
      attendanceStats: computeAttendanceStats(a.user.attendanceRecords),
      currentMonthSalaryStatus: a.user.salaryRecords.find((r) => r.month === month)?.status ?? 'PENDING',
      salaryRecords: a.user.salaryRecords,
    }));

    return jsonOk(list);
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const user = await requireSession();
    requireRole(user, ['FOUNDER']);

    const { adminProfileId, canAccountBook } = await req.json();
    if (!adminProfileId) throw new AppError('adminProfileId required.', 400);

    const updated = await prisma.adminProfile.update({
      where: { id: adminProfileId },
      data: { canAccountBook: Boolean(canAccountBook) },
    });

    await logAudit({
      actorId: user.id,
      branchId: updated.branchId,
      action: 'ADMIN_ACCOUNTBOOK_ACCESS_CHANGED',
      entityType: 'AdminProfile',
      entityId: updated.id,
      details: { canAccountBook: updated.canAccountBook },
    });

    return jsonOk(updated);
  } catch (err) {
    return handleApiError(err);
  }
}
