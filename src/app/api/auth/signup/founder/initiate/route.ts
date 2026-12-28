import { NextRequest } from 'next/server';
import { prisma } from '@/lib/prisma';
import { AppError, handleApiError, jsonOk } from '@/lib/api-helpers';
import { founderInitiateSchema } from '@/lib/validation';
import { getAuthorizedFounderPhone, normalizeIndianPhone } from '@/lib/constants';
import { issueOtp } from '@/lib/otp';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { phone } = founderInitiateSchema.parse(body);

    const normalized = normalizeIndianPhone(phone);
    const authorized = getAuthorizedFounderPhone();

    // STRICT BACKEND ENFORCEMENT
    if (!normalized || normalized !== authorized) {
      throw new AppError('Unauthorized founder number.', 403, 'UNAUTHORIZED_FOUNDER');
    }

    // Prevent duplicate founder registration
    const existingFounder = await prisma.founderProfile.findFirst({
      where: { isPrimaryFounder: true },
    });
    if (existingFounder) {
      throw new AppError('A primary Founder account already exists. Please use Founder Login.', 409, 'FOUNDER_EXISTS');
    }

    const otpResult = await issueOtp(normalized, 'FOUNDER_SIGNUP');

    return jsonOk({
      normalizedPhone: normalized,
      expiresAt: otpResult.expiresAt.toISOString(),
      provider: otpResult.provider,
      message:
        otpResult.provider === 'console'
          ? 'OTP generated in development mode. Use the verification code shown below or in the server console.'
          : 'A 6-digit OTP has been sent to your authorized mobile number.',
      devOtp: otpResult.devOtp,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
