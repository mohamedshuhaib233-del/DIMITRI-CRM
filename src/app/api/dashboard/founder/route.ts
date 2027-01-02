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

    // Execute grouped queries sequentially so serverless poolers with connection_limit=1 never hit P2024 timeouts
    const studentGroups = await prisma.studentProfile.groupBy({
      by: ['branchId'],
      _count: { _all: true },
    });
    const staffGroups = await prisma.staffProfile.groupBy({
      by: ['branchId'],
      _count: { _all: true },
    });
    const adminGroups = await prisma.adminProfile.groupBy({
      by: ['branchId'],
      _count: { _all: true },
    });
    const activeCourseCodesRows = await prisma.course.findMany({
      where: { status: 'ACTIVE' },
      select: { branchId: true, code: true },
    });
    const todayAttAll = await prisma.attendanceRecord.findMany({
      where: { date: todayStr },
      select: { branchId: true, status: true },
    });
    const feeGroups = await prisma.feeRecord.groupBy({
      by: ['branchId'],
      _sum: { totalAmount: true, paidAmount: true, balance: true },
    });
    const allTxns = await prisma.accountTransaction.findMany({
      where: { status: 'CONFIRMED' },
      select: { branchId: true, direction: true, section: true, amount: true, year: true, month: true },
    });
    const pendingApprovals = await prisma.userApproval.count({ where: { status: 'PENDING' } });

    const studentMap = new Map(studentGroups.map((g) => [g.branchId, g._count._all]));
    const staffMap = new Map(staffGroups.map((g) => [g.branchId, g._count._all]));
    const adminMap = new Map(adminGroups.map((g) => [g.branchId, g._count._all]));
    const courseMap = new Map<string, number>();
    for (const c of activeCourseCodesRows) {
      courseMap.set(c.branchId, (courseMap.get(c.branchId) ?? 0) + 1);
    }
    const feeMap = new Map(feeGroups.map((g) => [g.branchId, g._sum]));

    const branchSummaries = branches.map((b) => {
      const todayAtt = todayAttAll.filter((a) => a.branchId === b.id);
      const txns = allTxns.filter((t) => t.branchId === b.id);
      const feeSum = feeMap.get(b.id);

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
        totalStudents: studentMap.get(b.id) ?? 0,
        totalStaff: staffMap.get(b.id) ?? 0,
        totalAdmins: adminMap.get(b.id) ?? 0,
        activeCourses: courseMap.get(b.id) ?? 0,
        todayPresent: todayAtt.filter((a) => ['PRESENT', 'HALF_DAY', 'LATE'].includes(a.status)).length,
        todayMarked: todayAtt.length,
        feesCollected: feeSum?.paidAmount ?? 0,
        pendingFees: feeSum?.balance ?? 0,
        salaryExpenses,
        otherExpenses,
        totalIncome,
        totalExpenses,
        netBalance: totalIncome - totalExpenses,
      };
    });

    const activeSet =
      branchIdFilter && branchIdFilter !== 'ALL'
        ? branchSummaries.filter((b) => b.id === branchIdFilter)
        : branchSummaries;

    const activeBranchIds = new Set(activeSet.map((b) => b.id));
    const uniqueActiveCourseCount = new Set(
      activeCourseCodesRows
        .filter((c) => activeBranchIds.has(c.branchId))
        .map((c) => c.code.toUpperCase())
    ).size;

    const totals = {
      totalBranches: branches.length,
      totalStudents: activeSet.reduce((s, b) => s + b.totalStudents, 0),
      totalStaff: activeSet.reduce((s, b) => s + b.totalStaff, 0),
      totalAdmins: activeSet.reduce((s, b) => s + b.totalAdmins, 0),
      activeCourses: uniqueActiveCourseCount,
      totalFeesCollected: activeSet.reduce((s, b) => s + b.feesCollected, 0),
      totalOutstandingFees: activeSet.reduce((s, b) => s + b.pendingFees, 0),
      totalIncome: activeSet.reduce((s, b) => s + b.totalIncome, 0),
      totalExpenses: activeSet.reduce((s, b) => s + b.totalExpenses, 0),
      netBalance: activeSet.reduce((s, b) => s + b.netBalance, 0),
    };

    // Monthly trend chart for current year (reusing allTxns)
    const monthlyTxns = allTxns.filter(
      (t) =>
        t.year === year &&
        (!branchIdFilter || branchIdFilter === 'ALL' || t.branchId === branchIdFilter)
    );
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
