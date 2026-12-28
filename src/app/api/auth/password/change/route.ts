import { NextRequest } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { hashPassword, requireSession, verifyPassword } from '@/lib/auth';
import { AppError, handleApiError, jsonOk } from '@/lib/api-helpers';
import { logAudit } from '@/lib/audit';

const schema = z
  .object({
    currentPassword: z.string().min(1, 'Current password is required'),
    newPassword: z.string().min(6, 'New password must be at least 6 characters'),
    confirmPassword: z.string(),
  })
  .refine((d) => d.newPassword === d.confirmPassword, {
    message: 'New passwords do not match',
    path: ['confirmPassword'],
  });

export async function POST(req: NextRequest) {
  try {
    const session = await requireSession();
    const parsed = schema.parse(await req.json());

    const user = await prisma.user.findUnique({ where: { id: session.id } });
    if (!user) throw new AppError('User not found', 404);

    const valid = await verifyPassword(parsed.currentPassword, user.passwordHash);
    if (!valid) throw new AppError('Current password is incorrect.', 400);

    const newHash = await hashPassword(parsed.newPassword);
    await prisma.user.update({ where: { id: user.id }, data: { passwordHash: newHash } });

    await logAudit({
      actorId: user.id,
      branchId: user.branchId,
      action: 'PASSWORD_CHANGED',
      entityType: 'User',
      entityId: user.id,
    });

    return jsonOk({ message: 'Password updated successfully.' });
  } catch (err) {
    return handleApiError(err);
  }
}
