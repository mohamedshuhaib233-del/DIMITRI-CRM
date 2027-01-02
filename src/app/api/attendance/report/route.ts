import { NextRequest } from 'next/server';
import { prisma } from '@/lib/prisma';
import { assertBranchAccess, requirePermission, requireSession } from '@/lib/auth';
import { AppError, handleApiError, jsonOk } from '@/lib/api-helpers';
import { getTodayIST, STAFF_CATEGORY_LABELS, type StaffCategory } from '@/lib/constants';

export async function GET(req: NextRequest) {
  try {
    const user = await requireSession();
    const isAdminStaff = user.role === 'STAFF' && user.staffCategory === 'ADMINISTRATION';
    if (user.role !== 'FOUNDER' && user.role !== 'ADMIN' && !isAdminStaff) {
      throw new AppError('You do not have permission to view the attendance report.', 403, 'FORBIDDEN');
    }
    requirePermission(user, 'MANAGE_ATTENDANCE');

    const sp = req.nextUrl.searchParams;
    const date = sp.get('date') || getTodayIST();
    const branchIdParam = sp.get('branchId') || 'ALL';
    const userRoleParam = sp.get('userRole') || 'ALL';
    const statusParam = sp.get('status') || 'ALL';

    const where: Record<string, unknown> = { date };

    // Strict branch scope
    if (user.role === 'FOUNDER' || user.permissions.has('VIEW_ALL_BRANCHES')) {
      if (branchIdParam && branchIdParam !== 'ALL') {
        where.branchId = branchIdParam;
      }
    } else {
      if (!user.branchId) throw new AppError('Branch assignment required.', 400);
      if (branchIdParam && branchIdParam !== 'ALL' && branchIdParam !== user.branchId) {
        assertBranchAccess(user, branchIdParam);
      }
      where.branchId = user.branchId;
    }

    // Strict role visibility hierarchy (Admins are included under Staff filter)
    if (user.role !== 'FOUNDER') {
      if (userRoleParam === 'ADMIN') {
        throw new AppError('Only the Founder can view Admin-only attendance.', 403, 'FORBIDDEN');
      }
      where.userRole =
        userRoleParam === 'STUDENT'
          ? 'STUDENT'
          : userRoleParam === 'STAFF'
            ? { in: ['STAFF', 'ADMIN'] }
            : { in: ['STUDENT', 'STAFF', 'ADMIN'] };
    } else if (userRoleParam === 'STAFF') {
      where.userRole = { in: ['STAFF', 'ADMIN'] };
    } else if (userRoleParam !== 'ALL') {
      where.userRole = userRoleParam;
    }

    // Sequential queries (safe for serverless connection_limit=1)
    const records = await prisma.attendanceRecord.findMany({
      where,
      include: {
        branch: { select: { id: true, name: true } },
        course: { select: { id: true, name: true } },
        marker: { select: { fullName: true, role: true } },
        user: {
          select: {
            id: true,
            fullName: true,
            registerNumber: true,
            photoFileId: true,
            role: true,
            staffProfile: { select: { category: true } },
            studentProfile: { select: { course: { select: { name: true } } } },
          },
        },
      },
      orderBy: [{ updatedAt: 'desc' }],
    });

    const allRows = records.map((r) => {
      let subtitle = '';
      if (r.userRole === 'STUDENT') {
        subtitle = r.course?.name ?? r.user.studentProfile?.course?.name ?? 'Student';
      } else if (r.userRole === 'STAFF') {
        const cat = r.user.staffProfile?.category as StaffCategory | undefined;
        subtitle = cat ? STAFF_CATEGORY_LABELS[cat] ?? cat : 'Staff';
      } else {
        subtitle = 'Branch Admin';
      }

      return {
        id: r.id,
        userId: r.userId,
        fullName: r.user.fullName,
        registerNumber: r.user.registerNumber,
        photoFileId: r.user.photoFileId,
        role: r.userRole,
        subtitle,
        branchId: r.branch.id,
        branchName: r.branch.name,
        date: r.date,
        status: r.status,
        notes: r.notes,
        markedByName: r.marker.fullName,
        markedByRole: r.marker.role,
        updatedAt: r.updatedAt.toISOString(),
      };
    });

    // Sort: Branch -> Role (STUDENT, STAFF, ADMIN) -> Name
    const roleRank: Record<string, number> = { STUDENT: 0, STAFF: 1, ADMIN: 2 };
    allRows.sort((a, b) => {
      if (a.branchName !== b.branchName) return a.branchName.localeCompare(b.branchName);
      if ((roleRank[a.role] ?? 9) !== (roleRank[b.role] ?? 9)) {
        return (roleRank[a.role] ?? 9) - (roleRank[b.role] ?? 9);
      }
      return a.fullName.localeCompare(b.fullName);
    });

    const summary = {
      totalMarked: allRows.length,
      present: allRows.filter((r) => r.status === 'PRESENT').length,
      halfDay: allRows.filter((r) => r.status === 'HALF_DAY').length,
      late: allRows.filter((r) => r.status === 'LATE').length,
      absent: allRows.filter((r) => r.status === 'ABSENT').length,
      leave: allRows.filter((r) => r.status === 'LEAVE').length,
      studentCount: allRows.filter((r) => r.role === 'STUDENT').length,
      staffCount: allRows.filter((r) => r.role === 'STAFF').length,
      adminCount: allRows.filter((r) => r.role === 'ADMIN').length,
    };

    const filteredRows =
      statusParam && statusParam !== 'ALL'
        ? allRows.filter((r) => r.status === statusParam)
        : allRows;

    return jsonOk({
      date,
      branchId: branchIdParam,
      summary,
      rows: filteredRows,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
