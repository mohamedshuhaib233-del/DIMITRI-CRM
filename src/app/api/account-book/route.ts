import { NextRequest } from 'next/server';
import { prisma } from '@/lib/prisma';
import { assertBranchAccess, requirePermission, requireSession } from '@/lib/auth';
import { AppError, handleApiError, jsonOk } from '@/lib/api-helpers';
import { accountTransactionSchema } from '@/lib/validation';
import { syncMonthlyBalances } from '@/lib/finance';
import { getMonthLabel, getNowISTParts } from '@/lib/constants';
import { logAudit } from '@/lib/audit';

export async function GET(req: NextRequest) {
  try {
    const user = await requireSession();
    requirePermission(user, 'VIEW_ACCOUNT_BOOK');

    const sp = req.nextUrl.searchParams;
    const { year: curYear, month: curMonth } = getNowISTParts();
    const year = Number(sp.get('year')) || curYear;
    const monthRaw = sp.get('month');
    const month = monthRaw === 'ALL' ? 'ALL' : Number(monthRaw) || curMonth;
    const branchIdParam = sp.get('branchId');
    const section = sp.get('section');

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

    // Ensure monthly balances are fresh for scoped branch(es)
    const whereTx: Record<string, unknown> = { status: 'CONFIRMED', year };
    if (branchScope) whereTx.branchId = branchScope;
    if (month !== 'ALL') whereTx.month = month;
    if (section && section !== 'ALL') whereTx.section = section;

    const transactions = await prisma.accountTransaction.findMany({
      where: whereTx,
      include: {
        branch: { select: { id: true, name: true } },
        createdBy: { select: { fullName: true, role: true } },
        receiptFile: { select: { id: true, originalName: true, mimeType: true } },
      },
      orderBy: [{ transactionDate: 'desc' }, { createdAt: 'desc' }],
    });

    // Opening balance calculation (strictly prior months' net for selected branch or all branches)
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
      (sum, t) => sum + (t.direction === 'INCOME' ? t.amount : -t.amount),
      0
    );

    const periodAllTxns = await prisma.accountTransaction.findMany({
      where: {
        status: 'CONFIRMED',
        year,
        ...(branchScope ? { branchId: branchScope } : {}),
        ...(month !== 'ALL' ? { month } : {}),
      },
    });

    const feeIncome = periodAllTxns
      .filter((t) => t.section === 'FEE_INCOME')
      .reduce((s, t) => s + t.amount, 0);
    const otherIncome = periodAllTxns
      .filter((t) => t.section === 'OTHER_INCOME')
      .reduce((s, t) => s + t.amount, 0);
    const salaryExpenses = periodAllTxns
      .filter((t) => t.section === 'STAFF_SALARY' || t.section === 'ADMIN_SALARY')
      .reduce((s, t) => s + t.amount, 0);
    const generalExpenses = periodAllTxns
      .filter((t) => t.section === 'GENERAL_EXPENSE')
      .reduce((s, t) => s + t.amount, 0);
    const maintenanceExpenses = periodAllTxns
      .filter((t) => t.section === 'MAINTENANCE_EXPENSE')
      .reduce((s, t) => s + t.amount, 0);
    const otherExpenses = periodAllTxns
      .filter((t) => t.section === 'OTHER_EXPENSE')
      .reduce((s, t) => s + t.amount, 0);

    const totalIncome = feeIncome + otherIncome;
    const totalExpenses = salaryExpenses + generalExpenses + maintenanceExpenses + otherExpenses;
    const netMonthlyBalance = totalIncome - totalExpenses;
    const closingBalance = openingBalance + netMonthlyBalance;

    // Yearly chart series
    const yearTxns = await prisma.accountTransaction.findMany({
      where: { status: 'CONFIRMED', year, ...(branchScope ? { branchId: branchScope } : {}) },
      select: { month: true, direction: true, section: true, amount: true },
    });

    const monthlySeries = Array.from({ length: 12 }, (_, idx) => {
      const m = idx + 1;
      const slice = yearTxns.filter((t) => t.month === m);
      const inc = slice.filter((t) => t.direction === 'INCOME').reduce((s, t) => s + t.amount, 0);
      const exp = slice.filter((t) => t.direction === 'EXPENSE').reduce((s, t) => s + t.amount, 0);
      const fees = slice.filter((t) => t.section === 'FEE_INCOME').reduce((s, t) => s + t.amount, 0);
      return {
        month: m,
        label: getMonthLabel(m).slice(0, 3),
        income: inc,
        expenses: exp,
        balance: inc - exp,
        fees,
      };
    });

    const expenseBreakdown = [
      { name: 'Salaries', value: salaryExpenses },
      { name: 'General', value: generalExpenses },
      { name: 'Maintenance', value: maintenanceExpenses },
      { name: 'Other', value: otherExpenses },
    ].filter((d) => d.value > 0);

    const categories = await prisma.expenseCategory.findMany({ orderBy: { name: 'asc' } });

    return jsonOk({
      year,
      month,
      branchId: branchScope ?? 'ALL',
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
      transactions,
      monthlySeries,
      expenseBreakdown,
      categories,
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await requireSession();
    requirePermission(user, 'MANAGE_ACCOUNT_BOOK');

    const parsed = accountTransactionSchema.parse(await req.json());
    assertBranchAccess(user, parsed.branchId);

    if (parsed.receiptFileId) {
      const f = await prisma.uploadedFile.findUnique({ where: { id: parsed.receiptFileId } });
      if (!f) throw new AppError('Uploaded receipt not found.', 400);
      await prisma.uploadedFile.update({ where: { id: f.id }, data: { branchId: parsed.branchId } });
    }

    const direction = parsed.section === 'OTHER_INCOME' ? 'INCOME' : 'EXPENSE';
    const txDate = new Date(`${parsed.transactionDate}T00:00:00+05:30`);
    const istDateStr = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Kolkata',
      year: 'numeric',
      month: '2-digit',
    }).format(txDate);
    const [year, month] = istDateStr.split('-').map(Number);

    const created = await prisma.$transaction(async (tx) => {
      const entry = await tx.accountTransaction.create({
        data: {
          branchId: parsed.branchId,
          section: parsed.section,
          direction,
          title: parsed.title,
          categoryLabel: parsed.categoryLabel ?? null,
          amount: parsed.amount,
          transactionDate: txDate,
          year,
          month,
          paymentMethod: parsed.paymentMethod,
          description: parsed.description ?? null,
          receiptFileId: parsed.receiptFileId ?? null,
          createdById: user.id,
          status: 'CONFIRMED',
        },
        include: { branch: { select: { name: true } } },
      });

      await syncMonthlyBalances(parsed.branchId, year, month, tx);

      await logAudit(
        {
          actorId: user.id,
          branchId: parsed.branchId,
          action: 'ACCOUNT_TRANSACTION_CREATED',
          entityType: 'AccountTransaction',
          entityId: entry.id,
          details: `${parsed.section} | ${parsed.title} | ₹${parsed.amount}`,
        },
        tx
      );

      return entry;
    });

    return jsonOk(created, 201);
  } catch (err) {
    return handleApiError(err);
  }
}
