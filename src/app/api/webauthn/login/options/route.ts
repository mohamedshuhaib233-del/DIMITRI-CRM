import { NextRequest } from 'next/server';
import { generateAuthenticationOptions } from '@simplewebauthn/server';
import { prisma } from '@/lib/prisma';
import { handleApiError, jsonOk } from '@/lib/api-helpers';
import { getWebAuthnConfig } from '@/lib/webauthn';

export async function POST(req: NextRequest) {
  try {
    const { rpID } = getWebAuthnConfig(req.headers.get('origin'));

    const options = await generateAuthenticationOptions({
      rpID,
      userVerification: 'preferred',
    });

    await prisma.webAuthnChallenge.create({
      data: {
        challenge: options.challenge,
        purpose: 'LOGIN',
        expiresAt: new Date(Date.now() + 5 * 60 * 1000),
      },
    });

    return jsonOk(options);
  } catch (err) {
    return handleApiError(err);
  }
}
