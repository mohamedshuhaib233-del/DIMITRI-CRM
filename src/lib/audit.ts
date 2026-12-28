import { prisma } from './prisma';
import type { Prisma } from '@prisma/client';

type TxClient = Prisma.TransactionClient | typeof prisma;

export async function logAudit(
  params: {
    actorId?: string | null;
    branchId?: string | null;
    action: string;
    entityType: string;
    entityId?: string | null;
    details?: Record<string, unknown> | string;
  },
  tx: TxClient = prisma
) {
  try {
    await tx.auditLog.create({
      data: {
        actorId: params.actorId ?? null,
        branchId: params.branchId ?? null,
        action: params.action,
        entityType: params.entityType,
        entityId: params.entityId ?? null,
        details:
          typeof params.details === 'string'
            ? params.details
            : params.details
              ? JSON.stringify(params.details)
              : null,
      },
    });
  } catch (err) {
    console.error('[AuditLog]', err);
  }
}
