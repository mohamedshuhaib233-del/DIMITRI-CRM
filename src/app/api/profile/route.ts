import { NextRequest } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { requireSession } from '@/lib/auth';
import { AppError, handleApiError, jsonOk } from '@/lib/api-helpers';
import { logAudit } from '@/lib/audit';
import { normalizeIndianPhone } from '@/lib/constants';

export async function GET() {
  try {
    const session = await requireSession();
    const user = await prisma.user.findUnique({
      where: { id: session.id },
      include: {
        branch: true,
        founderProfile: true,
        adminProfile: true,
        staffProfile: true,
        studentProfile: { include: { course: true } },
      },
    });
    if (!user) throw new AppError('User not found', 404);

    return jsonOk({
      id: user.id,
      role: user.role,
      status: user.status,
      fullName: user.fullName,
      registerNumber: user.registerNumber,
      phone: user.phone,
      email: user.email,
      dateOfBirth: user.dateOfBirth,
      photoFileId: user.photoFileId,
      branch: user.branch,
      createdAt: user.createdAt,
      founderProfile: user.founderProfile,
      adminProfile: user.adminProfile,
      staffProfile: user.staffProfile,
      studentProfile: user.studentProfile,
      permissions: session.permissionsList,
    });
  } catch (err) {
    return handleApiError(err);
  }
}

const updateSchema = z.object({
  photoFileId: z.string().nullable().optional(),
  email: z.string().email().nullable().optional().or(z.literal('')),
  phone: z.string().trim().min(10).max(20).optional().or(z.literal('')),
  fullName: z.string().trim().min(2).max(120).optional(),
  guardianName: z.string().trim().max(120).optional(),
  guardianPhone: z.string().trim().max(25).optional(),
  address: z.string().trim().max(300).optional(),
});

export async function PATCH(req: NextRequest) {
  try {
    const session = await requireSession();
    const parsed = updateSchema.parse(await req.json());

    // Sensitive fields (role, branchId, staffCategory, status) are strictly immutable here.
    const updateData: Record<string, unknown> = {};
    if (parsed.photoFileId !== undefined) {
      if (parsed.photoFileId) {
        const f = await prisma.uploadedFile.findUnique({ where: { id: parsed.photoFileId } });
        if (!f || f.category !== 'PROFILE_PHOTO') throw new AppError('Invalid profile photo.', 400);
        await prisma.uploadedFile.update({
          where: { id: f.id },
          data: { ownerUserId: session.id, branchId: session.branchId },
        });
      }
      updateData.photoFileId = parsed.photoFileId;
    }
    if (parsed.email !== undefined) {
      updateData.email = parsed.email || null;
    }
    if (parsed.phone && session.role !== 'FOUNDER') {
      const normalized = normalizeIndianPhone(parsed.phone);
      if (!normalized) {
        throw new AppError('Enter a valid 10-digit Indian mobile number.', 400);
      }
      const existing = await prisma.user.findUnique({ where: { phone: normalized } });
      if (existing && existing.id !== session.id) {
        throw new AppError('This phone number is already linked to another account.', 409, 'DUPLICATE_PHONE');
      }
      updateData.phone = normalized;
    }
    // Only Founder can freely edit own fullName; others preserve identity matching login
    if (parsed.fullName && session.role === 'FOUNDER') {
      updateData.fullName = parsed.fullName;
    }

    const updated = await prisma.user.update({
      where: { id: session.id },
      data: updateData,
      select: { id: true, fullName: true, email: true, phone: true, photoFileId: true },
    });

    if (session.role === 'STUDENT' && (parsed.guardianName !== undefined || parsed.guardianPhone !== undefined || parsed.address !== undefined)) {
      await prisma.studentProfile.update({
        where: { userId: session.id },
        data: {
          guardianName: parsed.guardianName,
          guardianPhone: parsed.guardianPhone,
          address: parsed.address,
        },
      });
    }

    await logAudit({
      actorId: session.id,
      branchId: session.branchId,
      action: 'PROFILE_UPDATED',
      entityType: 'User',
      entityId: session.id,
    });

    return jsonOk({ user: updated, message: 'Profile updated.' });
  } catch (err) {
    return handleApiError(err);
  }
}
