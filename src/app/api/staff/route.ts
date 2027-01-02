import { NextRequest } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requirePermission, requireSession } from '@/lib/auth';
import { AppError, handleApiError, jsonOk } from '@/lib/api-helpers';
import { computeAttendanceStats } from '@/lib/finance';
import { getNowISTParts, getTodayIST } from '@/lib/constants';

export async function GET(req: NextRequest) {
  try {
    const user = await requireSession();
    // Founder, Admins, and Administration Staff can view Staff directory (branch-scoped)
    const isAdminStaff = user.role === 'STAFF' && user.staffCategory === 'ADMINISTRATION';
    if (user.role !== 'FOUNDER' && user.role !== 'ADMIN' && !isAdminStaff) {
      throw new AppError('You do not have permission to view Staff details.', 403, 'FORBIDDEN');
    }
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
            phone: true,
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

    const hideSalary = isAdminStaff;
    let list = staff.map((s) => {
      const todayRec = s.user.attendanceRecords.find((a) => a.date === todayStr);
      const currentMonthSal = s.user.salaryRecords.find((r) => r.month === month);
      return {
        id: s.id,
        userId: s.user.id,
        role: 'STAFF' as const,
        isAdmin: false,
        fullName: s.user.fullName,
        registerNumber: s.user.registerNumber,
        phone: hideSalary ? null : s.user.phone,
        dateOfBirth: s.user.dateOfBirth,
        status: s.user.status,
        photoFileId: s.user.photoFileId,
        createdAt: s.user.createdAt,
        branch: s.branch,
        category: s.category,
        designation: s.designation,
        baseSalary: hideSalary ? 0 : s.baseSalary,
        todayAttendance: todayRec?.status ?? 'NOT_MARKED',
        attendanceStats: computeAttendanceStats(s.user.attendanceRecords),
        currentMonthSalaryStatus: hideSalary ? 'HIDDEN' : (currentMonthSal?.status ?? 'PENDING'),
        salaryRecords: hideSalary ? [] : s.user.salaryRecords,
        attendanceRecords: s.user.attendanceRecords.slice(0, 30),
      };
    });

    // Include branch Admins in the Staff list (Admin is also a staff member)
    if (!categoryParam || categoryParam === 'ALL' || categoryParam === 'ADMINISTRATION') {
      const adminWhere: Record<string, unknown> = {};
      if (user.role === 'FOUNDER' || user.permissions.has('VIEW_ALL_BRANCHES')) {
        if (branchIdParam && branchIdParam !== 'ALL') adminWhere.branchId = branchIdParam;
      } else {
        adminWhere.branchId = user.branchId ?? '__none__';
      }

      const admins = await prisma.adminProfile.findMany({
        where: adminWhere,
        include: {
          branch: { select: { id: true, name: true, slug: true } },
          user: {
            select: {
              id: true,
              fullName: true,
              registerNumber: true,
              phone: true,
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

      const adminRows = admins.map((a) => {
        const todayRec = a.user.attendanceRecords.find((r) => r.date === todayStr);
        const currentMonthSal = a.user.salaryRecords.find((r) => r.month === month);
        return {
          id: a.id,
          userId: a.user.id,
          role: 'ADMIN' as const,
          isAdmin: true,
          fullName: a.user.fullName,
          registerNumber: a.user.registerNumber,
          phone: hideSalary ? null : a.user.phone,
          dateOfBirth: a.user.dateOfBirth,
          status: a.user.status,
          photoFileId: a.user.photoFileId,
          createdAt: a.user.createdAt,
          branch: a.branch,
          category: 'ADMINISTRATION',
          designation: a.designation ?? 'Branch Administrator',
          baseSalary: 0,
          todayAttendance: todayRec?.status ?? 'NOT_MARKED',
          attendanceStats: computeAttendanceStats(a.user.attendanceRecords),
          currentMonthSalaryStatus: hideSalary ? 'HIDDEN' : (currentMonthSal?.status ?? 'PENDING'),
          salaryRecords: hideSalary ? [] : a.user.salaryRecords,
          attendanceRecords: a.user.attendanceRecords.slice(0, 30),
        };
      });

      list = [...(adminRows as unknown as typeof list), ...list];
    }

    if (search) {
      list = list.filter(
        (s) =>
          s.fullName.toLowerCase().includes(search) ||
          (s.registerNumber ?? '').toLowerCase().includes(search) ||
          s.category.toLowerCase().includes(search) ||
          (s.isAdmin && 'admin'.includes(search))
      );
    }

    return jsonOk(list);
  } catch (err) {
    return handleApiError(err);
  }
}
