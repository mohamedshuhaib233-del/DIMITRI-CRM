import { NextRequest } from 'next/server';
import { prisma } from '@/lib/prisma';
import { assertBranchAccess, requirePermission, requireSession } from '@/lib/auth';
import { AppError, handleApiError, jsonOk } from '@/lib/api-helpers';
import { feePaymentSchema } from '@/lib/validation';
import { recordFeePaymentTx } from '@/lib/finance';
import { logAudit } from '@/lib/audit';

export async function POST(req: NextRequest) {
  try {
    const user = await requireSession();
    requirePermission(user, 'MANAGE_FEES');

    const parsed = feePaymentSchema.parse(await req.json());
    const feeRecord = await prisma.feeRecord.findUnique({ where: { id: parsed.feeRecordId } });
    if (!feeRecord) throw new AppError('Fee record not found.', 404);
    assertBranchAccess(user, feeRecord.branchId);

    const result = await recordFeePaymentTx({
      feeRecordId: parsed.feeRecordId,
      amount: parsed.amount,
      paymentDate: new Date(`${parsed.paymentDate}T00:00:00+05:30`),
      paymentMethod: parsed.paymentMethod,
      receiptNumber: parsed.receiptNumber,
      referenceNo: parsed.referenceNo,
      notes: parsed.notes,
      recordedById: user.id,
    });

    await logAudit({
      actorId: user.id,
      branchId: feeRecord.branchId,
      action: 'FEE_PAYMENT_RECORDED',
      entityType: 'FeePayment',
      entityId: result.payment.id,
      details: `Amount: ₹${parsed.amount} | Receipt: ${result.payment.receiptNumber}`,
    });

    return jsonOk(result, 201);
  } catch (err) {
    return handleApiError(err);
  }
}
