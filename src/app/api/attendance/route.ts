import { NextRequest } from 'next/server';
import { prisma } from '@/lib/prisma';
import { assertBranchAccess, requirePermission, requireSession } from '@/lib/auth';
import { AppError, handleApiError, jsonOk } from '@/lib/api-helpers';
import { attendanceBatchSchema } from '@/lib/validation';
import { logAudit } from '@/lib/audit';
import { ATTENDANCE_STATUS_LABELS } from '@/lib/constants';

export async function GET(req: NextRequest) {
  try {
    const user = await requireSession();
    requirePermission(user, 'MANAGE_ATTENDANCE');

    const sp = req.nextUrl.searchParams;
    const branchIdParam = sp.get('branchId');
    const date = sp.get('date');
    const courseId = sp.get('courseId');
    const userRole = sp.get('userRole') ?? 'STUDENT';
    const category = sp.get('category');

    // Enforce visibility hierarchy:
    // - ADMIN roster: Founder only
    // - STAFF roster: Founder, Admins, and Administration Staff (branch-scoped)
    // - STUDENT roster: Founder, Admins, & authorized Staff
    const isAdminStaff = user.role === 'STAFF' && user.staffCategory === 'ADMINISTRATION';
    if (userRole === 'ADMIN' && user.role !== 'FOUNDER') {
      throw new AppError('Only the Founder can view Admin attendance details.', 403, 'FORBIDDEN');
    }
    if (userRole === 'STAFF' && user.role !== 'FOUNDER' && user.role !== 'ADMIN' && !isAdminStaff) {
      throw new AppError('Only Founder, Admins, and Administration Staff can view Staff attendance details.', 403, 'FORBIDDEN');
    }

    const branchId =
      user.role === 'FOUNDER' || user.permissions.has('VIEW_ALL_BRANCHES')
        ? branchIdParam && branchIdParam !== 'ALL'
          ? branchIdParam
          : user.branchId
        : user.branchId;

    if (!branchId) throw new AppError('Select a branch to load attendance roster.', 400);
    assertBranchAccess(user, branchId);

    // Fetch roster
    let roster: Array<{
      userId: string;
      fullName: string;
      registerNumber: string | null;
      photoFileId: string | null;
      subtitle: string;
      courseId: string | null;
      currentStatus: string;
      notes: string | null;
      markedByName: string | null;
      updatedAt: Date | null;
    }> = [];

    const existingRecords = date
      ? await prisma.attendanceRecord.findMany({
          where: {
            branchId,
            date,
            userRole: userRole === 'STAFF' ? { in: ['STAFF', 'ADMIN'] } : userRole,
          },
          include: { marker: { select: { fullName: true } } },
        })
      : [];
    const byUser = new Map(existingRecords.map((r) => [r.userId, r]));

    if (userRole === 'STUDENT') {
      const students = await prisma.studentProfile.findMany({
        where: {
          branchId,
          ...(courseId && courseId !== 'ALL' ? { courseId } : {}),
          user: { status: 'ACTIVE' },
        },
        include: {
          course: { select: { name: true } },
          user: { select: { id: true, fullName: true, registerNumber: true, photoFileId: true } },
        },
        orderBy: { user: { fullName: 'asc' } },
      });

      roster = students.map((s) => {
        const rec = byUser.get(s.user.id);
        return {
          userId: s.user.id,
          fullName: s.user.fullName,
          registerNumber: s.user.registerNumber,
          photoFileId: s.user.photoFileId,
          subtitle: s.course.name,
          courseId: s.courseId,
          currentStatus: rec?.status ?? 'NOT_MARKED',
          notes: rec?.notes ?? null,
          markedByName: rec?.marker.fullName ?? null,
          updatedAt: rec?.updatedAt ?? null,
        };
      });
    } else if (userRole === 'STAFF') {
      const staff = await prisma.staffProfile.findMany({
        where: {
          branchId,
          ...(category && category !== 'ALL' ? { category } : {}),
          user: { status: 'ACTIVE' },
        },
        include: {
          user: { select: { id: true, fullName: true, registerNumber: true, photoFileId: true } },
        },
        orderBy: { user: { fullName: 'asc' } },
      });

      roster = staff.map((s) => {
        const rec = byUser.get(s.user.id);
        return {
          userId: s.user.id,
          fullName: s.user.fullName,
          registerNumber: s.user.registerNumber,
          photoFileId: s.user.photoFileId,
          subtitle: s.category,
          courseId: null,
          currentStatus: rec?.status ?? 'NOT_MARKED',
          notes: rec?.notes ?? null,
          markedByName: rec?.marker.fullName ?? null,
          updatedAt: rec?.updatedAt ?? null,
        };
      });

      // Include branch Admins inside the Staff attendance roster (Admin is also a staff member)
      if (!category || category === 'ALL' || category === 'ADMINISTRATION') {
        const admins = await prisma.adminProfile.findMany({
          where: { branchId, user: { status: 'ACTIVE' } },
          include: {
            user: { select: { id: true, fullName: true, registerNumber: true, photoFileId: true } },
          },
          orderBy: { user: { fullName: 'asc' } },
        });
        const adminRoster = admins.map((a) => {
          const rec = byUser.get(a.user.id);
          return {
            userId: a.user.id,
            fullName: a.user.fullName,
            registerNumber: a.user.registerNumber,
            photoFileId: a.user.photoFileId,
            subtitle: 'Branch Admin · Administration',
            courseId: null,
            currentStatus: rec?.status ?? 'NOT_MARKED',
            notes: rec?.notes ?? null,
            markedByName: rec?.marker.fullName ?? null,
            updatedAt: rec?.updatedAt ?? null,
          };
        });
        roster = [...adminRoster, ...roster].sort((a, b) => a.fullName.localeCompare(b.fullName));
      }
    } else if (userRole === 'ADMIN') {
      const admins = await prisma.adminProfile.findMany({
        where: { branchId, user: { status: 'ACTIVE' } },
        include: {
          user: { select: { id: true, fullName: true, registerNumber: true, photoFileId: true } },
        },
      });
      roster = admins.map((a) => {
        const rec = byUser.get(a.user.id);
        return {
          userId: a.user.id,
          fullName: a.user.fullName,
          registerNumber: a.user.registerNumber,
          photoFileId: a.user.photoFileId,
          subtitle: 'Branch Admin',
          courseId: null,
          currentStatus: rec?.status ?? 'NOT_MARKED',
          notes: rec?.notes ?? null,
          markedByName: rec?.marker.fullName ?? null,
          updatedAt: rec?.updatedAt ?? null,
        };
      });
    }

    // Recent attendance audit corrections
    const recentAudits = await prisma.attendanceAuditLog.findMany({
      where: { record: { branchId } },
      include: {
        changedBy: { select: { fullName: true } },
        record: { include: { user: { select: { fullName: true, registerNumber: true } } } },
      },
      orderBy: { createdAt: 'desc' },
      take: 20,
    });

    return jsonOk({ branchId, date, userRole, roster, recentAudits });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await requireSession();
    requirePermission(user, 'MANAGE_ATTENDANCE');

    const parsed = attendanceBatchSchema.parse(await req.json());
    assertBranchAccess(user, parsed.branchId);

    const isAdminStaff = user.role === 'STAFF' && user.staffCategory === 'ADMINISTRATION';
    if (parsed.userRole === 'ADMIN' && user.role !== 'FOUNDER') {
      throw new AppError('Only the Founder can mark Admin attendance.', 403, 'FORBIDDEN');
    }
    if (parsed.userRole === 'STAFF' && user.role !== 'FOUNDER' && user.role !== 'ADMIN' && !isAdminStaff) {
      throw new AppError('Only Founder, Admins, and Administration Staff can mark Staff attendance.', 403, 'FORBIDDEN');
    }

    // Half Day and Late are supported for Staff & Admin attendance only
    if (
      parsed.userRole === 'STUDENT' &&
      parsed.entries.some((e) => e.status === 'HALF_DAY' || e.status === 'LATE')
    ) {
      throw new AppError('Half Day and Late statuses are only available for Staff attendance.', 400, 'INVALID_STATUS');
    }

    // Prevent users from marking their OWN attendance
    const selfEntry = parsed.entries.find((e) => e.userId === user.id);
    if (selfEntry && user.role !== 'FOUNDER') {
      throw new AppError('You cannot mark or modify your own attendance.', 403, 'SELF_ATTENDANCE_FORBIDDEN');
    }

    // Resolve actual User.role and existing records in just 2 batch queries (prevents transaction timeouts on remote DBs)
    const entryUserIds = parsed.entries.map((e) => e.userId);
    const userRolesList = await prisma.user.findMany({
      where: { id: { in: entryUserIds } },
      select: { id: true, role: true },
    });
    const roleById = new Map(userRolesList.map((u) => [u.id, u.role]));

    const existingRecords = await prisma.attendanceRecord.findMany({
      where: {
        date: parsed.date,
        userId: { in: entryUserIds },
      },
    });
    const existingByUser = new Map(existingRecords.map((r) => [r.userId, r]));

    const toCreate: Array<{
      userId: string;
      userRole: string;
      branchId: string;
      courseId: string | null;
      date: string;
      status: string;
      notes: string | null;
      markedById: string;
    }> = [];
    const toUpdate: Array<{ id: string; status: string; notes: string | null }> = [];
    const auditsToCreate: Array<{
      attendanceRecordId: string;
      previousStatus: string;
      newStatus: string;
      reason: string;
      changedById: string;
    }> = [];
    const notificationsToCreate: Array<{
      userId: string;
      branchId: string;
      type: string;
      title: string;
      message: string;
      link: string;
    }> = [];

    for (const entry of parsed.entries) {
      const actualRole = roleById.get(entry.userId) ?? parsed.userRole;
      const statusLabel = ATTENDANCE_STATUS_LABELS[entry.status] ?? entry.status;
      const notifLink =
        actualRole === 'STUDENT'
          ? '/dashboard/student?tab=attendance'
          : actualRole === 'ADMIN'
            ? '/dashboard/admin?tab=my-attendance'
            : '/dashboard/staff?tab=attendance';
      const existing = existingByUser.get(entry.userId);

      if (existing) {
        if (existing.status !== entry.status || (entry.notes ?? null) !== existing.notes) {
          toUpdate.push({
            id: existing.id,
            status: entry.status,
            notes: entry.notes ?? null,
          });
          auditsToCreate.push({
            attendanceRecordId: existing.id,
            previousStatus: existing.status,
            newStatus: entry.status,
            reason: parsed.reason ?? 'Attendance corrected',
            changedById: user.id,
          });
          notificationsToCreate.push({
            userId: entry.userId,
            branchId: parsed.branchId,
            type: 'ATTENDANCE_UPDATE',
            title: 'Attendance Updated',
            message: `Your attendance for ${parsed.date} was updated to ${statusLabel}.`,
            link: notifLink,
          });
        }
      } else {
        toCreate.push({
          userId: entry.userId,
          userRole: actualRole,
          branchId: parsed.branchId,
          courseId: parsed.courseId ?? null,
          date: parsed.date,
          status: entry.status,
          notes: entry.notes ?? null,
          markedById: user.id,
        });
        notificationsToCreate.push({
          userId: entry.userId,
          branchId: parsed.branchId,
          type: 'ATTENDANCE_UPDATE',
          title: 'Attendance Marked',
          message: `Your attendance for ${parsed.date} is marked as ${statusLabel}.`,
          link: notifLink,
        });
      }
    }

    const result = await prisma.$transaction(
      async (tx) => {
        if (toCreate.length > 0) {
          await tx.attendanceRecord.createMany({
            data: toCreate,
          });
        }

        if (auditsToCreate.length > 0) {
          await tx.attendanceAuditLog.createMany({
            data: auditsToCreate,
          });
        }

        for (const upd of toUpdate) {
          await tx.attendanceRecord.update({
            where: { id: upd.id },
            data: {
              status: upd.status,
              notes: upd.notes,
              markedById: user.id,
            },
          });
        }

        return { saved: toCreate.length, corrected: toUpdate.length };
      },
      { maxWait: 10000, timeout: 25000 }
    );

    // Send notifications and audit log in single batched inserts after attendance is safely committed
    if (notificationsToCreate.length > 0) {
      try {
        await prisma.notification.createMany({ data: notificationsToCreate });
      } catch (notifErr) {
        console.error('[Attendance Notifications]', notifErr);
      }
    }

    await logAudit({
      actorId: user.id,
      branchId: parsed.branchId,
      action: 'ATTENDANCE_SAVED',
      entityType: 'AttendanceRecord',
      details: { date: parsed.date, userRole: parsed.userRole, ...result },
    });

    return jsonOk({
      ...result,
      message: `Attendance saved (${result.saved} new, ${result.corrected} updated).`,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
