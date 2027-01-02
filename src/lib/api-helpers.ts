import { NextResponse } from 'next/server';
import { ZodError } from 'zod';

export class AppError extends Error {
  status: number;
  code?: string;

  constructor(message: string, status = 400, code?: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export function jsonOk<T>(data: T, status = 200) {
  return NextResponse.json({ ok: true, data }, { status });
}

export function jsonError(message: string, status = 400, code?: string, details?: unknown) {
  return NextResponse.json({ ok: false, error: message, code, details }, { status });
}

export function handleApiError(error: unknown) {
  if (
    typeof error === 'object' &&
    error !== null &&
    'digest' in error &&
    (error as { digest?: string }).digest === 'DYNAMIC_SERVER_USAGE'
  ) {
    throw error;
  }
  if (error instanceof AppError) {
    return jsonError(error.message, error.status, error.code);
  }
  if (error instanceof ZodError) {
    const first = error.issues[0];
    const field = first?.path?.join('.') || '';
    const msg = field ? `${field}: ${first.message}` : first?.message || 'Validation error';
    return jsonError(msg, 400, 'VALIDATION_ERROR', error.issues);
  }
  if (typeof error === 'object' && error !== null && 'code' in error) {
    const prismaCode = (error as { code?: string }).code;
    if (prismaCode === 'P2002') {
      return jsonError('A record with this unique value already exists.', 409, 'DUPLICATE_ENTRY');
    }
    if (prismaCode === 'P2025') {
      return jsonError('Requested record was not found.', 404, 'NOT_FOUND');
    }
    if (prismaCode === 'P2024' || prismaCode === 'P2028') {
      return jsonError('Database is busy or timed out. Please wait a second and try again.', 503, 'DB_TIMEOUT');
    }
  }
  console.error('[API Error]', error);
  return jsonError('An unexpected server error occurred.', 500, 'INTERNAL_ERROR');
}

export function parsePagination(searchParams: URLSearchParams, defaultLimit = 25) {
  const page = Math.max(1, Number(searchParams.get('page') ?? 1) || 1);
  const limit = Math.min(100, Math.max(1, Number(searchParams.get('limit') ?? defaultLimit) || defaultLimit));
  const skip = (page - 1) * limit;
  return { page, limit, skip };
}
