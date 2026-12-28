import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSessionUser } from '@/lib/auth';
import { readStoredFile } from '@/lib/storage';
import { canAccessBranch } from '@/lib/permissions';

export async function GET(_req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const file = await prisma.uploadedFile.findUnique({ where: { id: params.id } });
    if (!file) {
      return NextResponse.json({ ok: false, error: 'File not found' }, { status: 404 });
    }

    // Expense receipts require authenticated access within branch or founder
    if (file.category === 'EXPENSE_RECEIPT') {
      const user = await getSessionUser();
      if (!user) {
        return NextResponse.json({ ok: false, error: 'Unauthorized' }, { status: 401 });
      }
      if (!canAccessBranch(user, file.branchId)) {
        return NextResponse.json({ ok: false, error: 'Forbidden' }, { status: 403 });
      }
    }

    const buffer = file.dataBase64
      ? Buffer.from(file.dataBase64, 'base64')
      : await readStoredFile(file.storedName);
    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        'Content-Type': file.mimeType,
        'Content-Length': String(buffer.byteLength),
        'Cache-Control': 'private, max-age=3600',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  } catch {
    return NextResponse.json({ ok: false, error: 'File unavailable' }, { status: 404 });
  }
}
