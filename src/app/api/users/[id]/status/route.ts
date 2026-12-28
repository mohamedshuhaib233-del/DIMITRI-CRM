import { NextRequest } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requirePermission, requireSession } from '@/lib/auth';
import { AppError, handleApiError, jsonOk } from '@/lib/api-helpers';
import { logAudit } from '@/lib/audit';

export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const actor = await requireSession();
    requirePermission(actor, 'MANAGE_USERS');

    const { status } = await req.json();
    if (!['ACTIVE', 'DISABLED'].includes(status)) {
      throw new AppError('Status must be ACTIVE or DISABLED.', 400);
    }

    const target = await prisma.user.findUnique({ where: { id: params.id } });
    if (!target) throw new AppError('User not found.', 404);
    if (target.role === 'FOUNDER') {
      throw new AppError('Cannot disable the primary Founder account.', 403);
    }

    const updated = await prisma.user.update({
      where: { id: params.id },
      data: { status },
      select: { id: true, fullName: true, status: true, role: true },
    });

    if (status === 'DISABLED') {
      await prisma.session.deleteMany({ where: { userId: target.id } });
    }

    await logAudit({
      actorId: actor.id,
      branchId: target.branchId,
      action: status === 'DISABLED' ? 'USER_DISABLED' : 'USER_REACTIVATED',
      entityType: 'User',
      entityId: target.id,
    });

    return jsonOk(updated);
  } catch (err) {
    return handleApiError(err);
  }
}
