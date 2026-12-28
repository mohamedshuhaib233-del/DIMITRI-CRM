import { NextRequest } from 'next/server';
import { prisma } from '@/lib/prisma';
import { assertBranchAccess, requirePermission, requireSession } from '@/lib/auth';
import { AppError, handleApiError, jsonOk } from '@/lib/api-helpers';
import { logAudit } from '@/lib/audit';

export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const user = await requireSession();
    requirePermission(user, 'MANAGE_COURSES');

    const existing = await prisma.course.findUnique({ where: { id: params.id } });
    if (!existing) throw new AppError('Course not found.', 404);
    assertBranchAccess(user, existing.branchId);

    const body = await req.json();
    const updated = await prisma.course.update({
      where: { id: params.id },
      data: {
        ...(body.name ? { name: String(body.name).trim() } : {}),
        ...(body.duration ? { duration: String(body.duration) } : {}),
        ...(body.startDate ? { startDate: new Date(`${body.startDate}T00:00:00.000Z`) } : {}),
        ...(body.endDate ? { endDate: new Date(`${body.endDate}T00:00:00.000Z`) } : {}),
        ...(body.admissionFee !== undefined ? { admissionFee: Number(body.admissionFee) } : {}),
        ...(body.monthlyFee !== undefined ? { monthlyFee: Number(body.monthlyFee) } : {}),
        ...(body.otherFee !== undefined ? { otherFee: Number(body.otherFee) } : {}),
        ...(body.description !== undefined ? { description: body.description } : {}),
        ...(body.status ? { status: String(body.status) } : {}),
      },
    });

    await logAudit({
      actorId: user.id,
      branchId: existing.branchId,
      action: 'COURSE_UPDATED',
      entityType: 'Course',
      entityId: updated.id,
    });

    return jsonOk(updated);
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(_req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const user = await requireSession();
    requirePermission(user, 'MANAGE_COURSES');

    const existing = await prisma.course.findUnique({
      where: { id: params.id },
      include: { _count: { select: { students: true } } },
    });
    if (!existing) throw new AppError('Course not found.', 404);
    assertBranchAccess(user, existing.branchId);

    if (existing._count.students > 0) {
      throw new AppError('Cannot delete a course that has enrolled students. Mark it as COMPLETED or INACTIVE instead.', 400);
    }

    await prisma.course.delete({ where: { id: params.id } });
    return jsonOk({ deleted: true });
  } catch (err) {
    return handleApiError(err);
  }
}
