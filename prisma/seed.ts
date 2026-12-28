import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';
import { computeSuggestedEndDate, getNowISTParts } from '../src/lib/constants';
import { generateStudentFeeRecords, syncMonthlyBalances } from '../src/lib/finance';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Seeding DIMITRI DESIGN — Education Management System...');

  // 1. Seed the 3 official branches
  const branchData = [
    {
      name: 'NILAMBUR',
      slug: 'nilambur',
      code: 'NLB',
      address: 'Main Road, Nilambur, Malappuram, Kerala 679329',
      phone: '+91 4931 220100',
      email: 'nilambur@dimitridesign.edu.in',
    },
    {
      name: 'CALICUT',
      slug: 'calicut',
      code: 'CLT',
      address: 'Mavoor Road, Kozhikode (Calicut), Kerala 673001',
      phone: '+91 495 2740200',
      email: 'calicut@dimitridesign.edu.in',
    },
    {
      name: 'EDAKKARA',
      slug: 'edakkara',
      code: 'EDK',
      address: 'Gudalur Highway, Edakkara, Malappuram, Kerala 679331',
      phone: '+91 4931 275300',
      email: 'edakkara@dimitridesign.edu.in',
    },
  ];

  const branches: Record<string, { id: string; name: string; code: string }> = {};
  for (const b of branchData) {
    const rec = await prisma.branch.upsert({
      where: { slug: b.slug },
      update: { name: b.name, address: b.address, phone: b.phone, email: b.email },
      create: b,
    });
    branches[b.slug] = rec;
  }

  // 2. Seed expense categories
  const expCats = [
    { name: 'Electricity & Utilities', section: 'GENERAL_EXPENSE' },
    { name: 'Stationery & Print', section: 'GENERAL_EXPENSE' },
    { name: 'Studio Rent', section: 'GENERAL_EXPENSE' },
    { name: 'Equipment Repair', section: 'MAINTENANCE_EXPENSE' },
    { name: 'Building Maintenance', section: 'MAINTENANCE_EXPENSE' },
    { name: 'Workshop Income', section: 'OTHER_INCOME' },
    { name: 'Event & Exhibition', section: 'OTHER_EXPENSE' },
  ];
  for (const c of expCats) {
    await prisma.expenseCategory.upsert({
      where: { name: c.name },
      update: {},
      create: c,
    });
  }

  const demoPassHash = await bcrypt.hash('Demo@123', 10);
  const { year, month } = getNowISTParts();
  const prevMonthDate = new Date(Date.UTC(year, month - 3, 1));
  const startStr = prevMonthDate.toISOString().slice(0, 10);

  // 3. Seed courses across all 3 branches
  const courseDefs = [
    {
      branchSlug: 'nilambur',
      name: 'Diploma in Interior Design',
      code: 'ID-101',
      duration: '1_YEAR' as const,
      admissionFee: 10000,
      monthlyFee: 4500,
      otherFee: 2500,
      description: 'Comprehensive spatial planning, CAD drafting, lighting, and material styling.',
    },
    {
      branchSlug: 'nilambur',
      name: 'Fashion Design & Merchandising',
      code: 'FD-102',
      duration: '8_MONTHS' as const,
      admissionFee: 8000,
      monthlyFee: 3800,
      otherFee: 2000,
      description: 'Pattern making, garment construction, textile science, and retail curation.',
    },
    {
      branchSlug: 'calicut',
      name: 'Advanced Graphic & Brand Design',
      code: 'GD-201',
      duration: '1_YEAR' as const,
      admissionFee: 12000,
      monthlyFee: 5000,
      otherFee: 3000,
      description: 'Typography, brand identity systems, UI layout, and print production.',
    },
    {
      branchSlug: 'calicut',
      name: 'B.Voc Architectural Visualization',
      code: 'AV-202',
      duration: '3_YEARS' as const,
      admissionFee: 15000,
      monthlyFee: 5500,
      otherFee: 4000,
      description: '3D rendering, BIM workflows, structural visualization, and studio practice.',
    },
    {
      branchSlug: 'edakkara',
      name: 'Certificate in CAD & Drafting',
      code: 'CAD-301',
      duration: '8_MONTHS' as const,
      admissionFee: 6000,
      monthlyFee: 3200,
      otherFee: 1500,
      description: 'Technical architectural drafting, 2D/3D AutoCAD, and site documentation.',
    },
    {
      branchSlug: 'edakkara',
      name: 'Diploma in Visual Arts & Styling',
      code: 'VA-302',
      duration: '2_YEARS' as const,
      admissionFee: 9000,
      monthlyFee: 4000,
      otherFee: 2200,
      description: 'Fine arts foundation, color theory, photography styling, and exhibition design.',
    },
  ];

  const coursesByCode: Record<string, { id: string; branchId: string; name: string; duration: string; startDate: Date; endDate: Date; admissionFee: number; monthlyFee: number; otherFee: number }> = {};
  for (const cd of courseDefs) {
    const b = branches[cd.branchSlug];
    const endStr = computeSuggestedEndDate(startStr, cd.duration);
    const rec = await prisma.course.upsert({
      where: { branchId_code: { branchId: b.id, code: cd.code } },
      update: {},
      create: {
        branchId: b.id,
        name: cd.name,
        code: cd.code,
        duration: cd.duration,
        startDate: new Date(`${startStr}T00:00:00.000Z`),
        endDate: new Date(`${endStr}T00:00:00.000Z`),
        admissionFee: cd.admissionFee,
        monthlyFee: cd.monthlyFee,
        otherFee: cd.otherFee,
        description: cd.description,
        status: 'ACTIVE',
      },
    });
    coursesByCode[cd.code] = rec;
  }

  // 4. Seed Active Admins (one per branch) — Founder is intentionally NOT seeded so user can test 9048230191 OTP signup!
  const adminDefs = [
    { slug: 'nilambur', fullName: 'Arjun Menon', reg: 'ADM-NLB-001', dob: '1988-05-14' },
    { slug: 'calicut', fullName: 'Divya Krishnan', reg: 'ADM-CLT-001', dob: '1989-11-22' },
    { slug: 'edakkara', fullName: 'Faisal Rahman', reg: 'ADM-EDK-001', dob: '1987-03-08' },
  ];

  const adminUsers: Record<string, { id: string; branchId: string }> = {};
  for (const ad of adminDefs) {
    const b = branches[ad.slug];
    let user = await prisma.user.findUnique({ where: { registerNumber: ad.reg } });
    if (!user) {
      user = await prisma.user.create({
        data: {
          role: 'ADMIN',
          status: 'ACTIVE',
          fullName: ad.fullName,
          registerNumber: ad.reg,
          dateOfBirth: new Date(`${ad.dob}T00:00:00.000Z`),
          passwordHash: demoPassHash,
          branchId: b.id,
          adminProfile: {
            create: {
              branchId: b.id,
              canAccountBook: true,
              designation: 'Branch Administrator',
            },
          },
        },
      });
      // Seed Admin salary for current year (paid up to previous month)
      for (let m = 1; m <= month; m++) {
        const isPaid = m < month;
        const paidDate = isPaid ? new Date(Date.UTC(year, m - 1, 28)) : null;
        const sr = await prisma.salaryRecord.create({
          data: {
            userId: user.id,
            userRole: 'ADMIN',
            branchId: b.id,
            year,
            month: m,
            amount: 45000,
            status: isPaid ? 'PAID' : 'PENDING',
            paidDate,
          },
        });
        if (isPaid && paidDate) {
          const sp = await prisma.salaryPayment.create({
            data: {
              salaryRecordId: sr.id,
              branchId: b.id,
              amount: 45000,
              paymentDate: paidDate,
              paymentMethod: 'BANK_TRANSFER',
              recordedById: user.id,
            },
          });
          await prisma.accountTransaction.create({
            data: {
              branchId: b.id,
              section: 'ADMIN_SALARY',
              direction: 'EXPENSE',
              title: `${ad.fullName} — Admin Salary`,
              categoryLabel: 'Admin Salary',
              amount: 45000,
              transactionDate: paidDate,
              year,
              month: m,
              paymentMethod: 'BANK_TRANSFER',
              linkedSalaryPaymentId: sp.id,
              createdById: user.id,
              status: 'CONFIRMED',
            },
          });
        }
      }
    }
    adminUsers[ad.slug] = { id: user.id, branchId: b.id };
  }

  // 5. Seed Staff across all 4 categories in Nilambur + representative staff in Calicut & Edakkara
  const staffDefs = [
    { slug: 'nilambur', fullName: 'Meera Nair', reg: 'STF-NLB-101', category: 'TEACHING', salary: 32000, dob: '1992-07-19' },
    { slug: 'nilambur', fullName: 'Rohan Thomas', reg: 'STF-NLB-102', category: 'ADMINISTRATION', salary: 28000, dob: '1990-02-11' },
    { slug: 'nilambur', fullName: 'Suhail Ali', reg: 'STF-NLB-103', category: 'MANAGING', salary: 35000, dob: '1986-09-25' },
    { slug: 'nilambur', fullName: 'Lakshmi Priya', reg: 'STF-NLB-104', category: 'ACCOUNTING', salary: 30000, dob: '1993-04-04' },
    { slug: 'calicut', fullName: 'Nikhil Das', reg: 'STF-CLT-101', category: 'TEACHING', salary: 34000, dob: '1991-06-15' },
    { slug: 'calicut', fullName: 'Ananya Varma', reg: 'STF-CLT-102', category: 'ACCOUNTING', salary: 31000, dob: '1994-12-03' },
    { slug: 'edakkara', fullName: 'Hakeem K', reg: 'STF-EDK-101', category: 'ADMINISTRATION', salary: 27000, dob: '1990-08-17' },
    { slug: 'edakkara', fullName: 'Sneha Joseph', reg: 'STF-EDK-102', category: 'TEACHING', salary: 29000, dob: '1995-01-29' },
  ];

  for (const sd of staffDefs) {
    const b = branches[sd.slug];
    const recorder = adminUsers[sd.slug];
    const existing = await prisma.user.findUnique({ where: { registerNumber: sd.reg } });
    if (existing) continue;

    const user = await prisma.user.create({
      data: {
        role: 'STAFF',
        status: 'ACTIVE',
        fullName: sd.fullName,
        registerNumber: sd.reg,
        dateOfBirth: new Date(`${sd.dob}T00:00:00.000Z`),
        passwordHash: demoPassHash,
        branchId: b.id,
        staffProfile: {
          create: {
            branchId: b.id,
            category: sd.category,
            designation: `${sd.category.charAt(0) + sd.category.slice(1).toLowerCase()} Officer`,
            baseSalary: sd.salary,
          },
        },
      },
    });

    // Salary records for current year
    for (let m = 1; m <= month; m++) {
      const isPaid = m < month;
      const paidDate = isPaid ? new Date(Date.UTC(year, m - 1, 28)) : null;
      const sr = await prisma.salaryRecord.create({
        data: {
          userId: user.id,
          userRole: 'STAFF',
          branchId: b.id,
          year,
          month: m,
          amount: sd.salary,
          status: isPaid ? 'PAID' : 'PENDING',
          paidDate,
        },
      });
      if (isPaid && paidDate) {
        const sp = await prisma.salaryPayment.create({
          data: {
            salaryRecordId: sr.id,
            branchId: b.id,
            amount: sd.salary,
            paymentDate: paidDate,
            paymentMethod: 'BANK_TRANSFER',
            recordedById: recorder.id,
          },
        });
        await prisma.accountTransaction.create({
          data: {
            branchId: b.id,
            section: 'STAFF_SALARY',
            direction: 'EXPENSE',
            title: `${sd.fullName} — Staff Salary`,
            categoryLabel: sd.category,
            amount: sd.salary,
            transactionDate: paidDate,
            year,
            month: m,
            paymentMethod: 'BANK_TRANSFER',
            linkedSalaryPaymentId: sp.id,
            createdById: recorder.id,
            status: 'CONFIRMED',
          },
        });
      }
    }

    // Recent attendance entries
    for (let d = 1; d <= 10; d++) {
      const dt = new Date(Date.UTC(year, month - 1, d));
      if (dt > new Date()) break;
      const dateStr = dt.toISOString().slice(0, 10);
      await prisma.attendanceRecord.create({
        data: {
          userId: user.id,
          userRole: 'STAFF',
          branchId: b.id,
          date: dateStr,
          status: d === 6 ? 'LEAVE' : 'PRESENT',
          markedById: recorder.id,
        },
      });
    }
  }

  // 6. Seed Students across all 3 branches with automatic fees & sample payments
  const studentDefs = [
    { slug: 'nilambur', fullName: 'Aisha Fathima', reg: 'STU-NLB-2026-01', code: 'ID-101', dob: '2004-03-12' },
    { slug: 'nilambur', fullName: 'Karthik Raj', reg: 'STU-NLB-2026-02', code: 'ID-101', dob: '2003-08-22' },
    { slug: 'nilambur', fullName: 'Fathima Nisha', reg: 'STU-NLB-2026-03', code: 'FD-102', dob: '2005-01-17' },
    { slug: 'calicut', fullName: 'Vishnu Prasad', reg: 'STU-CLT-2026-01', code: 'GD-201', dob: '2004-10-05' },
    { slug: 'calicut', fullName: 'Hiba Mariyam', reg: 'STU-CLT-2026-02', code: 'AV-202', dob: '2003-06-19' },
    { slug: 'edakkara', fullName: 'Muhammed Anas', reg: 'STU-EDK-2026-01', code: 'CAD-301', dob: '2004-04-28' },
    { slug: 'edakkara', fullName: 'Diya Suresh', reg: 'STU-EDK-2026-02', code: 'VA-302', dob: '2005-09-14' },
  ];

  for (const st of studentDefs) {
    const existing = await prisma.user.findUnique({ where: { registerNumber: st.reg } });
    if (existing) continue;

    const course = coursesByCode[st.code];
    const recorder = adminUsers[st.slug];

    const user = await prisma.user.create({
      data: {
        role: 'STUDENT',
        status: 'ACTIVE',
        fullName: st.fullName,
        registerNumber: st.reg,
        dateOfBirth: new Date(`${st.dob}T00:00:00.000Z`),
        passwordHash: demoPassHash,
        branchId: course.branchId,
        studentProfile: {
          create: {
            branchId: course.branchId,
            courseId: course.id,
            courseDuration: course.duration,
            courseStartDate: course.startDate,
            courseEndDate: course.endDate,
          },
        },
      },
      include: { studentProfile: true },
    });

    const sp = user.studentProfile!;
    await prisma.studentEnrollment.create({
      data: {
        studentId: sp.id,
        courseId: course.id,
        branchId: course.branchId,
        status: 'ACTIVE',
      },
    });

    await generateStudentFeeRecords({
      studentId: sp.id,
      branchId: course.branchId,
      courseName: course.name,
      courseStartDate: course.startDate,
      courseEndDate: course.endDate,
      duration: course.duration as '8_MONTHS' | '1_YEAR' | '2_YEARS' | '3_YEARS',
      admissionFee: course.admissionFee,
      monthlyFee: course.monthlyFee,
      otherFee: course.otherFee,
      createdById: recorder.id,
    });

    // Confirm admission fee payment + first monthly fee payment for realistic account book income
    const feeRecs = await prisma.feeRecord.findMany({
      where: { studentId: sp.id },
      orderBy: { dueDate: 'asc' },
    });
    for (const fr of feeRecs.slice(0, 2)) {
      const receiptNo = `DD-SEED-${st.reg}-${fr.feeType}-${fr.id.slice(-4)}`;
      const payDate = new Date(fr.dueDate);
      const payment = await prisma.feePayment.create({
        data: {
          feeRecordId: fr.id,
          branchId: course.branchId,
          amount: fr.totalAmount,
          paymentDate: payDate,
          paymentMethod: 'UPI',
          receiptNumber: receiptNo,
          confirmed: true,
          recordedById: recorder.id,
        },
      });
      await prisma.feeRecord.update({
        where: { id: fr.id },
        data: { paidAmount: fr.totalAmount, balance: 0, status: 'PAID' },
      });
      await prisma.accountTransaction.create({
        data: {
          branchId: course.branchId,
          section: 'FEE_INCOME',
          direction: 'INCOME',
          title: `${st.fullName} — ${fr.title}`,
          categoryLabel: fr.feeType,
          amount: fr.totalAmount,
          transactionDate: payDate,
          year: payDate.getUTCFullYear(),
          month: payDate.getUTCMonth() + 1,
          paymentMethod: 'UPI',
          description: `Receipt #${receiptNo} | Reg: ${st.reg}`,
          linkedFeePaymentId: payment.id,
          createdById: recorder.id,
          status: 'CONFIRMED',
        },
      });
    }

    // Recent attendance
    for (let d = 1; d <= 10; d++) {
      const dt = new Date(Date.UTC(year, month - 1, d));
      if (dt > new Date()) break;
      await prisma.attendanceRecord.create({
        data: {
          userId: user.id,
          userRole: 'STUDENT',
          branchId: course.branchId,
          courseId: course.id,
          date: dt.toISOString().slice(0, 10),
          status: d === 4 ? 'ABSENT' : d === 8 ? 'LEAVE' : 'PRESENT',
          markedById: recorder.id,
        },
      });
    }
  }

  // 7. Seed sample general & maintenance expenses in each branch (only if none exist)
  const expCount = await prisma.accountTransaction.count({
    where: { section: { in: ['GENERAL_EXPENSE', 'MAINTENANCE_EXPENSE'] } },
  });
  if (expCount === 0) {
    for (const slug of ['nilambur', 'calicut', 'edakkara']) {
      const b = branches[slug];
      const rec = adminUsers[slug];
      const txDate = new Date(Date.UTC(year, month - 1, 5));
      await prisma.accountTransaction.createMany({
        data: [
          {
            branchId: b.id,
            section: 'GENERAL_EXPENSE',
            direction: 'EXPENSE',
            title: `${b.name} Studio Electricity & Internet`,
            categoryLabel: 'Electricity & Utilities',
            amount: 8500,
            transactionDate: txDate,
            year,
            month,
            paymentMethod: 'UPI',
            description: 'Monthly studio utility bill',
            createdById: rec.id,
            status: 'CONFIRMED',
          },
          {
            branchId: b.id,
            section: 'MAINTENANCE_EXPENSE',
            direction: 'EXPENSE',
            title: `${b.name} AC & Projector Servicing`,
            categoryLabel: 'Equipment Repair',
            amount: 4200,
            transactionDate: txDate,
            year,
            month,
            paymentMethod: 'CASH',
            description: 'Preventive maintenance service',
            createdById: rec.id,
            status: 'CONFIRMED',
          },
        ],
      });
    }
  }

  // 8. Synchronize monthly balances across all 3 branches
  for (const slug of ['nilambur', 'calicut', 'edakkara']) {
    await syncMonthlyBalances(branches[slug].id, year, 1);
  }

  console.log('✅ Seed completed successfully!');
  console.log('   Branches: NILAMBUR, CALICUT, EDAKKARA');
  console.log('   Founder: NOT pre-seeded (test signup with authorized phone 9048230191)');
  console.log('   Sample Password for seeded Admins / Staff / Students: Demo@123');
}

main()
  .catch((e) => {
    console.error('❌ Seed error:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
