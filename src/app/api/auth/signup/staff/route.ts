import { NextRequest } from 'next/server';
import { prisma } from '@/lib/prisma';
import { AppError, handleApiError, jsonOk } from '@/lib/api-helpers';
import { staffSignupSchema } from '@/lib/validation';
import { hashPassword } from '@/lib/auth';
import { notifyBranchAdmins, notifyFounder } from '@/lib/notifications';
import { logAudit } from '@/lib/audit';
import { STAFF_CATEGORY_LABELS, normalizeIndianPhone } from '@/lib/constants';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = staffSignupSchema.parse(body);

    const branch = await prisma.branch.findUnique({ where: { id: parsed.branchId } });
    if (!branch) throw new AppError('Selected branch was not found.', 400);

    const normalizedPhone = normalizeIndianPhone(parsed.phone);
    if (!normalizedPhone) {
      throw new AppError('Enter a valid 10-digit Indian mobile number.', 400);
    }
    const existingPhone = await prisma.user.findUnique({ where: { phone: normalizedPhone } });
    if (existingPhone) {
      throw new AppError('This phone number is already registered.', 409, 'DUPLICATE_PHONE');
    }

    const regNo = parsed.registerNumber.trim().toUpperCase();
    const existing = await prisma.user.findUnique({ where: { registerNumber: regNo } });
    if (existing) {
      throw new AppError('This register number is already registered.', 409, 'DUPLICATE_REGISTER_NUMBER');
    }

    const photo = await prisma.uploadedFile.findUnique({ where: { id: parsed.photoFileId } });
    if (!photo || photo.category !== 'PROFILE_PHOTO') {
      throw new AppError('Valid profile photo upload is required.', 400);
    }

    const passwordHash = await hashPassword(parsed.password);
    const catLabel = STAFF_CATEGORY_LABELS[parsed.category];

    const user = await prisma.$transaction(async (tx) => {
      const created = await tx.user.create({
        data: {
          role: 'STAFF',
          status: 'PENDING_APPROVAL',
          fullName: parsed.fullName.trim(),
          registerNumber: regNo,
          phone: normalizedPhone,
          dateOfBirth: new Date(`${parsed.dateOfBirth}T00:00:00.000Z`),
          passwordHash,
          branchId: branch.id,
          photoFileId: photo.id,
          staffProfile: {
            create: {
              branchId: branch.id,
              category: parsed.category,
              designation: `${catLabel} Staff`,
            },
          },
        },
      });

      await tx.uploadedFile.update({
        where: { id: photo.id },
        data: { ownerUserId: created.id, branchId: branch.id },
      });

      await tx.userApproval.create({
        data: {
          userId: created.id,
          branchId: branch.id,
          status: 'PENDING',
        },
      });

      await notifyFounder(
        {
          branchId: branch.id,
          type: 'APPROVAL',
          title: 'New Staff Approval Request',
          message: `${created.fullName} (${regNo}) registered as ${catLabel} staff for ${branch.name} branch and is awaiting your approval.`,
          link: '/dashboard/founder?tab=users',
        },
        tx
      );

      await notifyBranchAdmins(
        branch.id,
        {
          type: 'REGISTRATION',
          title: 'New Staff Registration',
          message: `${created.fullName} (${regNo}) registered under ${catLabel} category in ${branch.name}.`,
          link: '/dashboard/admin?tab=staffs',
        },
        tx
      );

      await logAudit(
        {
          actorId: created.id,
          branchId: branch.id,
          action: 'STAFF_REGISTERED',
          entityType: 'User',
          entityId: created.id,
          details: `Category: ${parsed.category} | Branch: ${branch.name} | Pending Approval`,
        },
        tx
      );

      return created;
    });

    return jsonOk(
      {
        id: user.id,
        status: user.status,
        message: 'Staff registration submitted successfully. Permissions will activate once approved by the Founder.',
      },
      201
    );
  } catch (err) {
    return handleApiError(err);
  }
}
