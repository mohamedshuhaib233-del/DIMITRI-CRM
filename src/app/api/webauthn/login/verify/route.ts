import { NextRequest } from 'next/server';
import { verifyAuthenticationResponse } from '@simplewebauthn/server';
import { prisma } from '@/lib/prisma';
import { createSession, getSessionUser, sanitizeUserForClient } from '@/lib/auth';
import { AppError, handleApiError, jsonOk } from '@/lib/api-helpers';
import { getWebAuthnConfig } from '@/lib/webauthn';
import { getDashboardPath } from '@/lib/constants';
import { logAudit } from '@/lib/audit';

export async function POST(req: NextRequest) {
  try {
    const { response } = await req.json();
    const { rpID, origin } = getWebAuthnConfig(req.headers.get('origin'));

    const passkey = await prisma.passkeyCredential.findUnique({
      where: { credentialId: response?.id },
      include: { user: true },
    });
    if (!passkey) {
      throw new AppError('Passkey not recognized. Please log in with your password first.', 404);
    }
    if (passkey.user.status !== 'ACTIVE') {
      throw new AppError('Account is not active.', 403);
    }

    const challengeRecord = await prisma.webAuthnChallenge.findFirst({
      where: { purpose: 'LOGIN', expiresAt: { gt: new Date() } },
      orderBy: { createdAt: 'desc' },
    });
    if (!challengeRecord) {
      throw new AppError('Authentication challenge expired. Please try again.', 400);
    }

    const verification = await verifyAuthenticationResponse({
      response,
      expectedChallenge: challengeRecord.challenge,
      expectedOrigin: origin,
      expectedRPID: rpID,
      credential: {
        id: passkey.credentialId,
        publicKey: Buffer.from(passkey.publicKey, 'base64url'),
        counter: passkey.counter,
        transports: passkey.transports ? JSON.parse(passkey.transports) : undefined,
      },
    });

    if (!verification.verified) {
      throw new AppError('Biometric authentication failed.', 401);
    }

    await prisma.passkeyCredential.update({
      where: { id: passkey.id },
      data: { counter: verification.authenticationInfo.newCounter, lastUsedAt: new Date() },
    });
    await prisma.webAuthnChallenge.delete({ where: { id: challengeRecord.id } }).catch(() => {});

    await createSession({
      userId: passkey.userId,
      rememberMe: true,
      userAgent: req.headers.get('user-agent'),
      ipAddress: req.headers.get('x-forwarded-for') ?? null,
    });
    await logAudit({
      actorId: passkey.userId,
      branchId: passkey.user.branchId,
      action: 'LOGIN_PASSKEY',
      entityType: 'User',
      entityId: passkey.userId,
    });

    const sessionUser = await getSessionUser();
    return jsonOk({
      user: sessionUser ? sanitizeUserForClient(sessionUser) : null,
      redirectTo: getDashboardPath(passkey.user.role),
    });
  } catch (err) {
    return handleApiError(err);
  }
}
