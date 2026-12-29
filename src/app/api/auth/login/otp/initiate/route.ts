import { NextRequest } from 'next/server';
import { prisma } from '@/lib/prisma';
import { AppError, handleApiError, jsonOk } from '@/lib/api-helpers';
import { otpLoginInitiateSchema } from '@/lib/validation';
import { normalizeIndianPhone } from '@/lib/constants';
import { issueOtp } from '@/lib/otp';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { phone } = otpLoginInitiateSchema.parse(body);

    const normalized = normalizeIndianPhone(phone);
    if (!normalized) {
      throw new AppError('Enter a valid 10-digit Indian mobile number.', 400);
    }

    const user = await prisma.user.findUnique({
      where: { phone: normalized },
      select: {
        id: true,
        role: true,
        status: true,
        fullName: true,
        branch: { select: { name: true } },
      },
    });

    if (!user) {
      throw new AppError(
        'No account found with this phone number. Please Sign Up first or log in with Password and link your phone number in Profile.',
        404,
        'ACCOUNT_NOT_FOUND'
      );
    }

    if (user.status === 'PENDING_APPROVAL') {
      throw new AppError(
        'Your account is pending approval by the Founder. Once approved, you can log in with OTP.',
        403,
        'PENDING_APPROVAL'
      );
    }

    if (user.status === 'DISABLED') {
      throw new AppError(
        'Your account has been disabled. Please contact your branch admin or Founder.',
        403,
        'ACCOUNT_DISABLED'
      );
    }

    const otpResult = await issueOtp(normalized, 'LOGIN_OTP');

    return jsonOk({
      normalizedPhone: normalized,
      role: user.role,
      fullName: user.fullName,
      branchName: user.branch?.name ?? 'ALL BRANCHES',
      expiresAt: otpResult.expiresAt.toISOString(),
      provider: otpResult.provider,
      devOtp: otpResult.devOtp,
      message:
        otpResult.provider === 'console'
          ? 'OTP generated in Dev Mode. Enter the 6-digit code shown below.'
          : `A 6-digit OTP has been sent to +91 ${normalized}.`,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
