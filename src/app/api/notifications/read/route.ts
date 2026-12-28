import { NextRequest } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireSession } from '@/lib/auth';
import { handleApiError, jsonOk } from '@/lib/api-helpers';

export async function POST(req: NextRequest) {
  try {
    const user = await requireSession();
    const body = await req.json().catch(() => ({}));
    if (body.markAll) {
      await prisma.notification.updateMany({
        where: { userId: user.id, isRead: false },
        data: { isRead: true },
      });
    } else if (body.id) {
      await prisma.notification.updateMany({
        where: { id: String(body.id), userId: user.id },
        data: { isRead: true },
      });
    }
    const unreadCount = await prisma.notification.count({ where: { userId: user.id, isRead: false } });
    return jsonOk({ unreadCount });
  } catch (err) {
    return handleApiError(err);
  }
}
