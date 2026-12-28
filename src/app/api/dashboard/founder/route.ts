import { NextRequest } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireRole, requireSession } from '@/lib/auth';
import { handleApiError, jsonOk } from '@/lib/api-helpers';
import { getMonthLabel, getNowISTParts, getTodayIST } from '@/lib/constants';

export async function GET(req: NextRequest) {
  try {
    const user = await requireSession();
    requireRole(user, ['FOUNDER']);

    const branchIdFilter = req.nextUrl.searchParams.get('branchId');
    const { year, month } = getNowISTParts();
    const todayStr = getTodayIST();

    const branches = await prisma.branch.findMany({ where: { status: 'ACTIVE' } });
    const order = ['NILAMBUR', 'CALICUT', 'EDAKKARA'];
    branches.sort((a, b) => order.indexOf(a.name) - order.indexOf(b.name));

    const branchSummaries = await Promise.all(
      branches.map(async (b) => {
        const [
          students,
          staff,
          admins,
          courses,
          todayAtt,
          feeAgg,
          txns,
        ] = await Promise.all([
          prisma.studentProfile.count({ where: { branchId: b.id } }),
          prisma.staffProfile.count({ where: { branchId: b.id } }),
          prisma.adminProfile.count({ where: { branchId: b.id } }),
          prisma.course.count({ where: { branchId: b.id, status: 'ACTIVE' } }),
          prisma.attendanceRecord.findMany({ where: { branchId: b.id, date: todayStr } }),
          prisma.feeRecord.aggregate({
            where: { branchId: b.id },
            _sum: { totalAmount: true, paidAmount: true, balance: true },
          }),
          prisma.accountTransaction.findMany({
            where: { branchId: b.id, status: 'CONFIRMED' },
          }),
        ]);

        const totalIncome = txns.filter((t) => t.direction === 'INCOME').reduce((s, t) => s + t.amount, 0);
        const totalExpenses = txns.filter((t) => t.direction === 'EXPENSE').reduce((s, t) => s + t.amount, 0);
        const salaryExpenses = txns
          .filter((t) => t.section === 'STAFF_SALARY' || t.section === 'ADMIN_SALARY')
          .reduce((s, t) => s + t.amount, 0);
        const otherExpenses = totalExpenses - salaryExpenses;

        return {
          id: b.id,
          name: b.name,
          slug: b.slug,
          code: b.code,
          totalStudents: students,
          totalStaff: staff,
          totalAdmins: admins,
          activeCourses: courses,
          todayPresent: todayAtt.filter((a) => a.status === 'PRESENT').length,
          todayMarked: todayAtt.length,
          feesCollected: feeAgg._sum.paidAmount ?? 0,
          pendingFees: feeAgg._sum.balance ?? 0,
          salaryExpenses,
          otherExpenses,
          totalIncome,
          totalExpenses,
          netBalance: totalIncome - totalExpenses,
        };
      })
    );

    const activeSet =
      branchIdFilter && branchIdFilter !== 'ALL'
        ? branchSummaries.filter((b) => b.id === branchIdFilter)
        : branchSummaries;

    const totals = {
      totalBranches: branches.length,
      totalStudents: activeSet.reduce((s, b) => s + b.totalStudents, 0),
      totalStaff: activeSet.reduce((s, b) => s + b.totalStaff, 0),
      totalAdmins: activeSet.reduce((s, b) => s + b.totalAdmins, 0),
      activeCourses: activeSet.reduce((s, b) => s + b.activeCourses, 0),
      totalFeesCollected: activeSet.reduce((s, b) => s + b.feesCollected, 0),
      totalOutstandingFees: activeSet.reduce((s, b) => s + b.pendingFees, 0),
      totalIncome: activeSet.reduce((s, b) => s + b.totalIncome, 0),
      totalExpenses: activeSet.reduce((s, b) => s + b.totalExpenses, 0),
      netBalance: activeSet.reduce((s, b) => s + b.netBalance, 0),
    };

    const pendingApprovals = await prisma.userApproval.count({ where: { status: 'PENDING' } });

    // Monthly trend chart for current year
    const monthlyTxns = await prisma.accountTransaction.findMany({
      where: {
        year,
        status: 'CONFIRMED',
        ...(branchIdFilter && branchIdFilter !== 'ALL' ? { branchId: branchIdFilter } : {}),
      },
    });
    const monthlySeries = Array.from({ length: month }, (_, idx) => {
      const m = idx + 1;
      const slice = monthlyTxns.filter((t) => t.month === m);
      const income = slice.filter((t) => t.direction === 'INCOME').reduce((s, t) => s + t.amount, 0);
      const expenses = slice.filter((t) => t.direction === 'EXPENSE').reduce((s, t) => s + t.amount, 0);
      return {
        month: m,
        label: getMonthLabel(m).slice(0, 3),
        income,
        expenses,
        balance: income - expenses,
      };
    });

    return jsonOk({
      totals,
      pendingApprovals,
      branches: branchSummaries,
      monthlySeries,
      year,
      month,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
