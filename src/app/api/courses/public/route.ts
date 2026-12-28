import { NextRequest } from 'next/server';
import { prisma } from '@/lib/prisma';
import { handleApiError, jsonOk } from '@/lib/api-helpers';

export async function GET(req: NextRequest) {
  try {
    const branchId = req.nextUrl.searchParams.get('branchId');
    if (!branchId) return jsonOk([]);

    const courses = await prisma.course.findMany({
      where: { branchId, status: 'ACTIVE' },
      orderBy: { name: 'asc' },
      select: {
        id: true,
        name: true,
        code: true,
        duration: true,
        startDate: true,
        endDate: true,
        admissionFee: true,
        monthlyFee: true,
        otherFee: true,
        branchId: true,
      },
    });
    return jsonOk(courses);
  } catch (err) {
    return handleApiError(err);
  }
}
