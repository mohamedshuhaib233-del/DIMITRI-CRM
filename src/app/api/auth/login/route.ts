import { NextRequest } from 'next/server';
import { prisma } from '@/lib/prisma';
import { createSession, sanitizeUserForClient, verifyPassword, getSessionUser } from '@/lib/auth';
import { AppError, handleApiError, jsonOk } from '@/lib/api-helpers';
import { loginSchema } from '@/lib/validation';
import { getDashboardPath, normalizeIndianPhone } from '@/lib/constants';
import { logAudit } from '@/lib/audit';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = loginSchema.parse(body);

    const userAgent = req.headers.get('user-agent');
    const ipAddress = req.headers.get('x-forwarded-for') ?? req.headers.get('x-real-ip') ?? null;

    if (parsed.role === 'FOUNDER') {
      const normalized = normalizeIndianPhone(parsed.phone);
      if (!normalized) {
        throw new AppError('Enter a valid Indian mobile number.', 400);
      }

      const user = await prisma.user.findFirst({
        where: { phone: normalized, role: 'FOUNDER' },
      });

      if (!user) {
        throw new AppError('Account not found. Please complete Founder signup first.', 404, 'ACCOUNT_NOT_FOUND');
      }
      if (user.status === 'PENDING_APPROVAL') {
        throw new AppError('Your account is pending approval.', 403, 'PENDING_APPROVAL');
      }
      if (user.status === 'DISABLED') {
        throw new AppError('Your account has been disabled. Contact support.', 403, 'ACCOUNT_DISABLED');
      }

      const valid = await verifyPassword(parsed.password, user.passwordHash);
      if (!valid) {
        throw new AppError('Incorrect password.', 401, 'INVALID_PASSWORD');
      }

      await createSession({ userId: user.id, rememberMe: parsed.rememberMe, userAgent, ipAddress });
      await logAudit({ actorId: user.id, action: 'LOGIN', entityType: 'User', entityId: user.id, details: 'Founder password login' });

      const sessionUser = await getSessionUser();
      return jsonOk({
        user: sessionUser ? sanitizeUserForClient(sessionUser) : null,
        redirectTo: getDashboardPath('FOUNDER'),
      });
    }

    // ADMIN, STAFF, STUDENT login
    const userByReg = await prisma.user.findUnique({
      where: { registerNumber: parsed.registerNumber.trim().toUpperCase() },
      include: { branch: true },
    });

    // Try exact case fallback if user typed lowercase or mixed
    const user =
      userByReg ??
      (await prisma.user.findUnique({
        where: { registerNumber: parsed.registerNumber.trim() },
        include: { branch: true },
      }));

    if (!user) {
      throw new AppError('Account not found with this register number.', 404, 'ACCOUNT_NOT_FOUND');
    }

    if (user.role !== parsed.role) {
      throw new AppError(`Incorrect role selected. This register number does not belong to ${parsed.role}.`, 403, 'INCORRECT_ROLE');
    }

    if (user.fullName.trim().toLowerCase() !== parsed.fullName.trim().toLowerCase()) {
      throw new AppError('Account not found: Name does not match the register number.', 401, 'NAME_MISMATCH');
    }

    if (user.branchId !== parsed.branchId) {
      throw new AppError('Incorrect branch selected for this account.', 403, 'INCORRECT_BRANCH');
    }

    if (user.status === 'PENDING_APPROVAL') {
      throw new AppError('Your account is pending approval. Access will be activated once approved by the Founder.', 403, 'PENDING_APPROVAL');
    }

    if (user.status === 'DISABLED') {
      throw new AppError('Your account has been disabled. Please contact your branch administrator or Founder.', 403, 'ACCOUNT_DISABLED');
    }

    const valid = await verifyPassword(parsed.password, user.passwordHash);
    if (!valid) {
      throw new AppError('Incorrect password.', 401, 'INVALID_PASSWORD');
    }

    await createSession({ userId: user.id, rememberMe: parsed.rememberMe, userAgent, ipAddress });
    await logAudit({
      actorId: user.id,
      branchId: user.branchId,
      action: 'LOGIN',
      entityType: 'User',
      entityId: user.id,
      details: `${user.role} password login`,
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
