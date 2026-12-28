import { NextRequest } from 'next/server';
import { prisma } from '@/lib/prisma';
import { AppError, handleApiError, jsonOk } from '@/lib/api-helpers';
import { founderInitiateSchema } from '@/lib/validation';
import { getAuthorizedFounderPhone, normalizeIndianPhone } from '@/lib/constants';
import { issueOtp } from '@/lib/otp';

export async function POST(req: NextRequest) {
  try {
    const { phone } = founderInitiateSchema.parse(await req.json());
    const normalized = normalizeIndianPhone(phone);
    if (!normalized || normalized !== getAuthorizedFounderPhone()) {
      throw new AppError('Unauthorized founder number.', 403);
    }

    const founder = await prisma.user.findFirst({ where: { role: 'FOUNDER', phone: normalized } });
    if (!founder) {
      throw new AppError('No Founder account found yet. Please sign up first.', 404);
    }

    const res = await issueOtp(normalized, 'FOUNDER_RECOVERY');
    return jsonOk({
      normalizedPhone: normalized,
      expiresAt: res.expiresAt.toISOString(),
      provider: res.provider,
      devOtp: res.devOtp,
      message: res.provider === 'console' ? 'Recovery OTP generated (Dev Mode).' : 'Recovery OTP sent via SMS.',
    });
  } catch (err) {
    return handleApiError(err);
  }
}
