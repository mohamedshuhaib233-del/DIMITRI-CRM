export const BRAND = {
  name: 'DIMITRI DESIGN',
  subtitle: 'Education Management System',
  colors: {
    primary: '#455230',
    darkOlive: '#303B22',
    oliveHover: '#566541',
    lightOlive: '#DCE1CF',
    mutedOlive: '#82906D',
    paleOlive: '#B5BF9F',
    secondary: '#EBEBD8',
    offWhite: '#F8F8F0',
    white: '#FFFFFF',
    mainText: '#26301C',
    secondaryText: '#6B725E',
    border: '#D2D5C1',
    success: '#16A34A',
    warning: '#D97706',
    error: '#DC2626',
  },
} as const;

export const ATTENDANCE_STATUSES = ['PRESENT', 'HALF_DAY', 'LATE', 'ABSENT', 'LEAVE'] as const;
export type AttendanceStatus = (typeof ATTENDANCE_STATUSES)[number];

export const STUDENT_ATTENDANCE_STATUSES = ['PRESENT', 'ABSENT', 'LEAVE'] as const;
export const STAFF_ATTENDANCE_STATUSES = ['PRESENT', 'HALF_DAY', 'LATE', 'ABSENT', 'LEAVE'] as const;

export const ATTENDANCE_STATUS_LABELS: Record<string, string> = {
  PRESENT: 'Present',
  HALF_DAY: 'Half Day',
  LATE: 'Late',
  ABSENT: 'Absent',
  LEAVE: 'Leave',
  NOT_MARKED: 'Not Marked',
};

export const ROLES = ['FOUNDER', 'ADMIN', 'STAFF', 'STUDENT'] as const;
export type UserRole = (typeof ROLES)[number];

export const STAFF_CATEGORIES = ['TEACHING', 'ADMINISTRATION', 'MANAGING', 'ACCOUNTING'] as const;
export type StaffCategory = (typeof STAFF_CATEGORIES)[number];

export const STAFF_CATEGORY_LABELS: Record<StaffCategory, string> = {
  TEACHING: 'Teaching',
  ADMINISTRATION: 'Administration',
  MANAGING: 'Managing',
  ACCOUNTING: 'Accounting',
};

export const ROLE_LABELS: Record<UserRole, string> = {
  FOUNDER: 'Founder',
  ADMIN: 'Admin',
  STAFF: 'Staff',
  STUDENT: 'Student',
};

export const COURSE_DURATIONS = ['8_MONTHS', '1_YEAR', '2_YEARS', '3_YEARS'] as const;
export type CourseDuration = (typeof COURSE_DURATIONS)[number];

export const COURSE_DURATION_LABELS: Record<CourseDuration, string> = {
  '8_MONTHS': '8 Months',
  '1_YEAR': '1 Year',
  '2_YEARS': '2 Years',
  '3_YEARS': '3 Years',
};

export const COURSE_DURATION_MONTHS: Record<CourseDuration, number> = {
  '8_MONTHS': 8,
  '1_YEAR': 12,
  '2_YEARS': 24,
  '3_YEARS': 36,
};

export const MONTHS = [
  { value: 1, label: 'January', short: 'Jan' },
  { value: 2, label: 'February', short: 'Feb' },
  { value: 3, label: 'March', short: 'Mar' },
  { value: 4, label: 'April', short: 'Apr' },
  { value: 5, label: 'May', short: 'May' },
  { value: 6, label: 'June', short: 'Jun' },
  { value: 7, label: 'July', short: 'Jul' },
  { value: 8, label: 'August', short: 'Aug' },
  { value: 9, label: 'September', short: 'Sep' },
  { value: 10, label: 'October', short: 'Oct' },
  { value: 11, label: 'November', short: 'Nov' },
  { value: 12, label: 'December', short: 'Dec' },
] as const;

export const PAYMENT_METHODS = ['CASH', 'UPI', 'BANK_TRANSFER', 'OTHER'] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  CASH: 'Cash',
  UPI: 'UPI',
  BANK_TRANSFER: 'Bank Transfer',
  OTHER: 'Other',
};

export const ACCOUNT_SECTIONS = [
  'FEE_INCOME',
  'STAFF_SALARY',
  'ADMIN_SALARY',
  'GENERAL_EXPENSE',
  'MAINTENANCE_EXPENSE',
  'OTHER_INCOME',
  'OTHER_EXPENSE',
] as const;

export const ACCOUNT_SECTION_LABELS: Record<string, string> = {
  FEE_INCOME: 'Student Fee Collection',
  STAFF_SALARY: 'Staff Salary',
  ADMIN_SALARY: 'Admin Salary',
  GENERAL_EXPENSE: 'General Expenses',
  MAINTENANCE_EXPENSE: 'Maintenance Expenses',
  OTHER_INCOME: 'Other Income',
  OTHER_EXPENSE: 'Other Expenses',
};

export const TIMEZONE = 'Asia/Kolkata';

export function formatINR(amount: number | null | undefined): string {
  const num = Number(amount ?? 0);
  if (!Number.isFinite(num)) return '₹0';
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: num % 1 === 0 ? 0 : 2,
  }).format(num);
}

/**
 * Formats a number safely for jsPDF default Helvetica font (which does not include ₹ glyph)
 */
export function formatINRForPdf(amount: number | null | undefined): string {
  const num = Number(amount ?? 0);
  if (!Number.isFinite(num)) return 'Rs. 0';
  return `Rs. ${new Intl.NumberFormat('en-IN', {
    maximumFractionDigits: num % 1 === 0 ? 0 : 2,
  }).format(num)}`;
}

export function getTodayIST(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

export function getNowISTParts(): { year: number; month: number; day: number; dateStr: string } {
  const dateStr = getTodayIST();
  const [y, m, d] = dateStr.split('-').map(Number);
  return { year: y, month: m, day: d, dateStr };
}

export function formatDateIST(date: Date | string | null | undefined): string {
  if (!date) return '—';
  const d = typeof date === 'string' ? new Date(date) : date;
  if (Number.isNaN(d.getTime())) return '—';
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: TIMEZONE,
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(d);
}

export function formatDateInput(date: Date | string | null | undefined): string {
  if (!date) return '';
  const d = typeof date === 'string' ? new Date(date) : date;
  if (Number.isNaN(d.getTime())) return '';
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(d);
}

export function computeSuggestedEndDate(startDateStr: string, duration: CourseDuration): string {
  if (!startDateStr) return '';
  const [y, m, d] = startDateStr.split('-').map(Number);
  if (!y || !m || !d) return '';
  const monthsToAdd = COURSE_DURATION_MONTHS[duration] ?? 12;
  const end = new Date(Date.UTC(y, m - 1 + monthsToAdd, d - 1));
  return end.toISOString().slice(0, 10);
}

/**
 * Normalizes valid Indian phone numbers to a 10-digit string for strict backend comparison.
 * Accepts: "9048230191", "+91 9048230191", "+91-90482-30191", "09048230191", "919048230191"
 */
export function normalizeIndianPhone(input: string): string | null {
  const digits = input.replace(/[^\d]/g, '');
  if (digits.length === 10 && /^[6-9]\d{9}$/.test(digits)) {
    return digits;
  }
  if (digits.length === 11 && digits.startsWith('0') && /^0[6-9]\d{9}$/.test(digits)) {
    return digits.slice(1);
  }
  if (digits.length === 12 && digits.startsWith('91') && /^91[6-9]\d{9}$/.test(digits)) {
    return digits.slice(2);
  }
  return null;
}

export function getAuthorizedFounderPhone(): string {
  const raw = process.env.FOUNDER_AUTHORIZED_PHONE ?? '9048230191';
  return normalizeIndianPhone(raw) ?? '9048230191';
}

export function getDashboardPath(role: string): string {
  switch (role) {
    case 'FOUNDER':
      return '/dashboard/founder';
    case 'ADMIN':
      return '/dashboard/admin';
    case 'STAFF':
      return '/dashboard/staff';
    case 'STUDENT':
      return '/dashboard/student';
    default:
      return '/login';
  }
}

export function getMonthLabel(month: number): string {
  return MONTHS.find((m) => m.value === month)?.label ?? String(month);
}
