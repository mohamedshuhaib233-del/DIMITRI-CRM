import { prisma } from './prisma';
import type { Prisma } from '@prisma/client';

type TxClient = Prisma.TransactionClient | typeof prisma;

export async function createNotification(
  params: {
    userId: string;
    branchId?: string | null;
    type: string;
    title: string;
    message: string;
    link?: string;
  },
  tx: TxClient = prisma
) {
  return tx.notification.create({
    data: {
      userId: params.userId,
      branchId: params.branchId ?? null,
      type: params.type,
      title: params.title,
      message: params.message,
      link: params.link ?? null,
    },
  });
}

export async function notifyFounder(
  params: {
    branchId?: string | null;
    type: string;
    title: string;
    message: string;
    link?: string;
  },
  tx: TxClient = prisma
) {
  const founders = await tx.user.findMany({
    where: { role: 'FOUNDER', status: 'ACTIVE' },
    select: { id: true },
  });
  for (const f of founders) {
    await createNotification({ ...params, userId: f.id }, tx);
  }
}

export async function notifyBranchAdmins(
  branchId: string,
  params: {
    type: string;
    title: string;
    message: string;
    link?: string;
  },
  tx: TxClient = prisma
) {
  const admins = await tx.user.findMany({
    where: { role: 'ADMIN', branchId, status: 'ACTIVE' },
    select: { id: true },
  });
  for (const a of admins) {
    await createNotification({ ...params, branchId, userId: a.id }, tx);
  }
}
