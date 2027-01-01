import { NextRequest } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requirePermission, requireSession } from '@/lib/auth';
import { AppError, handleApiError, jsonOk } from '@/lib/api-helpers';
import { createNotification } from '@/lib/notifications';
import { logAudit } from '@/lib/audit';

export async function GET() {
  try {
    const user = await requireSession();
    requirePermission(user, 'APPROVE_ACCOUNTS');

    const approvals = await prisma.userApproval.findMany({
      include: {
        user: {
          include: {
            branch: { select: { id: true, name: true } },
            staffProfile: true,
            adminProfile: true,
          },
        },
        decidedBy: { select: { fullName: true } },
      },
      orderBy: { requestedAt: 'desc' },
    });

    // Always place PENDING approval requests first
    const statusOrder: Record<string, number> = { PENDING: 0, APPROVED: 1, REJECTED: 2 };
    approvals.sort((a, b) => (statusOrder[a.status] ?? 9) - (statusOrder[b.status] ?? 9));

    return jsonOk(approvals);
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const actor = await requireSession();
    requirePermission(actor, 'APPROVE_ACCOUNTS');

    const { approvalId, decision, notes } = await req.json();
    if (!approvalId || (decision !== 'APPROVE' && decision !== 'REJECT')) {
      throw new AppError('Valid approvalId and decision (APPROVE/REJECT) are required.', 400);
    }

    const approval = await prisma.userApproval.findUnique({
      where: { id: approvalId },
      include: { user: true },
    });
    if (!approval) throw new AppError('Approval request not found.', 404);

    const newUserStatus = decision === 'APPROVE' ? 'ACTIVE' : 'DISABLED';
    const newApprovalStatus = decision === 'APPROVE' ? 'APPROVED' : 'REJECTED';

    await prisma.$transaction(async (tx) => {
      await tx.userApproval.update({
        where: { id: approval.id },
        data: {
          status: newApprovalStatus,
          decidedById: actor.id,
          decidedAt: new Date(),
          notes: notes ?? null,
        },
      });

      await tx.user.update({
        where: { id: approval.userId },
        data: { status: newUserStatus },
      });

      await createNotification(
        {
          userId: approval.userId,
          branchId: approval.branchId,
          type: 'APPROVAL',
          title: decision === 'APPROVE' ? 'Account Approved' : 'Account Rejected',
          message:
            decision === 'APPROVE'
              ? 'Your account has been approved by the Founder. You can now log in and access your dashboard.'
              : `Your registration request was rejected.${notes ? ` Reason: ${notes}` : ''}`,
        },
        tx
      );

      await logAudit(
        {
          actorId: actor.id,
          branchId: approval.branchId,
          action: decision === 'APPROVE' ? 'ACCOUNT_APPROVED' : 'ACCOUNT_REJECTED',
          entityType: 'User',
          entityId: approval.userId,
        },
        tx
      );
    });

    return jsonOk({ status: newApprovalStatus, userStatus: newUserStatus });
  } catch (err) {
    return handleApiError(err);
  }
}
