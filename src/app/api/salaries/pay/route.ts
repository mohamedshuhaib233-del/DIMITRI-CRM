import { NextRequest } from 'next/server';
import { prisma } from '@/lib/prisma';
import { assertBranchAccess, requirePermission, requireSession } from '@/lib/auth';
import { AppError, handleApiError, jsonOk } from '@/lib/api-helpers';
import { salaryPaySchema } from '@/lib/validation';
import { recordSalaryPaymentTx } from '@/lib/finance';
import { logAudit } from '@/lib/audit';

export async function POST(req: NextRequest) {
  try {
    const user = await requireSession();
    const isAccountingStaff = user.role === 'STAFF' && user.staffCategory === 'ACCOUNTING';
    if (user.role !== 'FOUNDER' && user.role !== 'ADMIN' && !isAccountingStaff) {
      throw new AppError('Only Founder, Admins, and Accounting Staff can pay salaries.', 403, 'FORBIDDEN');
    }
    requirePermission(user, 'MANAGE_SALARIES');

    const parsed = salaryPaySchema.parse(await req.json());

    // Prevent users from marking their OWN salary as paid (unless Founder)
    if (parsed.userId === user.id && user.role !== 'FOUNDER') {
      throw new AppError('You cannot mark your own salary as paid.', 403, 'SELF_SALARY_FORBIDDEN');
    }

    const target = await prisma.user.findUnique({ where: { id: parsed.userId } });
    if (!target) throw new AppError('Employee not found.', 404);
    if (target.role === 'ADMIN' && user.role !== 'FOUNDER') {
      throw new AppError('Only the Founder can manage Admin salaries.', 403, 'FORBIDDEN');
    }
    assertBranchAccess(user, target.branchId);

    const result = await recordSalaryPaymentTx({
      userId: parsed.userId,
      year: parsed.year,
      month: parsed.month,
      amount: parsed.amount,
      paymentDate: new Date(`${parsed.paymentDate}T00:00:00+05:30`),
      paymentMethod: parsed.paymentMethod,
      referenceNo: parsed.referenceNo,
      notes: parsed.notes,
      recordedById: user.id,
    });

    await logAudit({
      actorId: user.id,
      branchId: target.branchId,
      action: 'SALARY_PAID',
      entityType: 'SalaryRecord',
      entityId: result.salaryRecord.id,
      details: `${target.fullName} | ${parsed.month}/${parsed.year} | ₹${parsed.amount}`,
    });

    return jsonOk(result, 201);
  } catch (err) {
    return handleApiError(err);
  }
}
