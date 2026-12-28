import { prisma } from '@/lib/prisma';
import { requireSession } from '@/lib/auth';
import { handleApiError, jsonOk } from '@/lib/api-helpers';

export async function GET() {
  try {
    const user = await requireSession();
    const [items, unreadCount] = await Promise.all([
      prisma.notification.findMany({
        where: { userId: user.id },
        orderBy: { createdAt: 'desc' },
        take: 60,
      }),
      prisma.notification.count({
        where: { userId: user.id, isRead: false },
      }),
    ]);

    return jsonOk({ items, unreadCount });
  } catch (err) {
    return handleApiError(err);
  }
}
