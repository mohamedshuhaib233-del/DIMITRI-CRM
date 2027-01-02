import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import { cookies } from 'next/headers';
import { prisma } from './prisma';
import { AppError } from './api-helpers';
import { canAccessBranch, getUserPermissions, type Permission } from './permissions';

export const SESSION_COOKIE_NAME = 'dimithri_session';

export interface SessionUser {
  id: string;
  role: 'FOUNDER' | 'ADMIN' | 'STAFF' | 'STUDENT';
  status: string;
  fullName: string;
  registerNumber: string | null;
  phone: string | null;
  email: string | null;
  dateOfBirth: Date | null;
  branchId: string | null;
  branchName: string | null;
  branchSlug: string | null;
  photoFileId: string | null;
  staffCategory: string | null;
  canAccountBook: boolean | null;
  permissions: Set<Permission>;
  permissionsList: Permission[];
  createdAt: Date;
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 12);
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

function hashToken(rawToken: string): string {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
}

export async function createSession(params: {
  userId: string;
  rememberMe?: boolean;
  userAgent?: string | null;
  ipAddress?: string | null;
}) {
  const rawToken = crypto.randomBytes(32).toString('base64url');
  const tokenHash = hashToken(rawToken);
  const ttlMs = params.rememberMe
    ? 90 * 24 * 60 * 60 * 1000 // 90 days persistent PWA login
    : 24 * 60 * 60 * 1000; // 24 hours
  const expiresAt = new Date(Date.now() + ttlMs);

  await prisma.session.create({
    data: {
      userId: params.userId,
      tokenHash,
      rememberMe: Boolean(params.rememberMe),
      expiresAt,
      userAgent: params.userAgent ?? null,
      ipAddress: params.ipAddress ?? null,
    },
  });

  const cookieStore = cookies();
  cookieStore.set(SESSION_COOKIE_NAME, rawToken, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    expires: expiresAt,
    maxAge: Math.floor(ttlMs / 1000),
  });

  return { expiresAt };
}

export async function destroySession() {
  const cookieStore = cookies();
  const rawToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (rawToken) {
    const tokenHash = hashToken(rawToken);
    await prisma.session.deleteMany({ where: { tokenHash } }).catch(() => {});
  }
  cookieStore.set(SESSION_COOKIE_NAME, '', {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 0,
  });
}

export async function getSessionUser(): Promise<SessionUser | null> {
  const cookieStore = cookies();
  const rawToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!rawToken) return null;

  const tokenHash = hashToken(rawToken);
  const session = await prisma.session.findUnique({
    where: { tokenHash },
    include: {
      user: {
        include: {
          branch: true,
          adminProfile: true,
          staffProfile: true,
        },
      },
    },
  });

  if (!session || session.expiresAt < new Date()) {
    if (session) {
      await prisma.session.delete({ where: { id: session.id } }).catch(() => {});
    }
    return null;
  }

  const u = session.user;
  if (u.status !== 'ACTIVE') return null;

  const staffCategory = u.staffProfile?.category ?? null;
  const canAccountBook = u.adminProfile?.canAccountBook ?? null;
  const permissions = await getUserPermissions({
    id: u.id,
    role: u.role,
    staffCategory,
    canAccountBook,
  });

  return {
    id: u.id,
    role: u.role as SessionUser['role'],
    status: u.status,
    fullName: u.fullName,
    registerNumber: u.registerNumber,
    phone: u.phone,
    email: u.email,
    dateOfBirth: u.dateOfBirth,
    branchId: u.branchId,
    branchName: u.branch?.name ?? null,
    branchSlug: u.branch?.slug ?? null,
    photoFileId: u.photoFileId,
    staffCategory,
    canAccountBook,
    permissions,
    permissionsList: Array.from(permissions),
    createdAt: u.createdAt,
  };
}

export async function requireSession(): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) {
    throw new AppError('Authentication required. Please log in.', 401, 'UNAUTHORIZED');
  }
  return user;
}

export function requireRole(user: SessionUser, allowed: SessionUser['role'][]) {
  if (!allowed.includes(user.role)) {
    throw new AppError('You do not have permission to access this resource.', 403, 'FORBIDDEN');
  }
}

export function requirePermission(user: SessionUser, permission: Permission) {
  if (user.role === 'FOUNDER') return;
  if (!user.permissions.has(permission)) {
    throw new AppError(`Missing required permission: ${permission}`, 403, 'FORBIDDEN');
  }
}

export function assertBranchAccess(user: SessionUser, targetBranchId: string | null | undefined) {
  if (!canAccessBranch(user, targetBranchId)) {
    throw new AppError('Access denied for the requested branch.', 403, 'BRANCH_FORBIDDEN');
  }
}

export function sanitizeUserForClient(user: SessionUser) {
  return {
    id: user.id,
    role: user.role,
    status: user.status,
    fullName: user.fullName,
    registerNumber: user.registerNumber,
    phone: user.phone,
    email: user.email,
    dateOfBirth: user.dateOfBirth ? user.dateOfBirth.toISOString() : null,
    branchId: user.branchId,
    branchName: user.branchName,
    branchSlug: user.branchSlug,
    photoFileId: user.photoFileId,
    staffCategory: user.staffCategory,
    canAccountBook: user.canAccountBook,
    permissions: user.permissionsList,
    createdAt: user.createdAt.toISOString(),
  };
}
