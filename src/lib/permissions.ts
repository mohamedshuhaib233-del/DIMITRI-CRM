import { prisma } from './prisma';

export const ALL_PERMISSIONS = [
  'VIEW_ALL_BRANCHES',
  'MANAGE_USERS',
  'APPROVE_ACCOUNTS',
  'MANAGE_PERMISSIONS',
  'VIEW_STUDENTS',
  'MANAGE_STUDENTS',
  'VIEW_STAFF',
  'MANAGE_STAFF',
  'MANAGE_COURSES',
  'MANAGE_ATTENDANCE',
  'VIEW_FEES',
  'MANAGE_FEES',
  'VIEW_SALARIES',
  'MANAGE_SALARIES',
  'VIEW_ACCOUNT_BOOK',
  'MANAGE_ACCOUNT_BOOK',
  'VIEW_REPORTS',
  'EXPORT_REPORTS',
  'VIEW_AUDIT_LOGS',
] as const;

export type Permission = (typeof ALL_PERMISSIONS)[number];

export const PERMISSION_LABELS: Record<Permission, string> = {
  VIEW_ALL_BRANCHES: 'Access All Branches',
  MANAGE_USERS: 'Manage Users (Disable/Reactivate)',
  APPROVE_ACCOUNTS: 'Approve Admin & Staff Accounts',
  MANAGE_PERMISSIONS: 'Manage Role Permissions',
  VIEW_STUDENTS: 'View Students',
  MANAGE_STUDENTS: 'Create/Edit Students',
  VIEW_STAFF: 'View Staff',
  MANAGE_STAFF: 'Create/Edit Staff',
  MANAGE_COURSES: 'Manage Courses',
  MANAGE_ATTENDANCE: 'Mark & Edit Attendance',
  VIEW_FEES: 'View Student Fees',
  MANAGE_FEES: 'Set Fees & Record Payments',
  VIEW_SALARIES: 'View Salaries',
  MANAGE_SALARIES: 'Set & Pay Salaries',
  VIEW_ACCOUNT_BOOK: 'View Branch Account Book',
  MANAGE_ACCOUNT_BOOK: 'Record Account Book Expenses/Transactions',
  VIEW_REPORTS: 'View Financial Reports',
  EXPORT_REPORTS: 'Export PDF & Excel Reports',
  VIEW_AUDIT_LOGS: 'View Audit Logs',
};

export const DEFAULT_ROLE_PERMISSIONS: Record<string, Permission[]> = {
  FOUNDER: [...ALL_PERMISSIONS],
  ADMIN: [
    'VIEW_STUDENTS',
    'MANAGE_STUDENTS',
    'VIEW_STAFF',
    'MANAGE_STAFF',
    'MANAGE_COURSES',
    'MANAGE_ATTENDANCE',
    'VIEW_FEES',
    'MANAGE_FEES',
    'VIEW_SALARIES',
    'MANAGE_SALARIES',
    'VIEW_ACCOUNT_BOOK',
    'MANAGE_ACCOUNT_BOOK',
    'VIEW_REPORTS',
    'EXPORT_REPORTS',
  ],
  STUDENT: [],
};

export const DEFAULT_STAFF_CATEGORY_PERMISSIONS: Record<string, Permission[]> = {
  TEACHING: ['VIEW_STUDENTS'],
  ADMINISTRATION: ['VIEW_STUDENTS', 'MANAGE_STUDENTS', 'VIEW_STAFF', 'MANAGE_ATTENDANCE', 'VIEW_FEES'],
  MANAGING: ['VIEW_STUDENTS'],
  ACCOUNTING: [
    'VIEW_STUDENTS',
    'VIEW_FEES',
    'MANAGE_FEES',
    'VIEW_SALARIES',
    'MANAGE_SALARIES',
    'VIEW_ACCOUNT_BOOK',
    'MANAGE_ACCOUNT_BOOK',
    'VIEW_REPORTS',
    'EXPORT_REPORTS',
  ],
};

export interface PermissionSubject {
  id: string;
  role: string;
  staffCategory?: string | null;
  canAccountBook?: boolean | null;
}

export async function getUserPermissions(user: PermissionSubject): Promise<Set<Permission>> {
  if (user.role === 'FOUNDER') {
    return new Set(ALL_PERMISSIONS);
  }

  const granted = new Set<Permission>();

  // Base defaults
  const base =
    user.role === 'STAFF'
      ? DEFAULT_STAFF_CATEGORY_PERMISSIONS[user.staffCategory ?? ''] ?? []
      : DEFAULT_ROLE_PERMISSIONS[user.role] ?? [];

  for (const p of base) granted.add(p);

  // Admin account book flag check
  if (user.role === 'ADMIN' && user.canAccountBook === false) {
    granted.delete('VIEW_ACCOUNT_BOOK');
    granted.delete('MANAGE_ACCOUNT_BOOK');
  }

  // Apply DB role/category overrides
  const roleOverrides = await prisma.rolePermission.findMany({
    where: {
      userId: null,
      role: user.role,
      OR:
        user.role === 'STAFF' && user.staffCategory
          ? [{ category: user.staffCategory }, { category: null }]
          : [{ category: null }],
    },
  });

  for (const row of roleOverrides) {
    if (row.granted) granted.add(row.permission as Permission);
    else granted.delete(row.permission as Permission);
  }

  // Apply user-specific overrides (highest priority)
  const userOverrides = await prisma.rolePermission.findMany({
    where: { userId: user.id },
  });

  for (const row of userOverrides) {
    if (row.granted) granted.add(row.permission as Permission);
    else granted.delete(row.permission as Permission);
  }

  // Strict hierarchy enforcement:
  // - STUDENTS can ONLY view their own details (no cross-user permissions).
  // - STAFF can view STUDENTS; only ADMINISTRATION staff can view STAFF directory & mark STAFF attendance.
  // - Only ACCOUNTING staff can view/edit/pay branch STAFF salaries (never their own, never Admin salaries).
  // - Staff can NEVER manage staff accounts, manage users, approve accounts, or edit permissions.
  if (user.role === 'STUDENT') {
    return new Set<Permission>();
  }
  if (user.role === 'STAFF') {
    if (user.staffCategory !== 'ADMINISTRATION') {
      granted.delete('VIEW_STAFF');
    }
    if (user.staffCategory !== 'ACCOUNTING') {
      granted.delete('VIEW_SALARIES');
      granted.delete('MANAGE_SALARIES');
    }
    granted.delete('MANAGE_STAFF');
    granted.delete('MANAGE_USERS');
    granted.delete('APPROVE_ACCOUNTS');
    granted.delete('MANAGE_PERMISSIONS');
  }

  return granted;
}

export function canAccessBranch(
  user: { role: string; branchId: string | null; permissions?: Set<Permission> },
  targetBranchId: string | null | undefined
): boolean {
  if (!targetBranchId) return user.role === 'FOUNDER';
  if (user.role === 'FOUNDER') return true;
  if (user.permissions?.has('VIEW_ALL_BRANCHES')) return true;
  return Boolean(user.branchId && user.branchId === targetBranchId);
}
