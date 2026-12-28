import { NextRequest } from 'next/server';
import { verifyRegistrationResponse } from '@simplewebauthn/server';
import { prisma } from '@/lib/prisma';
import { requireSession } from '@/lib/auth';
import { AppError, handleApiError, jsonOk } from '@/lib/api-helpers';
import { getWebAuthnConfig } from '@/lib/webauthn';
import { logAudit } from '@/lib/audit';

export async function POST(req: NextRequest) {
  try {
    const user = await requireSession();
    const body = await req.json();
    const { response, deviceName } = body;
    const { rpID, origin } = getWebAuthnConfig(req.headers.get('origin'));

    const challengeRecord = await prisma.webAuthnChallenge.findFirst({
      where: { userId: user.id, purpose: 'REGISTER', expiresAt: { gt: new Date() } },
      orderBy: { createdAt: 'desc' },
    });
    if (!challengeRecord) {
      throw new AppError('Registration challenge expired. Please try again.', 400);
    }

    const verification = await verifyRegistrationResponse({
      response,
      expectedChallenge: challengeRecord.challenge,
      expectedOrigin: origin,
      expectedRPID: rpID,
    });

    if (!verification.verified || !verification.registrationInfo) {
      throw new AppError('Biometric registration could not be verified.', 400);
    }

    const { credential } = verification.registrationInfo;
    await prisma.passkeyCredential.create({
      data: {
        userId: user.id,
        credentialId: credential.id,
        publicKey: Buffer.from(credential.publicKey).toString('base64url'),
        counter: credential.counter,
        transports: response.response?.transports ? JSON.stringify(response.response.transports) : null,
        deviceName: (typeof deviceName === 'string' && deviceName.trim()) || 'Biometric Device',
      },
    });

    await prisma.webAuthnChallenge.delete({ where: { id: challengeRecord.id } }).catch(() => {});
    await logAudit({ actorId: user.id, branchId: user.branchId, action: 'PASSKEY_ADDED', entityType: 'PasskeyCredential', entityId: credential.id });

    return jsonOk({ verified: true, message: 'Biometric / Passkey login enabled for this device.' });
  } catch (err) {
    return handleApiError(err);
  }
}
