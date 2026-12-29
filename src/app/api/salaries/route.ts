import { NextRequest } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requirePermission, requireRole, requireSession } from '@/lib/auth';
import { handleApiError, jsonOk } from '@/lib/api-helpers';
import { getNowISTParts } from '@/lib/constants';

export async function GET(req: NextRequest) {
  try {
    const user = await requireSession();
    // Only Founder (Staff + Admin salaries) and Admins (Staff salaries in own branch)
    requireRole(user, ['FOUNDER', 'ADMIN']);
    requirePermission(user, 'VIEW_SALARIES');

    const sp = req.nextUrl.searchParams;
    const { year: curYear, month: curMonth } = getNowISTParts();
    const year = Number(sp.get('year')) || curYear;
    const month = Number(sp.get('month')) || curMonth;
    const branchIdParam = sp.get('branchId');

    const userWhere: Record<string, unknown> = {
      role: user.role === 'FOUNDER' ? { in: ['STAFF', 'ADMIN'] } : 'STAFF',
      status: 'ACTIVE',
    };
    if (user.role === 'FOUNDER' || user.permissions.has('VIEW_ALL_BRANCHES')) {
      if (branchIdParam && branchIdParam !== 'ALL') userWhere.branchId = branchIdParam;
    } else {
      userWhere.branchId = user.branchId ?? '__none__';
    }

    const employees = await prisma.user.findMany({
      where: userWhere,
      include: {
        branch: { select: { id: true, name: true } },
        staffProfile: true,
        adminProfile: true,
        salaryRecords: {
          where: { year, month },
          include: { payments: { orderBy: { paymentDate: 'desc' }, take: 1 } },
        },
      },
      orderBy: [{ role: 'asc' }, { fullName: 'asc' }],
    });

    const rows = employees.map((e) => {
      const rec = e.salaryRecords[0];
      const defaultSalary = e.staffProfile?.baseSalary ?? (e.role === 'ADMIN' ? 45000 : 28000);
      return {
        userId: e.id,
        fullName: e.fullName,
        registerNumber: e.registerNumber,
        role: e.role,
        category: e.staffProfile?.category ?? 'ADMIN',
        photoFileId: e.photoFileId,
        branch: e.branch,
        year,
        month,
        amount: rec?.amount ?? defaultSalary,
        status: rec?.status ?? 'PENDING',
        paidDate: rec?.paidDate ?? null,
        paymentMethod: rec?.payments[0]?.paymentMethod ?? null,
        salaryRecordId: rec?.id ?? null,
      };
    });

    const summary = {
      totalEmployees: rows.length,
      paidCount: rows.filter((r) => r.status === 'PAID').length,
      pendingCount: rows.filter((r) => r.status === 'PENDING').length,
      totalPaidAmount: rows.filter((r) => r.status === 'PAID').reduce((s, r) => s + r.amount, 0),
      totalPendingAmount: rows.filter((r) => r.status === 'PENDING').reduce((s, r) => s + r.amount, 0),
    };

    return jsonOk({ year, month, summary, rows });
  } catch (err) {
    return handleApiError(err);
  }
}
