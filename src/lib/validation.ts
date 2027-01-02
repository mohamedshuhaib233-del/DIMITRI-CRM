import { z } from 'zod';
import { COURSE_DURATIONS, PAYMENT_METHODS, STAFF_CATEGORIES } from './constants';

export const passwordSchema = z
  .string()
  .min(6, 'Password must be at least 6 characters')
  .max(128, 'Password is too long');

export const founderInitiateSchema = z.object({
  phone: z.string().min(10, 'Enter a valid mobile number').max(20),
});

export const founderVerifySchema = z.object({
  phone: z.string().min(10).max(20),
  otp: z.string().regex(/^\d{6}$/, 'OTP must be 6 digits'),
  fullName: z.string().min(2).max(100).optional(),
  password: passwordSchema,
  confirmPassword: z.string(),
}).refine((d) => d.password === d.confirmPassword, {
  message: 'Passwords do not match',
  path: ['confirmPassword'],
});

export const adminSignupSchema = z.object({
  fullName: z.string().trim().min(2, 'Full name is required').max(120),
  phone: z.string().trim().min(10, 'Enter a valid 10-digit mobile number').max(20),
  dateOfBirth: z.string().min(1, 'Date of birth is required'),
  registerNumber: z.string().trim().min(2, 'Register number is required').max(40),
  branchId: z.string().min(1, 'Branch selection is required'),
  photoFileId: z.string().min(1, 'Profile photo is required'),
  password: passwordSchema,
  confirmPassword: z.string(),
}).refine((d) => d.password === d.confirmPassword, {
  message: 'Passwords do not match',
  path: ['confirmPassword'],
});

export const staffSignupSchema = z.object({
  fullName: z.string().trim().min(2, 'Full name is required').max(120),
  phone: z.string().trim().min(10, 'Enter a valid 10-digit mobile number').max(20),
  dateOfBirth: z.string().min(1, 'Date of birth is required'),
  registerNumber: z.string().trim().min(2, 'Register number is required').max(40),
  branchId: z.string().min(1, 'Branch selection is required'),
  category: z.enum(STAFF_CATEGORIES, { errorMap: () => ({ message: 'Select a valid staff category' }) }),
  photoFileId: z.string().min(1, 'Profile photo is required'),
  password: passwordSchema,
  confirmPassword: z.string(),
}).refine((d) => d.password === d.confirmPassword, {
  message: 'Passwords do not match',
  path: ['confirmPassword'],
});

export const studentSignupSchema = z.object({
  fullName: z.string().trim().min(2, 'Full name is required').max(120),
  phone: z.string().trim().min(10, 'Enter a valid 10-digit mobile number').max(20),
  dateOfBirth: z.string().min(1, 'Date of birth is required'),
  registerNumber: z.string().trim().min(2, 'Register number is required').max(40),
  branchId: z.string().min(1, 'Branch selection is required'),
  courseId: z.string().min(1, 'Course selection is required'),
  courseDuration: z.enum(COURSE_DURATIONS),
  courseStartDate: z.string().min(1, 'Course start date is required'),
  courseEndDate: z.string().min(1, 'Course end date is required'),
  photoFileId: z.string().min(1, 'Profile photo is required'),
  password: passwordSchema,
  confirmPassword: z.string(),
}).refine((d) => d.password === d.confirmPassword, {
  message: 'Passwords do not match',
  path: ['confirmPassword'],
}).refine((d) => new Date(d.courseEndDate) > new Date(d.courseStartDate), {
  message: 'Course end date must be after start date',
  path: ['courseEndDate'],
});

export const otpLoginInitiateSchema = z.object({
  phone: z.string().trim().min(10, 'Enter a valid 10-digit mobile number').max(20),
});

export const otpLoginVerifySchema = z.object({
  phone: z.string().trim().min(10, 'Enter a valid mobile number').max(20),
  otp: z.string().regex(/^\d{6}$/, 'OTP must be 6 digits'),
  rememberMe: z.boolean().optional().default(true),
});

export const loginSchema = z.discriminatedUnion('role', [
  z.object({
    role: z.literal('FOUNDER'),
    phone: z.string().min(10, 'Enter founder phone number'),
    password: z.string().min(1, 'Password is required'),
    rememberMe: z.boolean().optional().default(false),
  }),
  z.object({
    role: z.enum(['ADMIN', 'STAFF', 'STUDENT']),
    branchId: z.string().min(1, 'Please select a branch'),
    fullName: z.string().trim().min(1, 'Full name is required'),
    registerNumber: z.string().trim().min(1, 'Register number is required'),
    password: z.string().min(1, 'Password is required'),
    rememberMe: z.boolean().optional().default(false),
  }),
]);

export const courseSchema = z.object({
  name: z.string().trim().min(2, 'Course name is required').max(120),
  code: z.string().trim().min(2, 'Course code is required').max(30),
  branchId: z.string().min(1, 'Branch is required'),
  duration: z.enum(COURSE_DURATIONS),
  startDate: z.string().min(1, 'Start date is required'),
  endDate: z.string().min(1, 'End date is required'),
  admissionFee: z.coerce.number().min(0),
  monthlyFee: z.coerce.number().min(0),
  otherFee: z.coerce.number().min(0).default(0),
  description: z.string().max(500).optional(),
  status: z.enum(['ACTIVE', 'COMPLETED', 'INACTIVE']).optional().default('ACTIVE'),
}).refine((d) => new Date(d.endDate) > new Date(d.startDate), {
  message: 'End date must be after start date',
  path: ['endDate'],
});

export const feePaymentSchema = z.object({
  feeRecordId: z.string().min(1),
  amount: z.coerce.number().positive('Amount must be greater than zero'),
  paymentDate: z.string().min(1),
  paymentMethod: z.enum(PAYMENT_METHODS),
  receiptNumber: z.string().trim().max(60).optional(),
  referenceNo: z.string().trim().max(80).optional(),
  notes: z.string().trim().max(300).optional(),
});

export const salaryPaySchema = z.object({
  userId: z.string().min(1),
  year: z.coerce.number().int().min(2020).max(2100),
  month: z.coerce.number().int().min(1).max(12),
  amount: z.coerce.number().positive('Salary amount must be greater than zero'),
  paymentDate: z.string().min(1),
  paymentMethod: z.enum(PAYMENT_METHODS),
  referenceNo: z.string().trim().max(80).optional(),
  notes: z.string().trim().max(300).optional(),
});

export const accountTransactionSchema = z.object({
  branchId: z.string().min(1),
  section: z.enum(['GENERAL_EXPENSE', 'MAINTENANCE_EXPENSE', 'OTHER_INCOME', 'OTHER_EXPENSE']),
  title: z.string().trim().min(2, 'Title is required').max(150),
  categoryLabel: z.string().trim().max(80).optional(),
  amount: z.coerce.number().positive('Amount must be greater than zero'),
  transactionDate: z.string().min(1, 'Date is required'),
  paymentMethod: z.enum(PAYMENT_METHODS),
  description: z.string().trim().max(500).optional(),
  receiptFileId: z.string().optional().nullable(),
});

export const attendanceBatchSchema = z.object({
  branchId: z.string().min(1),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD format'),
  userRole: z.enum(['STUDENT', 'STAFF', 'ADMIN']),
  courseId: z.string().optional().nullable(),
  reason: z.string().trim().max(250).optional(),
  entries: z.array(
    z.object({
      userId: z.string().min(1),
      status: z.enum(['PRESENT', 'HALF_DAY', 'LATE', 'ABSENT', 'LEAVE']),
      notes: z.string().max(200).optional(),
    })
  ).min(1, 'At least one attendance entry is required'),
});
