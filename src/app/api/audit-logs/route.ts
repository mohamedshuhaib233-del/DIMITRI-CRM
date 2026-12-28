import { prisma } from '@/lib/prisma';
import { requirePermission, requireSession } from '@/lib/auth';
import { handleApiError, jsonOk } from '@/lib/api-helpers';

export async function GET() {
  try {
    const user = await requireSession();
    requirePermission(user, 'VIEW_AUDIT_LOGS');

    const logs = await prisma.auditLog.findMany({
      include: {
        actor: { select: { fullName: true, role: true } },
        branch: { select: { name: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
    return jsonOk(logs);
  } catch (err) {
    return handleApiError(err);
  }
}
