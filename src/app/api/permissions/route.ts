import { NextRequest } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireRole, requireSession } from '@/lib/auth';
import { AppError, handleApiError, jsonOk } from '@/lib/api-helpers';
import {
  ALL_PERMISSIONS,
  DEFAULT_ROLE_PERMISSIONS,
  DEFAULT_STAFF_CATEGORY_PERMISSIONS,
  PERMISSION_LABELS,
} from '@/lib/permissions';
import { logAudit } from '@/lib/audit';

export async function GET() {
  try {
    const user = await requireSession();
    requireRole(user, ['FOUNDER']);

    const overrides = await prisma.rolePermission.findMany({ where: { userId: null } });
    const staffUsers = await prisma.user.findMany({
      where: { role: { in: ['ADMIN', 'STAFF'] } },
      select: {
        id: true,
        fullName: true,
        registerNumber: true,
        role: true,
        branch: { select: { name: true } },
        staffProfile: { select: { category: true } },
      },
      orderBy: { fullName: 'asc' },
    });

    return jsonOk({
      allPermissions: ALL_PERMISSIONS.map((key) => ({ key, label: PERMISSION_LABELS[key] })),
      defaults: {
        ADMIN: DEFAULT_ROLE_PERMISSIONS.ADMIN,
        TEACHING: DEFAULT_STAFF_CATEGORY_PERMISSIONS.TEACHING,
        ADMINISTRATION: DEFAULT_STAFF_CATEGORY_PERMISSIONS.ADMINISTRATION,
        MANAGING: DEFAULT_STAFF_CATEGORY_PERMISSIONS.MANAGING,
        ACCOUNTING: DEFAULT_STAFF_CATEGORY_PERMISSIONS.ACCOUNTING,
      },
      overrides,
      users: staffUsers,
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const actor = await requireSession();
    requireRole(actor, ['FOUNDER']);

    const { role, category, userId, permission, granted } = await req.json();
    if (!ALL_PERMISSIONS.includes(permission)) {
      throw new AppError('Invalid permission key.', 400);
    }

    const existing = await prisma.rolePermission.findFirst({
      where: {
        role: role ?? null,
        category: category ?? null,
        userId: userId ?? null,
        permission,
      },
    });

    const record = existing
      ? await prisma.rolePermission.update({
          where: { id: existing.id },
          data: { granted: Boolean(granted) },
        })
      : await prisma.rolePermission.create({
          data: {
            role: role ?? null,
            category: category ?? null,
            userId: userId ?? null,
            permission,
            granted: Boolean(granted),
          },
        });

    await logAudit({
      actorId: actor.id,
      action: 'PERMISSION_UPDATED',
      entityType: 'RolePermission',
      entityId: record.id,
      details: { role, category, userId, permission, granted },
    });

    return jsonOk(record);
  } catch (err) {
    return handleApiError(err);
  }
}
