import { NextRequest } from 'next/server';
import { generateRegistrationOptions } from '@simplewebauthn/server';
import { prisma } from '@/lib/prisma';
import { requireSession } from '@/lib/auth';
import { handleApiError, jsonOk } from '@/lib/api-helpers';
import { getWebAuthnConfig } from '@/lib/webauthn';

export async function POST(req: NextRequest) {
  try {
    const user = await requireSession();
    const { rpName, rpID } = getWebAuthnConfig(req.headers.get('origin'));

    const existing = await prisma.passkeyCredential.findMany({
      where: { userId: user.id },
      select: { credentialId: true, transports: true },
    });

    const options = await generateRegistrationOptions({
      rpName,
      rpID,
      userName: user.registerNumber ?? user.phone ?? user.fullName,
      userDisplayName: `${user.fullName} (${user.role})`,
      attestationType: 'none',
      excludeCredentials: existing.map((cred) => ({
        id: cred.credentialId,
        transports: cred.transports ? JSON.parse(cred.transports) : undefined,
      })),
      authenticatorSelection: {
        residentKey: 'preferred',
        userVerification: 'preferred',
      },
    });

    await prisma.webAuthnChallenge.create({
      data: {
        challenge: options.challenge,
        userId: user.id,
        purpose: 'REGISTER',
        expiresAt: new Date(Date.now() + 5 * 60 * 1000),
      },
    });

    return jsonOk(options);
  } catch (err) {
    return handleApiError(err);
  }
}
