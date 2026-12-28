import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { assertBranchAccess, requirePermission, requireSession } from '@/lib/auth';
import { handleApiError, jsonOk } from '@/lib/api-helpers';
import { getMonthLabel, getNowISTParts } from '@/lib/constants';
import { generateFinancialExcel, generateFinancialPdf } from '@/lib/reports';

export async function GET(req: NextRequest) {
  try {
    const user = await requireSession();
    const sp = req.nextUrl.searchParams;
    const format = (sp.get('format') ?? 'json').toLowerCase();

    requirePermission(user, format === 'json' ? 'VIEW_REPORTS' : 'EXPORT_REPORTS');

    const { year: curYear, month: curMonth } = getNowISTParts();
    const year = Number(sp.get('year')) || curYear;
    const monthParam = sp.get('month');
    const month: number | 'ALL' = monthParam === 'ALL' ? 'ALL' : Number(monthParam) || curMonth;
    const branchIdParam = sp.get('branchId');

    if (branchIdParam && branchIdParam !== 'ALL') {
      assertBranchAccess(user, branchIdParam);
    }

    const branchScope: string | null =
      user.role === 'FOUNDER' || user.permissions.has('VIEW_ALL_BRANCHES')
        ? branchIdParam && branchIdParam !== 'ALL'
          ? branchIdParam
          : null
        : user.branchId;

    if (branchScope) assertBranchAccess(user, branchScope);

    const branchRecord = branchScope
      ? await prisma.branch.findUnique({ where: { id: branchScope } })
      : null;
    const branchLabel = branchRecord ? branchRecord.name : 'ALL BRANCHES';

    const priorTxns = await prisma.accountTransaction.findMany({
      where: {
        status: 'CONFIRMED',
        ...(branchScope ? { branchId: branchScope } : {}),
        OR:
          month === 'ALL'
            ? [{ year: { lt: year } }]
            : [{ year: { lt: year } }, { year, month: { lt: month } }],
      },
      select: { direction: true, amount: true },
    });
    const openingBalance = priorTxns.reduce(
      (s, t) => s + (t.direction === 'INCOME' ? t.amount : -t.amount),
      0
    );

    const transactions = await prisma.accountTransaction.findMany({
      where: {
        status: 'CONFIRMED',
        year,
        ...(branchScope ? { branchId: branchScope } : {}),
        ...(month !== 'ALL' ? { month } : {}),
      },
      include: {
        branch: { select: { name: true } },
        createdBy: { select: { fullName: true } },
      },
      orderBy: { transactionDate: 'asc' },
    });

    const feeIncome = transactions.filter((t) => t.section === 'FEE_INCOME').reduce((s, t) => s + t.amount, 0);
    const otherIncome = transactions.filter((t) => t.section === 'OTHER_INCOME').reduce((s, t) => s + t.amount, 0);
    const salaryExpenses = transactions
      .filter((t) => t.section === 'STAFF_SALARY' || t.section === 'ADMIN_SALARY')
      .reduce((s, t) => s + t.amount, 0);
    const generalExpenses = transactions.filter((t) => t.section === 'GENERAL_EXPENSE').reduce((s, t) => s + t.amount, 0);
    const maintenanceExpenses = transactions.filter((t) => t.section === 'MAINTENANCE_EXPENSE').reduce((s, t) => s + t.amount, 0);
    const otherExpenses = transactions.filter((t) => t.section === 'OTHER_EXPENSE').reduce((s, t) => s + t.amount, 0);

    const totalIncome = feeIncome + otherIncome;
    const totalExpenses = salaryExpenses + generalExpenses + maintenanceExpenses + otherExpenses;
    const netMonthlyBalance = totalIncome - totalExpenses;
    const closingBalance = openingBalance + netMonthlyBalance;

    const payload = {
      branchLabel,
      year,
      month,
      summary: {
        openingBalance,
        feeIncome,
        otherIncome,
        totalIncome,
        salaryExpenses,
        generalExpenses,
        maintenanceExpenses,
        otherExpenses,
        totalExpenses,
        netMonthlyBalance,
        closingBalance,
      },
      transactions: transactions.map((t) => ({
        id: t.id,
        section: t.section,
        direction: t.direction,
        title: t.title,
        categoryLabel: t.categoryLabel,
        amount: t.amount,
        transactionDate: t.transactionDate,
        paymentMethod: t.paymentMethod,
        description: t.description,
        branchName: t.branch.name,
        createdByName: t.createdBy.fullName,
      })),
    };

    const slug = `${branchLabel.replace(/\s+/g, '-')}-${month === 'ALL' ? 'FY' : getMonthLabel(month)}-${year}`;

    if (format === 'xlsx' || format === 'excel') {
      const buffer = await generateFinancialExcel(payload);
      return new NextResponse(new Uint8Array(buffer), {
        status: 200,
        headers: {
          'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
          'Content-Disposition': `attachment; filename="DIMITRI-DESIGN-Report-${slug}.xlsx"`,
        },
      });
    }

    if (format === 'pdf') {
      const buffer = generateFinancialPdf(payload);
      return new NextResponse(new Uint8Array(buffer), {
        status: 200,
        headers: {
          'Content-Type': 'application/pdf',
          'Content-Disposition': `attachment; filename="DIMITRI-DESIGN-Report-${slug}.pdf"`,
        },
      });
    }

    return jsonOk(payload);
  } catch (err) {
    return handleApiError(err);
  }
}
