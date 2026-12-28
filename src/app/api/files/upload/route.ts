import { NextRequest } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { AppError, handleApiError, jsonOk } from '@/lib/api-helpers';
import { saveUploadedFile } from '@/lib/storage';

export async function POST(req: NextRequest) {
  try {
    const formData = await req.formData();
    const file = formData.get('file');
    const categoryRaw = String(formData.get('category') ?? 'PROFILE_PHOTO');
    const category = categoryRaw === 'EXPENSE_RECEIPT' ? 'EXPENSE_RECEIPT' : 'PROFILE_PHOTO';

    if (!(file instanceof File)) {
      throw new AppError('No file provided.', 400);
    }

    const sessionUser = await getSessionUser();
    // Expense receipts require authenticated session; profile photos are allowed during signup
    if (category === 'EXPENSE_RECEIPT' && !sessionUser) {
      throw new AppError('Authentication required to upload receipts.', 401);
    }

    const saved = await saveUploadedFile({
      file,
      category,
      ownerUserId: sessionUser?.id ?? null,
      branchId: sessionUser?.branchId ?? null,
    });

    return jsonOk(
      {
        id: saved.id,
        url: `/api/files/${saved.id}`,
        originalName: saved.originalName,
        mimeType: saved.mimeType,
        sizeBytes: saved.sizeBytes,
      },
      201
    );
  } catch (err) {
    return handleApiError(err);
  }
}
