import { NextRequest } from 'next/server';
import { prisma } from '@/lib/prisma';
import { assertBranchAccess, requirePermission, requireSession } from '@/lib/auth';
import { AppError, handleApiError, jsonOk } from '@/lib/api-helpers';
import { syncMonthlyBalances } from '@/lib/finance';
import { logAudit } from '@/lib/audit';
import { getNowISTParts } from '@/lib/constants';
import { z } from 'zod';

const editSalarySchema = z.object({
  userId: z.string().min(1),
  year: z.coerce.number().int().min(2020).max(2100),
  month: z.coerce.number().int().min(1).max(12),
  amount: z.coerce.number().min(0, 'Salary amount cannot be negative'),
  updateBaseSalary: z.boolean().optional(),
});

function canAccessSalaryModule(user: { role: string; staffCategory: string | null }) {
  return (
    user.role === 'FOUNDER' ||
    user.role === 'ADMIN' ||
    (user.role === 'STAFF' && user.staffCategory === 'ACCOUNTING')
  );
}

export async function GET(req: NextRequest) {
  try {
    const user = await requireSession();
    // Founder (Staff + Admin salaries), Branch Admins & Accounting Staff (branch Staff salaries)
    if (!canAccessSalaryModule(user)) {
      throw new AppError('Only Founder, Admins, and Accounting Staff can view salaries.', 403, 'FORBIDDEN');
    }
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
        baseSalary: e.staffProfile?.baseSalary ?? 0,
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

export async function PATCH(req: NextRequest) {
  try {
    const user = await requireSession();
    if (!canAccessSalaryModule(user)) {
      throw new AppError('Only Founder, Admins, and Accounting Staff can edit salaries.', 403, 'FORBIDDEN');
    }
    requirePermission(user, 'MANAGE_SALARIES');

    const parsed = editSalarySchema.parse(await req.json());

    if (parsed.userId === user.id && user.role !== 'FOUNDER') {
      throw new AppError('You cannot edit your own salary.', 403, 'SELF_SALARY_FORBIDDEN');
    }

    const target = await prisma.user.findUnique({
      where: { id: parsed.userId },
      include: { staffProfile: true },
    });
    if (!target || (target.role !== 'STAFF' && target.role !== 'ADMIN')) {
      throw new AppError('Employee not found.', 404);
    }
    if (target.role === 'ADMIN' && user.role !== 'FOUNDER') {
      throw new AppError('Only the Founder can edit Admin salaries.', 403, 'FORBIDDEN');
    }
    if (!target.branchId) {
      throw new AppError('Employee is not assigned to a branch.', 400);
    }
    assertBranchAccess(user, target.branchId);

    const updated = await prisma.$transaction(
      async (tx) => {
        const record = await tx.salaryRecord.upsert({
          where: {
            userId_year_month: {
              userId: target.id,
              year: parsed.year,
              month: parsed.month,
            },
          },
          create: {
            userId: target.id,
            userRole: target.role,
            branchId: target.branchId!,
            year: parsed.year,
            month: parsed.month,
            amount: parsed.amount,
            status: 'PENDING',
            createdById: user.id,
          },
          update: {
            amount: parsed.amount,
          },
        });

        // If already paid, keep the linked SalaryPayment & AccountTransaction in sync
        if (record.status === 'PAID') {
          const latestPayment = await tx.salaryPayment.findFirst({
            where: { salaryRecordId: record.id },
            orderBy: { paymentDate: 'desc' },
          });
          if (latestPayment) {
            await tx.salaryPayment.update({
              where: { id: latestPayment.id },
              data: { amount: parsed.amount },
            });
            const linkedTxn = await tx.accountTransaction.findUnique({
              where: { linkedSalaryPaymentId: latestPayment.id },
            });
            if (linkedTxn) {
              await tx.accountTransaction.update({
                where: { id: linkedTxn.id },
                data: { amount: parsed.amount },
              });
              await syncMonthlyBalances(linkedTxn.branchId, linkedTxn.year, linkedTxn.month, tx);
            }
          }
        }

        if (parsed.updateBaseSalary && target.staffProfile) {
          await tx.staffProfile.update({
            where: { id: target.staffProfile.id },
            data: { baseSalary: parsed.amount },
          });
        }

        return record;
      },
      { maxWait: 10000, timeout: 20000 }
    );

    await logAudit({
      actorId: user.id,
      branchId: target.branchId,
      action: 'SALARY_UPDATED',
      entityType: 'SalaryRecord',
      entityId: updated.id,
      details: `${target.fullName} | ${parsed.month}/${parsed.year} | ₹${parsed.amount}${parsed.updateBaseSalary ? ' (base updated)' : ''}`,
    });

    return jsonOk(updated);
  } catch (err) {
    return handleApiError(err);
  }
}
