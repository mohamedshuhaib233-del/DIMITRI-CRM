import { NextRequest } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { assertBranchAccess, requirePermission, requireSession } from '@/lib/auth';
import { AppError, handleApiError, jsonOk } from '@/lib/api-helpers';
import { computeFeeStatus } from '@/lib/finance';
import { logAudit } from '@/lib/audit';

export async function GET(req: NextRequest) {
  try {
    const user = await requireSession();
    requirePermission(user, 'VIEW_FEES');

    const sp = req.nextUrl.searchParams;
    const branchIdParam = sp.get('branchId');
    const feeType = sp.get('feeType');
    const statusFilter = sp.get('status');
    const search = (sp.get('search') ?? '').trim().toLowerCase();

    const where: Record<string, unknown> = {};
    if (user.role === 'FOUNDER' || user.permissions.has('VIEW_ALL_BRANCHES')) {
      if (branchIdParam && branchIdParam !== 'ALL') where.branchId = branchIdParam;
    } else {
      where.branchId = user.branchId ?? '__none__';
    }
    if (feeType && feeType !== 'ALL') where.feeType = feeType;

    const records = await prisma.feeRecord.findMany({
      where,
      include: {
        branch: { select: { id: true, name: true } },
        student: {
          include: {
            course: { select: { id: true, name: true } },
            user: { select: { id: true, fullName: true, registerNumber: true, photoFileId: true } },
          },
        },
        payments: {
          orderBy: { paymentDate: 'desc' },
          include: { recordedBy: { select: { fullName: true } } },
        },
      },
      orderBy: [{ dueDate: 'asc' }],
      take: 300,
    });

    let normalized = records.map((r) => ({
      ...r,
      status: computeFeeStatus(r.totalAmount, r.paidAmount, r.dueDate),
    }));

    if (statusFilter && statusFilter !== 'ALL') {
      normalized = normalized.filter((r) => r.status === statusFilter);
    }
    if (search) {
      normalized = normalized.filter(
        (r) =>
          r.student.user.fullName.toLowerCase().includes(search) ||
          (r.student.user.registerNumber ?? '').toLowerCase().includes(search) ||
          r.title.toLowerCase().includes(search) ||
          r.student.course.name.toLowerCase().includes(search)
      );
    }

    const summary = {
      totalAmount: normalized.reduce((s, r) => s + r.totalAmount, 0),
      totalPaid: normalized.reduce((s, r) => s + r.paidAmount, 0),
      totalBalance: normalized.reduce((s, r) => s + r.balance, 0),
      overdueCount: normalized.filter((r) => r.status === 'OVERDUE').length,
      pendingCount: normalized.filter((r) => r.status === 'PENDING').length,
      paidCount: normalized.filter((r) => r.status === 'PAID').length,
    };

    return jsonOk({ summary, records: normalized });
  } catch (err) {
    return handleApiError(err);
  }
}

const createFeeSchema = z.object({
  studentId: z.string().min(1),
  feeType: z.enum(['ADMISSION', 'MONTHLY', 'OTHER']),
  title: z.string().trim().min(2).max(120),
  totalAmount: z.coerce.number().positive(),
  dueDate: z.string().min(1),
});

export async function POST(req: NextRequest) {
  try {
    const user = await requireSession();
    requirePermission(user, 'MANAGE_FEES');

    const parsed = createFeeSchema.parse(await req.json());
    const student = await prisma.studentProfile.findUnique({ where: { id: parsed.studentId } });
    if (!student) throw new AppError('Student not found.', 404);
    assertBranchAccess(user, student.branchId);

    // Enforce 10th of the month for MONTHLY fee records
    let dueDate = new Date(`${parsed.dueDate}T00:00:00.000Z`);
    let monthKey: string | null = null;
    if (parsed.feeType === 'MONTHLY') {
      dueDate = new Date(Date.UTC(dueDate.getUTCFullYear(), dueDate.getUTCMonth(), 10));
      monthKey = `${dueDate.getUTCFullYear()}-${String(dueDate.getUTCMonth() + 1).padStart(2, '0')}`;
    }

    const record = await prisma.feeRecord.create({
      data: {
        studentId: student.id,
        branchId: student.branchId,
        feeType: parsed.feeType,
        title: parsed.title,
        monthKey,
        totalAmount: parsed.totalAmount,
        paidAmount: 0,
        balance: parsed.totalAmount,
        dueDate,
        status: computeFeeStatus(parsed.totalAmount, 0, dueDate),
        createdById: user.id,
      },
    });

    await logAudit({
      actorId: user.id,
      branchId: student.branchId,
      action: 'FEE_CREATED',
      entityType: 'FeeRecord',
      entityId: record.id,
      details: `${parsed.title}: ₹${parsed.totalAmount}`,
    });

    return jsonOk(record, 201);
  } catch (err) {
    return handleApiError(err);
  }
}
