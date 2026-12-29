import { NextRequest } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requirePermission, requireRole, requireSession } from '@/lib/auth';
import { handleApiError, jsonOk } from '@/lib/api-helpers';
import { computeAttendanceStats } from '@/lib/finance';
import { getNowISTParts, getTodayIST } from '@/lib/constants';

export async function GET(req: NextRequest) {
  try {
    const user = await requireSession();
    // Only Founder and Admins can view Staff details
    requireRole(user, ['FOUNDER', 'ADMIN']);
    requirePermission(user, 'VIEW_STAFF');

    const sp = req.nextUrl.searchParams;
    const branchIdParam = sp.get('branchId');
    const categoryParam = sp.get('category');
    const search = (sp.get('search') ?? '').trim().toLowerCase();

    const where: Record<string, unknown> = {};
    if (user.role === 'FOUNDER' || user.permissions.has('VIEW_ALL_BRANCHES')) {
      if (branchIdParam && branchIdParam !== 'ALL') where.branchId = branchIdParam;
    } else {
      where.branchId = user.branchId ?? '__none__';
    }
    if (categoryParam && categoryParam !== 'ALL') where.category = categoryParam;

    const { year, month } = getNowISTParts();
    const todayStr = getTodayIST();

    const staff = await prisma.staffProfile.findMany({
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
            attendanceRecords: { orderBy: { date: 'desc' }, take: 90 },
            salaryRecords: { where: { year }, orderBy: { month: 'asc' } },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    let list = staff.map((s) => {
      const todayRec = s.user.attendanceRecords.find((a) => a.date === todayStr);
      const currentMonthSal = s.user.salaryRecords.find((r) => r.month === month);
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
        category: s.category,
        designation: s.designation,
        baseSalary: s.baseSalary,
        todayAttendance: todayRec?.status ?? 'NOT_MARKED',
        attendanceStats: computeAttendanceStats(s.user.attendanceRecords),
        currentMonthSalaryStatus: currentMonthSal?.status ?? 'PENDING',
        salaryRecords: s.user.salaryRecords,
        attendanceRecords: s.user.attendanceRecords.slice(0, 30),
      };
    });

    if (search) {
      list = list.filter(
        (s) =>
          s.fullName.toLowerCase().includes(search) ||
          (s.registerNumber ?? '').toLowerCase().includes(search) ||
          s.category.toLowerCase().includes(search)
      );
    }

    return jsonOk(list);
  } catch (err) {
    return handleApiError(err);
  }
}
