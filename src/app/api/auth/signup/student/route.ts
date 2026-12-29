import { NextRequest } from 'next/server';
import { prisma } from '@/lib/prisma';
import { AppError, handleApiError, jsonOk } from '@/lib/api-helpers';
import { studentSignupSchema } from '@/lib/validation';
import { hashPassword } from '@/lib/auth';
import { generateStudentFeeRecords } from '@/lib/finance';
import { notifyBranchAdmins, notifyFounder } from '@/lib/notifications';
import { logAudit } from '@/lib/audit';
import { normalizeIndianPhone } from '@/lib/constants';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = studentSignupSchema.parse(body);

    const branch = await prisma.branch.findUnique({ where: { id: parsed.branchId } });
    if (!branch) throw new AppError('Selected branch was not found.', 400);

    const course = await prisma.course.findUnique({ where: { id: parsed.courseId } });
    if (!course) throw new AppError('Selected course was not found.', 400);
    if (course.branchId !== branch.id) {
      throw new AppError('Selected course does not belong to the chosen branch.', 400);
    }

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
    const startDate = new Date(`${parsed.courseStartDate}T00:00:00.000Z`);
    const endDate = new Date(`${parsed.courseEndDate}T00:00:00.000Z`);

    const user = await prisma.$transaction(async (tx) => {
      const created = await tx.user.create({
        data: {
          role: 'STUDENT',
          status: 'ACTIVE',
          fullName: parsed.fullName.trim(),
          registerNumber: regNo,
          phone: normalizedPhone,
          dateOfBirth: new Date(`${parsed.dateOfBirth}T00:00:00.000Z`),
          passwordHash,
          branchId: branch.id,
          photoFileId: photo.id,
          studentProfile: {
            create: {
              branchId: branch.id,
              courseId: course.id,
              courseDuration: parsed.courseDuration,
              courseStartDate: startDate,
              courseEndDate: endDate,
            },
          },
        },
        include: { studentProfile: true },
      });

      const sp = created.studentProfile!;

      await tx.uploadedFile.update({
        where: { id: photo.id },
        data: { ownerUserId: created.id, branchId: branch.id },
      });

      // Automatically enroll into course
      await tx.studentEnrollment.create({
        data: {
          studentId: sp.id,
          courseId: course.id,
          branchId: branch.id,
          status: 'ACTIVE',
        },
      });

      // Automatically generate Admission, Monthly (due 10th), and Other fee records
      await generateStudentFeeRecords(
        {
          studentId: sp.id,
          branchId: branch.id,
          courseName: course.name,
          courseStartDate: startDate,
          courseEndDate: endDate,
          duration: parsed.courseDuration,
          admissionFee: course.admissionFee,
          monthlyFee: course.monthlyFee,
          otherFee: course.otherFee,
          createdById: created.id,
        },
        tx
      );

      // Notify branch admins and founder
      await notifyBranchAdmins(
        branch.id,
        {
          type: 'REGISTRATION',
          title: 'New Student Enrolled',
          message: `${created.fullName} (${regNo}) enrolled in ${course.name} at ${branch.name} branch.`,
          link: '/dashboard/admin?tab=students',
        },
        tx
      );

      await notifyFounder(
        {
          branchId: branch.id,
          type: 'REGISTRATION',
          title: 'New Student Registration',
          message: `${created.fullName} (${regNo}) joined ${course.name} (${branch.name}).`,
          link: '/dashboard/founder?tab=students',
        },
        tx
      );

      await logAudit(
        {
          actorId: created.id,
          branchId: branch.id,
          action: 'STUDENT_REGISTERED',
          entityType: 'StudentProfile',
          entityId: sp.id,
          details: `Course: ${course.name} | Branch: ${branch.name}`,
        },
        tx
      );

      return created;
    });

    return jsonOk(
      {
        id: user.id,
        registerNumber: user.registerNumber,
        message: 'Student registration completed! You have been enrolled and your fee schedule has been created.',
      },
      201
    );
  } catch (err) {
    return handleApiError(err);
  }
}
