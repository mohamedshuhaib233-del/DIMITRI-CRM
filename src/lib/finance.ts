import type { Prisma } from '@prisma/client';
import { prisma } from './prisma';
import { COURSE_DURATION_MONTHS, getMonthLabel, getNowISTParts, getTodayIST, type CourseDuration } from './constants';
import { AppError } from './api-helpers';
import { createNotification } from './notifications';

type TxClient = Prisma.TransactionClient | typeof prisma;

export function generateReceiptNumber(): string {
  const { year, month, day } = getNowISTParts();
  const rand = Math.floor(10000 + Math.random() * 90000);
  return `DD-${year}${String(month).padStart(2, '0')}${String(day).padStart(2, '0')}-${rand}`;
}

export function computeFeeStatus(totalAmount: number, paidAmount: number, dueDate: Date): 'PAID' | 'PENDING' | 'OVERDUE' {
  if (paidAmount >= totalAmount && totalAmount >= 0) return 'PAID';
  const today = new Date(`${getTodayIST()}T00:00:00+05:30`);
  if (dueDate < today && paidAmount < totalAmount) return 'OVERDUE';
  return 'PENDING';
}

export function computeCourseProgress(startDate: Date, endDate: Date) {
  const now = new Date(`${getTodayIST()}T00:00:00+05:30`);
  const start = new Date(startDate);
  const end = new Date(endDate);
  const dayMs = 1000 * 60 * 60 * 24;

  const totalDays = Math.max(1, Math.ceil((end.getTime() - start.getTime()) / dayMs) + 1);
  let daysCompleted = 0;
  let status: 'Upcoming' | 'Ongoing' | 'Completed' = 'Ongoing';

  if (now < start) {
    daysCompleted = 0;
    status = 'Upcoming';
  } else if (now > end) {
    daysCompleted = totalDays;
    status = 'Completed';
  } else {
    daysCompleted = Math.min(totalDays, Math.max(0, Math.floor((now.getTime() - start.getTime()) / dayMs) + 1));
    status = 'Ongoing';
  }

  const daysRemaining = Math.max(0, totalDays - daysCompleted);
  const percentage = Math.min(100, Math.max(0, Math.round((daysCompleted / totalDays) * 100)));

  return {
    totalDays,
    daysCompleted,
    daysRemaining,
    percentage,
    status,
  };
}

export function computeAttendanceStats(records: Array<{ status: string }>) {
  // Do NOT count unmarked days as absences.
  const present = records.filter((r) => r.status === 'PRESENT').length;
  const halfDay = records.filter((r) => r.status === 'HALF_DAY').length;
  const late = records.filter((r) => r.status === 'LATE').length;
  const absent = records.filter((r) => r.status === 'ABSENT').length;
  const leave = records.filter((r) => r.status === 'LEAVE').length;
  const totalWorkingDays = present + halfDay + late + absent + leave;
  // Consistent policy: approved leave excused, LATE counts as 1 attended day, HALF_DAY counts as 0.5 attended day
  const effectiveAttended = present + late + halfDay * 0.5;
  const effectiveDenominator = present + halfDay + late + absent;
  const percentage =
    effectiveDenominator > 0
      ? Math.min(100, Math.round((effectiveAttended / effectiveDenominator) * 100))
      : totalWorkingDays > 0
        ? 100
        : 0;

  return { totalWorkingDays, present, halfDay, late, absent, leave, percentage };
}

/**
 * Generates Admission, Monthly (ALWAYS due on the 10th of each month), and Other fee records
 * for a newly enrolled student inside a transaction.
 */
export async function generateStudentFeeRecords(
  params: {
    studentId: string;
    branchId: string;
    courseName: string;
    courseStartDate: Date;
    courseEndDate: Date;
    duration: CourseDuration;
    admissionFee: number;
    monthlyFee: number;
    otherFee: number;
    createdById?: string | null;
  },
  tx: TxClient = prisma
) {
  const { studentId, branchId, courseName, courseStartDate, duration, admissionFee, monthlyFee, otherFee, createdById } = params;

  // 1. Admission fee (due at course start date)
  if (admissionFee > 0) {
    await tx.feeRecord.create({
      data: {
        studentId,
        branchId,
        feeType: 'ADMISSION',
        title: `Admission Fee — ${courseName}`,
        monthKey: null,
        totalAmount: admissionFee,
        paidAmount: 0,
        balance: admissionFee,
        dueDate: courseStartDate,
        status: computeFeeStatus(admissionFee, 0, courseStartDate),
        createdById: createdById ?? null,
      },
    });
  }

  // 2. Monthly fee obligations — due date is ALWAYS the 10th of every active month
  if (monthlyFee > 0) {
    const numMonths = COURSE_DURATION_MONTHS[duration] ?? 12;
    const startUTCYear = courseStartDate.getUTCFullYear();
    const startUTCMonth = courseStartDate.getUTCMonth(); // 0-indexed

    for (let i = 0; i < numMonths; i++) {
      const target = new Date(Date.UTC(startUTCYear, startUTCMonth + i, 10, 0, 0, 0));
      const y = target.getUTCFullYear();
      const m = target.getUTCMonth() + 1; // 1..12
      const monthKey = `${y}-${String(m).padStart(2, '0')}`;
      const label = `${getMonthLabel(m)} ${y} Monthly Fee`;

      await tx.feeRecord.create({
        data: {
          studentId,
          branchId,
          feeType: 'MONTHLY',
          title: label,
          monthKey,
          totalAmount: monthlyFee,
          paidAmount: 0,
          balance: monthlyFee,
          dueDate: target, // Always 10th of month
          status: computeFeeStatus(monthlyFee, 0, target),
          createdById: createdById ?? null,
        },
      });
    }
  }

  // 3. Other fee (materials / kit / exam)
  if (otherFee > 0) {
    const otherDue = new Date(Date.UTC(courseStartDate.getUTCFullYear(), courseStartDate.getUTCMonth() + 1, 10));
    await tx.feeRecord.create({
      data: {
        studentId,
        branchId,
        feeType: 'OTHER',
        title: `Course Materials & Other Fee — ${courseName}`,
        monthKey: null,
        totalAmount: otherFee,
        paidAmount: 0,
        balance: otherFee,
        dueDate: otherDue,
        status: computeFeeStatus(otherFee, 0, otherDue),
        createdById: createdById ?? null,
      },
    });
  }
}

/**
 * Recalculates MonthlyBalance for a branch starting from (startYear, startMonth)
 * and carries closing balance forward as opening balance to subsequent months.
 */
export async function syncMonthlyBalances(
  branchId: string,
  fromYear: number,
  fromMonth: number,
  tx: TxClient = prisma
) {
  // Fetch all confirmed transactions for this branch
  const txns = await tx.accountTransaction.findMany({
    where: { branchId, status: 'CONFIRMED' },
    select: {
      year: true,
      month: true,
      section: true,
      direction: true,
      amount: true,
    },
    orderBy: [{ year: 'asc' }, { month: 'asc' }],
  });

  // Collect distinct (year, month) buckets
  const keySet = new Set<string>();
  const buckets = new Map<
    string,
    {
      year: number;
      month: number;
      feeIncome: number;
      otherIncome: number;
      salaryExpenses: number;
      generalExpenses: number;
      maintenanceExpenses: number;
      otherExpenses: number;
    }
  >();

  const ensureBucket = (y: number, m: number) => {
    const key = `${y}-${String(m).padStart(2, '0')}`;
    if (!buckets.has(key)) {
      buckets.set(key, {
        year: y,
        month: m,
        feeIncome: 0,
        otherIncome: 0,
        salaryExpenses: 0,
        generalExpenses: 0,
        maintenanceExpenses: 0,
        otherExpenses: 0,
      });
      keySet.add(key);
    }
    return buckets.get(key)!;
  };

  for (const t of txns) {
    const b = ensureBucket(t.year, t.month);
    if (t.section === 'FEE_INCOME') b.feeIncome += t.amount;
    else if (t.section === 'OTHER_INCOME') b.otherIncome += t.amount;
    else if (t.section === 'STAFF_SALARY' || t.section === 'ADMIN_SALARY') b.salaryExpenses += t.amount;
    else if (t.section === 'GENERAL_EXPENSE') b.generalExpenses += t.amount;
    else if (t.section === 'MAINTENANCE_EXPENSE') b.maintenanceExpenses += t.amount;
    else if (t.section === 'OTHER_EXPENSE') b.otherExpenses += t.amount;
  }

  ensureBucket(fromYear, fromMonth);

  const sortedKeys = Array.from(keySet).sort();
  let runningClosing = 0;

  for (const key of sortedKeys) {
    const b = buckets.get(key)!;
    const openingBalance = runningClosing;
    const totalIncome = b.feeIncome + b.otherIncome;
    const totalExpenses = b.salaryExpenses + b.generalExpenses + b.maintenanceExpenses + b.otherExpenses;
    const netMonthlyBalance = totalIncome - totalExpenses;
    const closingBalance = openingBalance + netMonthlyBalance;

    await tx.monthlyBalance.upsert({
      where: {
        branchId_year_month: {
          branchId,
          year: b.year,
          month: b.month,
        },
      },
      create: {
        branchId,
        year: b.year,
        month: b.month,
        openingBalance,
        feeIncome: b.feeIncome,
        otherIncome: b.otherIncome,
        totalIncome,
        salaryExpenses: b.salaryExpenses,
        generalExpenses: b.generalExpenses,
        maintenanceExpenses: b.maintenanceExpenses,
        otherExpenses: b.otherExpenses,
        totalExpenses,
        netMonthlyBalance,
        closingBalance,
      },
      update: {
        openingBalance,
        feeIncome: b.feeIncome,
        otherIncome: b.otherIncome,
        totalIncome,
        salaryExpenses: b.salaryExpenses,
        generalExpenses: b.generalExpenses,
        maintenanceExpenses: b.maintenanceExpenses,
        otherExpenses: b.otherExpenses,
        totalExpenses,
        netMonthlyBalance,
        closingBalance,
      },
    });

    runningClosing = closingBalance;
  }
}

export async function recordFeePaymentTx(params: {
  feeRecordId: string;
  amount: number;
  paymentDate: Date;
  paymentMethod: string;
  receiptNumber?: string;
  referenceNo?: string;
  notes?: string;
  recordedById: string;
}) {
  return prisma.$transaction(async (tx) => {
    const feeRecord = await tx.feeRecord.findUnique({
      where: { id: params.feeRecordId },
      include: {
        student: {
          include: {
            user: { select: { id: true, fullName: true, registerNumber: true } },
            course: { select: { name: true } },
          },
        },
      },
    });
    if (!feeRecord) throw new AppError('Fee record not found.', 404);
    if (params.amount <= 0) throw new AppError('Payment amount must be positive.', 400);
    if (params.amount > feeRecord.balance + 0.01) {
      throw new AppError(`Payment exceeds remaining balance of ₹${feeRecord.balance.toFixed(2)}.`, 400);
    }

    const receiptNumber = params.receiptNumber?.trim() || generateReceiptNumber();

    // Prevent duplicate receipt number
    const existingReceipt = await tx.feePayment.findUnique({ where: { receiptNumber } });
    if (existingReceipt) {
      throw new AppError(`Receipt number "${receiptNumber}" has already been recorded.`, 409);
    }

    const payment = await tx.feePayment.create({
      data: {
        feeRecordId: feeRecord.id,
        branchId: feeRecord.branchId,
        amount: params.amount,
        paymentDate: params.paymentDate,
        paymentMethod: params.paymentMethod,
        receiptNumber,
        referenceNo: params.referenceNo ?? null,
        notes: params.notes ?? null,
        confirmed: true,
        recordedById: params.recordedById,
      },
    });

    const newPaid = Number((feeRecord.paidAmount + params.amount).toFixed(2));
    const newBalance = Math.max(0, Number((feeRecord.totalAmount - newPaid).toFixed(2)));
    const newStatus = computeFeeStatus(feeRecord.totalAmount, newPaid, feeRecord.dueDate);

    const updatedFee = await tx.feeRecord.update({
      where: { id: feeRecord.id },
      data: {
        paidAmount: newPaid,
        balance: newBalance,
        status: newStatus,
      },
    });

    const istDateStr = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Kolkata',
      year: 'numeric',
      month: '2-digit',
    }).format(params.paymentDate);
    const [year, month] = istDateStr.split('-').map(Number);

    // Sync into Account Book (linkedFeePaymentId unique prevents double-counting)
    await tx.accountTransaction.create({
      data: {
        branchId: feeRecord.branchId,
        section: 'FEE_INCOME',
        direction: 'INCOME',
        title: `${feeRecord.student.user.fullName} — ${feeRecord.title}`,
        categoryLabel: feeRecord.feeType,
        amount: params.amount,
        transactionDate: params.paymentDate,
        year,
        month,
        paymentMethod: params.paymentMethod,
        description: `Receipt #${receiptNumber} | Reg: ${feeRecord.student.user.registerNumber ?? ''} | Course: ${feeRecord.student.course.name}`,
        linkedFeePaymentId: payment.id,
        createdById: params.recordedById,
        status: 'CONFIRMED',
      },
    });

    await syncMonthlyBalances(feeRecord.branchId, year, month, tx);

    await createNotification(
      {
        userId: feeRecord.student.user.id,
        branchId: feeRecord.branchId,
        type: 'PAYMENT_SUCCESS',
        title: 'Fee Payment Confirmed',
        message: `Payment of ₹${params.amount.toLocaleString('en-IN')} received for ${feeRecord.title} (Receipt #${receiptNumber}). Remaining balance: ₹${newBalance.toLocaleString('en-IN')}.`,
        link: '/dashboard/student?tab=fees',
      },
      tx
    );

    return { payment, updatedFee };
  });
}

export async function recordSalaryPaymentTx(params: {
  userId: string;
  year: number;
  month: number;
  amount: number;
  paymentDate: Date;
  paymentMethod: string;
  referenceNo?: string;
  notes?: string;
  recordedById: string;
}) {
  return prisma.$transaction(async (tx) => {
    const user = await tx.user.findUnique({
      where: { id: params.userId },
      include: { staffProfile: true, adminProfile: true },
    });
    if (!user || (user.role !== 'STAFF' && user.role !== 'ADMIN')) {
      throw new AppError('Staff or Admin account not found.', 404);
    }
    if (!user.branchId) {
      throw new AppError('User is not assigned to a branch.', 400);
    }

    const existing = await tx.salaryRecord.findUnique({
      where: {
        userId_year_month: {
          userId: user.id,
          year: params.year,
          month: params.month,
        },
      },
    });

    if (existing && existing.status === 'PAID') {
      throw new AppError(`Salary for ${getMonthLabel(params.month)} ${params.year} is already marked as Paid.`, 409);
    }

    const salaryRecord = await tx.salaryRecord.upsert({
      where: {
        userId_year_month: {
          userId: user.id,
          year: params.year,
          month: params.month,
        },
      },
      create: {
        userId: user.id,
        userRole: user.role,
        branchId: user.branchId,
        year: params.year,
        month: params.month,
        amount: params.amount,
        status: 'PAID',
        paidDate: params.paymentDate,
        createdById: params.recordedById,
      },
      update: {
        amount: params.amount,
        status: 'PAID',
        paidDate: params.paymentDate,
      },
    });

    const payment = await tx.salaryPayment.create({
      data: {
        salaryRecordId: salaryRecord.id,
        branchId: user.branchId,
        amount: params.amount,
        paymentDate: params.paymentDate,
        paymentMethod: params.paymentMethod,
        referenceNo: params.referenceNo ?? null,
        notes: params.notes ?? null,
        recordedById: params.recordedById,
      },
    });

    const section = user.role === 'ADMIN' ? 'ADMIN_SALARY' : 'STAFF_SALARY';
    const istDateStr = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Kolkata',
      year: 'numeric',
      month: '2-digit',
    }).format(params.paymentDate);
    const [txYear, txMonth] = istDateStr.split('-').map(Number);

    await tx.accountTransaction.create({
      data: {
        branchId: user.branchId,
        section,
        direction: 'EXPENSE',
        title: `${user.fullName} — ${getMonthLabel(params.month)} ${params.year} Salary`,
        categoryLabel: user.role === 'ADMIN' ? 'Admin Salary' : user.staffProfile?.category ?? 'Staff Salary',
        amount: params.amount,
        transactionDate: params.paymentDate,
        year: txYear,
        month: txMonth,
        paymentMethod: params.paymentMethod,
        description: `Reg: ${user.registerNumber ?? ''} | ${params.notes ?? 'Monthly salary payout'}`,
        linkedSalaryPaymentId: payment.id,
        createdById: params.recordedById,
        status: 'CONFIRMED',
      },
    });

    await syncMonthlyBalances(user.branchId, txYear, txMonth, tx);

    await createNotification(
      {
        userId: user.id,
        branchId: user.branchId,
        type: 'SALARY_PAID',
        title: 'Salary Credited',
        message: `Your salary of ₹${params.amount.toLocaleString('en-IN')} for ${getMonthLabel(params.month)} ${params.year} has been marked as Paid.`,
        link: user.role === 'ADMIN' ? '/dashboard/admin?tab=my-salary' : '/dashboard/staff?tab=salary',
      },
      tx
    );

    return { salaryRecord, payment };
  });
}
