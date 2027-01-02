import type { UserRole } from './constants';

export interface SavedAccount {
  role: UserRole;
  fullName: string;
  phone: string | null;
  registerNumber: string | null;
  branchId: string | null;
  branchName: string | null;
  photoFileId: string | null;
}

const STORAGE_KEY = 'dd_saved_account';

/**
 * Persists only non-sensitive account metadata (NEVER passwords) so returning
 * users on this device can unlock their dashboard using just their signup password.
 */
export function saveRememberedAccount(user: Partial<SavedAccount> | null | undefined) {
  if (typeof window === 'undefined' || !user || !user.role || !user.fullName) return;
  try {
    const payload: SavedAccount = {
      role: user.role,
      fullName: user.fullName,
      phone: user.phone ?? null,
      registerNumber: user.registerNumber ?? null,
      branchId: user.branchId ?? null,
      branchName: user.branchName ?? null,
      photoFileId: user.photoFileId ?? null,
    };
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore storage quota/privacy mode errors
  }
}

export function loadRememberedAccount(): SavedAccount | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SavedAccount>;
    if (!parsed.role || !parsed.fullName) return null;
    if (parsed.role === 'FOUNDER' && !parsed.phone) return null;
    if (parsed.role !== 'FOUNDER' && (!parsed.registerNumber || !parsed.branchId)) return null;
    return {
      role: parsed.role,
      fullName: parsed.fullName,
      phone: parsed.phone ?? null,
      registerNumber: parsed.registerNumber ?? null,
      branchId: parsed.branchId ?? null,
      branchName: parsed.branchName ?? null,
      photoFileId: parsed.photoFileId ?? null,
    };
  } catch {
    return null;
  }
}

export function clearRememberedAccount() {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignore
  }
}
