import path from 'path';
import fs from 'fs/promises';
import crypto from 'crypto';
import { prisma } from './prisma';
import { AppError } from './api-helpers';

const ALLOWED_IMAGE_TYPES: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/jpg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
};

const ALLOWED_RECEIPT_TYPES: Record<string, string> = {
  ...ALLOWED_IMAGE_TYPES,
  'application/pdf': '.pdf',
};

const MAX_PHOTO_BYTES = 5 * 1024 * 1024; // 5MB
const MAX_RECEIPT_BYTES = 10 * 1024 * 1024; // 10MB

export function getStorageDir(): string {
  const rel = process.env.LOCAL_STORAGE_DIR ?? './storage/uploads';
  return path.resolve(process.cwd(), rel);
}

function checkMagicBytes(buf: Buffer, mimeType: string): boolean {
  if (buf.length < 4) return false;
  if (mimeType === 'image/jpeg' || mimeType === 'image/jpg') {
    return buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  }
  if (mimeType === 'image/png') {
    return buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47;
  }
  if (mimeType === 'image/webp') {
    return buf.length >= 12 && buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WEBP';
  }
  if (mimeType === 'application/pdf') {
    return buf.toString('ascii', 0, 4) === '%PDF';
  }
  return false;
}

export async function saveUploadedFile(params: {
  file: File;
  category: 'PROFILE_PHOTO' | 'EXPENSE_RECEIPT';
  ownerUserId?: string | null;
  branchId?: string | null;
}) {
  const { file, category, ownerUserId, branchId } = params;
  const allowed = category === 'PROFILE_PHOTO' ? ALLOWED_IMAGE_TYPES : ALLOWED_RECEIPT_TYPES;
  const maxBytes = category === 'PROFILE_PHOTO' ? MAX_PHOTO_BYTES : MAX_RECEIPT_BYTES;

  const mimeType = file.type.toLowerCase();
  const ext = allowed[mimeType];
  if (!ext) {
    throw new AppError(
      category === 'PROFILE_PHOTO'
        ? 'Invalid image type. Only JPG, PNG, and WebP photos are allowed.'
        : 'Invalid file type. Only JPG, PNG, WebP, and PDF files are allowed.',
      400
    );
  }
  if (file.size === 0 || file.size > maxBytes) {
    throw new AppError(
      category === 'PROFILE_PHOTO'
        ? 'Profile photo must be under 5 MB.'
        : 'Receipt file must be under 10 MB.',
      400
    );
  }

  const arrayBuffer = await file.arrayBuffer();
  const buffer = Buffer.from(arrayBuffer);

  if (!checkMagicBytes(buffer, mimeType)) {
    throw new AppError('File content does not match its declared file type.', 400);
  }

  const useDatabaseStorage =
    Boolean(process.env.VERCEL) || (process.env.STORAGE_DRIVER ?? '').toLowerCase() === 'database';

  const storedName = `${crypto.randomUUID()}${ext}`;
  let dataBase64: string | null = null;

  if (useDatabaseStorage) {
    dataBase64 = buffer.toString('base64');
  } else {
    const dir = getStorageDir();
    await fs.mkdir(dir, { recursive: true });
    const safePath = path.join(dir, path.basename(storedName));
    await fs.writeFile(safePath, buffer);
  }

  const record = await prisma.uploadedFile.create({
    data: {
      originalName: file.name.slice(0, 120),
      storedName,
      mimeType,
      sizeBytes: file.size,
      category,
      ownerUserId: ownerUserId ?? null,
      branchId: branchId ?? null,
      dataBase64,
    },
  });

  return record;
}

export async function readStoredFile(storedName: string): Promise<Buffer> {
  const dir = getStorageDir();
  const safePath = path.join(dir, path.basename(storedName));
  return fs.readFile(safePath);
}

export async function deleteStoredFile(fileId: string) {
  const record = await prisma.uploadedFile.findUnique({ where: { id: fileId } });
  if (!record) return;
  const dir = getStorageDir();
  const safePath = path.join(dir, path.basename(record.storedName));
  await fs.unlink(safePath).catch(() => {});
  await prisma.uploadedFile.delete({ where: { id: fileId } }).catch(() => {});
}
