import { NextRequest } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { AppError, handleApiError, jsonOk } from '@/lib/api-helpers';
import { getAuthorizedFounderPhone, normalizeIndianPhone } from '@/lib/constants';
import { verifyOtpCode } from '@/lib/otp';
import { hashPassword } from '@/lib/auth';
import { logAudit } from '@/lib/audit';

const schema = z
  .object({
    phone: z.string(),
    otp: z.string().regex(/^\d{6}$/),
    newPassword: z.string().min(6),
    confirmPassword: z.string(),
  })
  .refine((d) => d.newPassword === d.confirmPassword, { message: 'Passwords do not match' });

export async function POST(req: NextRequest) {
  try {
    const parsed = schema.parse(await req.json());
    const normalized = normalizeIndianPhone(parsed.phone);
    if (!normalized || normalized !== getAuthorizedFounderPhone()) {
      throw new AppError('Unauthorized founder number.', 403);
    }

    await verifyOtpCode(normalized, 'FOUNDER_RECOVERY', parsed.otp);
    const founder = await prisma.user.findFirst({ where: { role: 'FOUNDER', phone: normalized } });
    if (!founder) throw new AppError('Founder account not found.', 404);

    const passwordHash = await hashPassword(parsed.newPassword);
    await prisma.user.update({ where: { id: founder.id }, data: { passwordHash } });
    await logAudit({ actorId: founder.id, action: 'FOUNDER_PASSWORD_RECOVERED', entityType: 'User', entityId: founder.id });

    return jsonOk({ message: 'Founder password reset successfully. You may now log in.' });
  } catch (err) {
    return handleApiError(err);
  }
}
