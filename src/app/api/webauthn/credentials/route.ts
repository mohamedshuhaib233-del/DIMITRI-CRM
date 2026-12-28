import { NextRequest } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireSession } from '@/lib/auth';
import { AppError, handleApiError, jsonOk } from '@/lib/api-helpers';

export async function GET() {
  try {
    const user = await requireSession();
    const list = await prisma.passkeyCredential.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        deviceName: true,
        createdAt: true,
        lastUsedAt: true,
      },
    });
    return jsonOk(list);
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const user = await requireSession();
    const id = req.nextUrl.searchParams.get('id');
    if (!id) throw new AppError('Passkey ID required.', 400);

    const existing = await prisma.passkeyCredential.findUnique({ where: { id } });
    if (!existing || existing.userId !== user.id) {
      throw new AppError('Passkey not found.', 404);
    }

    await prisma.passkeyCredential.delete({ where: { id } });
    return jsonOk({ deleted: true });
  } catch (err) {
    return handleApiError(err);
  }
}
