import { NextRequest } from 'next/server';
import { prisma } from '@/lib/prisma';
import { AppError, handleApiError, jsonOk } from '@/lib/api-helpers';
import { founderVerifySchema } from '@/lib/validation';
import { getAuthorizedFounderPhone, getDashboardPath, normalizeIndianPhone } from '@/lib/constants';
import { verifyOtpCode } from '@/lib/otp';
import { createSession, getSessionUser, hashPassword, sanitizeUserForClient } from '@/lib/auth';
import { logAudit } from '@/lib/audit';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = founderVerifySchema.parse(body);

    const normalized = normalizeIndianPhone(parsed.phone);
    const authorized = getAuthorizedFounderPhone();

    // STRICT BACKEND ENFORCEMENT
    if (!normalized || normalized !== authorized) {
      throw new AppError('Unauthorized founder number.', 403, 'UNAUTHORIZED_FOUNDER');
    }

    const existingFounder = await prisma.founderProfile.findFirst({
      where: { isPrimaryFounder: true },
    });
    if (existingFounder) {
      throw new AppError('A primary Founder account already exists. Please log in instead.', 409, 'FOUNDER_EXISTS');
    }

    // Verify OTP ownership
    await verifyOtpCode(normalized, 'FOUNDER_SIGNUP', parsed.otp);

    const passwordHash = await hashPassword(parsed.password);
    const fullName = parsed.fullName?.trim() || 'Founder';

    const user = await prisma.$transaction(async (tx) => {
      const created = await tx.user.create({
        data: {
          role: 'FOUNDER',
          status: 'ACTIVE',
          fullName,
          phone: normalized,
          passwordHash,
          branchId: null, // Institution-wide access across all 3 branches
          founderProfile: {
            create: {
              verifiedPhone: normalized,
              phoneVerifiedAt: new Date(),
              isPrimaryFounder: true,
              designation: 'Founder & Managing Trustee',
            },
          },
        },
      });

      await logAudit(
        {
          actorId: created.id,
          action: 'FOUNDER_REGISTERED',
          entityType: 'User',
          entityId: created.id,
          details: 'Primary Founder account verified via OTP and created.',
        },
        tx
      );

      return created;
    });

    await createSession({
      userId: user.id,
      rememberMe: true,
      userAgent: req.headers.get('user-agent'),
      ipAddress: req.headers.get('x-forwarded-for') ?? null,
    });

    const sessionUser = await getSessionUser();
    return jsonOk(
      {
        user: sessionUser ? sanitizeUserForClient(sessionUser) : null,
        redirectTo: getDashboardPath('FOUNDER'),
        message: 'Founder account verified and activated.',
      },
      201
    );
  } catch (err) {
    return handleApiError(err);
  }
}
