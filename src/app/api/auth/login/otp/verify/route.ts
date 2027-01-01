import { NextRequest } from 'next/server';
import { prisma } from '@/lib/prisma';
import { AppError, handleApiError, jsonOk } from '@/lib/api-helpers';
import { otpLoginVerifySchema } from '@/lib/validation';
import { getDashboardPath, normalizeIndianPhone } from '@/lib/constants';
import { verifyOtpCode } from '@/lib/otp';
import { createSession, getSessionUser, sanitizeUserForClient } from '@/lib/auth';
import { logAudit } from '@/lib/audit';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = otpLoginVerifySchema.parse(body);

    const normalized = normalizeIndianPhone(parsed.phone);
    if (!normalized) {
      throw new AppError('Enter a valid 10-digit Indian mobile number.', 400);
    }

    const user = await prisma.user.findUnique({
      where: { phone: normalized },
    });

    if (!user) {
      throw new AppError('No account found with this phone number.', 404, 'ACCOUNT_NOT_FOUND');
    }
    if (user.status === 'PENDING_APPROVAL') {
      throw new AppError('Your account is pending approval by the Founder.', 403, 'PENDING_APPROVAL');
    }
    if (user.status === 'DISABLED') {
      throw new AppError('Your account has been disabled.', 403, 'ACCOUNT_DISABLED');
    }

    // Verify 6-digit OTP
    await verifyOtpCode(normalized, 'LOGIN_OTP', parsed.otp);

    await createSession({
      userId: user.id,
      rememberMe: parsed.rememberMe,
      userAgent: req.headers.get('user-agent'),
      ipAddress: req.headers.get('x-forwarded-for') ?? req.headers.get('x-real-ip') ?? null,
    });

    await logAudit({
      actorId: user.id,
      branchId: user.branchId,
      action: 'LOGIN_OTP',
      entityType: 'User',
      entityId: user.id,
      details: `${user.role} phone OTP login (+91 ${normalized})`,
    });

    const sessionUser = await getSessionUser();
    return jsonOk({
      user: sessionUser ? sanitizeUserForClient(sessionUser) : null,
      redirectTo: getDashboardPath(user.role),
    });
  } catch (err) {
    return handleApiError(err);
  }
}
