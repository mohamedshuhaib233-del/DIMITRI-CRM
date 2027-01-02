import crypto from 'crypto';
import { prisma } from './prisma';
import { AppError } from './api-helpers';

function hashOtp(code: string): string {
  const secret = process.env.SESSION_SECRET ?? 'dimithri-otp-salt';
  return crypto.createHmac('sha256', secret).update(code).digest('hex');
}

export type OtpPurpose = 'FOUNDER_SIGNUP' | 'FOUNDER_RECOVERY' | 'LOGIN_OTP';

export async function issueOtp(phone: string, purpose: OtpPurpose) {
  // Generate cryptographically random 6-digit OTP
  const code = String(crypto.randomInt(100000, 999999));
  const expiresAt = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes

  // Invalidate older unverified OTPs for same phone/purpose
  await prisma.otpVerification.updateMany({
    where: { phone, purpose, usedAt: null },
    data: { usedAt: new Date() },
  });

  const record = await prisma.otpVerification.create({
    data: {
      phone,
      purpose,
      codeHash: hashOtp(code),
      expiresAt,
    },
  });

  const provider = (process.env.SMS_PROVIDER ?? 'console').toLowerCase();

  if (provider === 'twilio' && process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN && process.env.TWILIO_FROM_NUMBER) {
    const auth = Buffer.from(`${process.env.TWILIO_ACCOUNT_SID}:${process.env.TWILIO_AUTH_TOKEN}`).toString('base64');
    const body = new URLSearchParams({
      To: `+91${phone}`,
      From: process.env.TWILIO_FROM_NUMBER,
      Body: `Your DIMITRI DESIGN verification OTP is ${code}. Valid for 10 minutes.`,
    });
    const res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${process.env.TWILIO_ACCOUNT_SID}/Messages.json`, {
      method: 'POST',
      headers: { Authorization: `Basic ${auth}`, 'Content-Type': 'application/x-www-form-urlencoded' },
      body,
    });
    if (!res.ok) {
      throw new AppError('Failed to send OTP via SMS provider.', 502);
    }
    return { id: record.id, expiresAt, devOtp: undefined as string | undefined, provider: 'twilio' };
  }

  if (provider === 'msg91' && process.env.MSG91_AUTH_KEY && process.env.MSG91_TEMPLATE_ID) {
    const params = new URLSearchParams({
      template_id: process.env.MSG91_TEMPLATE_ID.trim(),
      mobile: `91${phone}`,
      otp: code,
      otp_length: '6',
      otp_expiry: '10',
    });
    const res = await fetch(`https://control.msg91.com/api/v5/otp?${params.toString()}`, {
      method: 'POST',
      headers: {
        authkey: process.env.MSG91_AUTH_KEY.trim(),
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({ OTP: code }),
    });
    const msgJson = (await res.json().catch(() => null)) as { type?: string; message?: string } | null;
    if (!res.ok || msgJson?.type === 'error') {
      console.error('[MSG91 OTP ERROR]', res.status, msgJson);
      throw new AppError(
        msgJson?.message
          ? `SMS delivery failed: ${msgJson.message}`
          : 'Failed to send OTP via MSG91.',
        502
      );
    }
    return { id: record.id, expiresAt, devOtp: undefined as string | undefined, provider: 'msg91' };
  }

  // Dev/Console mode (used when SMS credentials are not configured)
  console.log(`\n========================================`);
  console.log(`[DIMITRI DESIGN OTP] ${purpose} for +91 ${phone}: ${code}`);
  console.log(`========================================\n`);

  const allowDevExposure = process.env.NODE_ENV !== 'production' || provider === 'console';
  return {
    id: record.id,
    expiresAt,
    devOtp: allowDevExposure ? code : undefined,
    provider: 'console',
  };
}

export async function verifyOtpCode(
  phone: string,
  purpose: OtpPurpose,
  code: string
) {
  const record = await prisma.otpVerification.findFirst({
    where: { phone, purpose, usedAt: null },
    orderBy: { createdAt: 'desc' },
  });

  if (!record) {
    throw new AppError('No active OTP request found. Please request a new OTP.', 400);
  }
  if (record.expiresAt < new Date()) {
    throw new AppError('OTP has expired. Please request a new OTP.', 400);
  }
  if (record.attempts >= 5) {
    throw new AppError('Too many invalid OTP attempts. Please request a new OTP.', 429);
  }

  const submittedHash = hashOtp(code.trim());
  const valid = crypto.timingSafeEqual(Buffer.from(submittedHash), Buffer.from(record.codeHash));

  if (!valid) {
    await prisma.otpVerification.update({
      where: { id: record.id },
      data: { attempts: { increment: 1 } },
    });
    throw new AppError('Invalid OTP code. Please try again.', 400);
  }

  const updated = await prisma.otpVerification.update({
    where: { id: record.id },
    data: { verified: true, usedAt: new Date() },
  });

  return updated;
}
