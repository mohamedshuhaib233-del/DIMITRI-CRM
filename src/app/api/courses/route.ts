import { NextRequest } from 'next/server';
import { prisma } from '@/lib/prisma';
import { assertBranchAccess, requirePermission, requireSession } from '@/lib/auth';
import { handleApiError, jsonOk } from '@/lib/api-helpers';
import { courseSchema } from '@/lib/validation';
import { logAudit } from '@/lib/audit';

export async function GET(req: NextRequest) {
  try {
    const user = await requireSession();
    const branchIdParam = req.nextUrl.searchParams.get('branchId');

    const where: Record<string, unknown> = {};
    if (user.role === 'FOUNDER' || user.permissions.has('VIEW_ALL_BRANCHES')) {
      if (branchIdParam && branchIdParam !== 'ALL') where.branchId = branchIdParam;
    } else {
      where.branchId = user.branchId ?? '__none__';
    }

    const courses = await prisma.course.findMany({
      where,
      orderBy: [{ branch: { name: 'asc' } }, { name: 'asc' }],
      include: {
        branch: { select: { id: true, name: true, slug: true } },
        _count: { select: { students: true, enrollments: true } },
      },
    });

    // Attach active student counts in a single grouped query (pooler-safe)
    const courseIds = courses.map((c) => c.id);
    const activeGroups =
      courseIds.length > 0
        ? await prisma.studentProfile.groupBy({
            by: ['courseId'],
            where: { courseId: { in: courseIds }, user: { status: 'ACTIVE' } },
            _count: { _all: true },
          })
        : [];
    const activeByCourse = new Map(activeGroups.map((g) => [g.courseId, g._count._all]));
    const enriched = courses.map((c) => ({
      ...c,
      activeStudents: activeByCourse.get(c.id) ?? 0,
    }));

    return jsonOk(enriched);
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await requireSession();
    requirePermission(user, 'MANAGE_COURSES');

    const parsed = courseSchema.parse(await req.json());
    assertBranchAccess(user, parsed.branchId);

    const course = await prisma.course.create({
      data: {
        name: parsed.name,
        code: parsed.code.toUpperCase(),
        branchId: parsed.branchId,
        duration: parsed.duration,
        startDate: new Date(`${parsed.startDate}T00:00:00.000Z`),
        endDate: new Date(`${parsed.endDate}T00:00:00.000Z`),
        admissionFee: parsed.admissionFee,
        monthlyFee: parsed.monthlyFee,
        otherFee: parsed.otherFee,
        description: parsed.description ?? null,
        status: parsed.status ?? 'ACTIVE',
        createdById: user.id,
      },
      include: { branch: { select: { id: true, name: true } } },
    });

    await logAudit({
      actorId: user.id,
      branchId: course.branchId,
      action: 'COURSE_CREATED',
      entityType: 'Course',
      entityId: course.id,
      details: `${course.name} (${course.code})`,
    });

    return jsonOk(course, 201);
  } catch (err) {
    return handleApiError(err);
  }
}
