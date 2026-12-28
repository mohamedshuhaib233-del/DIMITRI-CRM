import assert from 'node:assert/strict';

const BASE = process.env.TEST_BASE_URL || 'http://127.0.0.1:3099';

function createCookieJar() {
  const cookies = new Map();
  return {
    capture(res) {
      const setCookies = res.headers.getSetCookie ? res.headers.getSetCookie() : [];
      for (const sc of setCookies) {
        const [pair] = sc.split(';');
        const eq = pair.indexOf('=');
        if (eq > 0) {
          const name = pair.slice(0, eq).trim();
          const val = pair.slice(eq + 1).trim();
          if (val === '' || sc.includes('Max-Age=0')) cookies.delete(name);
          else cookies.set(name, val);
        }
      }
    },
    header() {
      return Array.from(cookies.entries())
        .map(([k, v]) => `${k}=${v}`)
        .join('; ');
    },
  };
}

async function api(jar, path, opts = {}) {
  const headers = { ...(opts.headers || {}) };
  const cookie = jar.header();
  if (cookie) headers.cookie = cookie;
  if (opts.json !== undefined) {
    headers['content-type'] = 'application/json';
    opts.body = JSON.stringify(opts.json);
    delete opts.json;
  }
  const res = await fetch(`${BASE}${path}`, { ...opts, headers });
  jar.capture(res);
  const ct = res.headers.get('content-type') || '';
  if (ct.includes('application/json')) {
    const data = await res.json();
    return { status: res.status, data, res };
  }
  const buf = Buffer.from(await res.arrayBuffer());
  return { status: res.status, buffer: buf, res };
}

async function uploadTestPng(jar) {
  // Valid 1x1 PNG
  const pngBytes = Buffer.from(
    '89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000a49444154789c63000100000500010d0a2db40000000049454e44ae426082',
    'hex'
  );
  const fd = new FormData();
  fd.append('file', new Blob([pngBytes], { type: 'image/png' }), 'avatar.png');
  fd.append('category', 'PROFILE_PHOTO');
  const headers = {};
  const cookie = jar.header();
  if (cookie) headers.cookie = cookie;
  const res = await fetch(`${BASE}/api/files/upload`, { method: 'POST', body: fd, headers });
  const data = await res.json();
  assert.equal(res.status, 201, `Photo upload failed: ${JSON.stringify(data)}`);
  return data.data.id;
}

async function run() {
  console.log('🚀 Starting DIMITRI DESIGN End-to-End Verification...');

  const anon = createCookieJar();

  // 1. Branches check
  const brRes = await api(anon, '/api/branches');
  assert.equal(brRes.status, 200);
  const branches = brRes.data.data;
  assert.equal(branches.length, 3);
  assert.deepEqual(
    branches.map((b) => b.name),
    ['NILAMBUR', 'CALICUT', 'EDAKKARA']
  );
  const nilambur = branches.find((b) => b.name === 'NILAMBUR');
  const calicut = branches.find((b) => b.name === 'CALICUT');
  console.log('✔ 1. Verified 3 branches: NILAMBUR, CALICUT, EDAKKARA');

  // 2. Public pages render
  for (const p of ['/', '/branch/nilambur', '/branch/calicut', '/branch/edakkara', '/login', '/signup']) {
    const r = await fetch(`${BASE}${p}`);
    assert.equal(r.status, 200, `Page ${p} returned ${r.status}`);
  }
  console.log('✔ 2. Verified public pages render HTTP 200');

  // 3. Unauthorized founder phone rejected
  const badFounder = await api(anon, '/api/auth/signup/founder/initiate', {
    method: 'POST',
    json: { phone: '9876543210' },
  });
  assert.equal(badFounder.status, 403);
  assert.equal(badFounder.data.error, 'Unauthorized founder number.');
  console.log('✔ 3. Verified unauthorized founder phone is rejected on backend');

  // 4. Authorized founder phone (+91 9048230191) OTP + creation
  const founderJar = createCookieJar();
  const fInit = await api(founderJar, '/api/auth/signup/founder/initiate', {
    method: 'POST',
    json: { phone: '+91 90482 30191' },
  });
  assert.equal(fInit.status, 200);
  assert.equal(fInit.data.data.normalizedPhone, '9048230191');
  const otp = fInit.data.data.devOtp;
  assert.ok(otp && otp.length === 6, 'Expected devOtp in local test mode');

  const fVerify = await api(founderJar, '/api/auth/signup/founder/verify', {
    method: 'POST',
    json: {
      phone: '9048230191',
      otp,
      password: 'FounderPassword@123',
      confirmPassword: 'FounderPassword@123',
    },
  });
  assert.equal(fVerify.status, 201);
  assert.equal(fVerify.data.data.user.role, 'FOUNDER');
  console.log('✔ 4. Verified Founder signup with +91 9048230191 normalization & OTP');

  // 5. Upload photo & register pending Staff, test pending block, then Founder approves
  const staffPhotoId = await uploadTestPng(anon);
  const ts = Date.now().toString().slice(-5);
  const staffReg = `STF-NLB-T${ts}`;
  const staffSignup = await api(anon, '/api/auth/signup/staff', {
    method: 'POST',
    json: {
      fullName: 'Test Accountant',
      dateOfBirth: '1994-05-10',
      registerNumber: staffReg,
      branchId: nilambur.id,
      category: 'ACCOUNTING',
      photoFileId: staffPhotoId,
      password: 'Password@123',
      confirmPassword: 'Password@123',
    },
  });
  assert.equal(staffSignup.status, 201, `Staff signup failed: ${JSON.stringify(staffSignup.data)}`);

  const staffJar = createCookieJar();
  const pendingLogin = await api(staffJar, '/api/auth/login', {
    method: 'POST',
    json: {
      role: 'STAFF',
      branchId: nilambur.id,
      fullName: 'Test Accountant',
      registerNumber: staffReg,
      password: 'Password@123',
    },
  });
  assert.equal(pendingLogin.status, 403);
  assert.equal(pendingLogin.data.code, 'PENDING_APPROVAL');

  const approvalsRes = await api(founderJar, '/api/approvals');
  const pendingApproval = approvalsRes.data.data.find((a) => a.user.registerNumber === staffReg);
  assert.ok(pendingApproval, 'Pending approval record should exist');

  const approveRes = await api(founderJar, '/api/approvals', {
    method: 'POST',
    json: { approvalId: pendingApproval.id, decision: 'APPROVE' },
  });
  assert.equal(approveRes.status, 200);

  const activeLogin = await api(staffJar, '/api/auth/login', {
    method: 'POST',
    json: {
      role: 'STAFF',
      branchId: nilambur.id,
      fullName: 'Test Accountant',
      registerNumber: staffReg,
      password: 'Password@123',
    },
  });
  assert.equal(activeLogin.status, 200);
  console.log('✔ 5. Verified Staff Pending Approval -> Founder Approval -> Active Login');

  // 6. Student signup -> auto enrollment + monthly fee due on 10th + photo persistence
  const coursesRes = await api(anon, `/api/courses/public?branchId=${nilambur.id}`);
  assert.ok(coursesRes.data.data.length > 0);
  const course = coursesRes.data.data[0];

  const stuPhotoId = await uploadTestPng(anon);
  const stuReg = `STU-NLB-T${ts}`;
  const stuSignup = await api(anon, '/api/auth/signup/student', {
    method: 'POST',
    json: {
      fullName: 'Test Student',
      dateOfBirth: '2004-06-15',
      registerNumber: stuReg,
      branchId: nilambur.id,
      courseId: course.id,
      courseDuration: course.duration,
      courseStartDate: '2026-10-01',
      courseEndDate: '2027-09-30',
      photoFileId: stuPhotoId,
      password: 'Password@123',
      confirmPassword: 'Password@123',
    },
  });
  assert.equal(stuSignup.status, 201);

  const stuJar = createCookieJar();
  const stuLogin = await api(stuJar, '/api/auth/login', {
    method: 'POST',
    json: {
      role: 'STUDENT',
      branchId: nilambur.id,
      fullName: 'Test Student',
      registerNumber: stuReg,
      password: 'Password@123',
    },
  });
  assert.equal(stuLogin.status, 200);

  const stuDash = await api(stuJar, '/api/dashboard/student');
  assert.equal(stuDash.status, 200);
  assert.equal(stuDash.data.data.fees.monthly.items.length > 0, true);
  for (const mf of stuDash.data.data.fees.monthly.items) {
    const day = new Date(mf.dueDate).getUTCDate();
    assert.equal(day, 10, `Monthly fee due date must be 10th, got ${day}`);
  }
  const photoFetch = await api(stuJar, `/api/files/${stuPhotoId}`);
  assert.equal(photoFetch.status, 200);
  console.log('✔ 6. Verified Student signup, photo persistence & monthly fees due on 10th');

  // 7. Cross-role and cross-branch authorization checks
  const stuTryAdmin = await api(stuJar, '/api/dashboard/admin');
  assert.equal(stuTryAdmin.status, 403);

  const stuTryStudentsList = await api(stuJar, '/api/students');
  assert.equal(stuTryStudentsList.status, 403);

  const adminNlbJar = createCookieJar();
  const adminLogin = await api(adminNlbJar, '/api/auth/login', {
    method: 'POST',
    json: {
      role: 'ADMIN',
      branchId: nilambur.id,
      fullName: 'Arjun Menon',
      registerNumber: 'ADM-NLB-001',
      password: 'Demo@123',
    },
  });
  assert.equal(adminLogin.status, 200);

  const adminTryCalicutBook = await api(adminNlbJar, `/api/account-book?branchId=${calicut.id}`);
  assert.equal(adminTryCalicutBook.status, 403);

  // Self-salary forbidden
  const selfSalary = await api(adminNlbJar, '/api/salaries/pay', {
    method: 'POST',
    json: {
      userId: adminLogin.data.data.user.id,
      year: 2026,
      month: 12,
      amount: 45000,
      paymentDate: '2026-12-25',
      paymentMethod: 'BANK_TRANSFER',
    },
  });
  assert.equal(selfSalary.status, 403);
  console.log('✔ 7. Verified RBAC, cross-branch isolation & self-salary protection');

  // 8. Fee partial payment -> Account Book Income sync
  const firstMonthlyFee = stuDash.data.data.fees.monthly.items[0];
  const beforeBook = await api(adminNlbJar, `/api/account-book?branchId=${nilambur.id}&year=2026&month=12`);
  const beforeFeeIncome = beforeBook.data.data.summary.feeIncome;

  const payRes = await api(adminNlbJar, '/api/fees/payments', {
    method: 'POST',
    json: {
      feeRecordId: firstMonthlyFee.id,
      amount: 1000,
      paymentDate: '2026-12-25',
      paymentMethod: 'UPI',
      receiptNumber: `REC-TEST-${ts}`,
    },
  });
  assert.equal(payRes.status, 201);

  const afterBook = await api(adminNlbJar, `/api/account-book?branchId=${nilambur.id}&year=2026&month=12`);
  assert.equal(afterBook.data.data.summary.feeIncome, beforeFeeIncome + 1000);
  console.log('✔ 8. Verified partial fee payment automatically updates Account Book income');

  // 9. PDF & Excel export verification
  const pdfRes = await api(founderJar, `/api/reports/financial?format=pdf&year=2026&month=12&branchId=${nilambur.id}`);
  assert.equal(pdfRes.status, 200);
  assert.equal(pdfRes.buffer.subarray(0, 4).toString('ascii'), '%PDF');

  const xlsxRes = await api(founderJar, `/api/reports/financial?format=xlsx&year=2026&month=12&branchId=${nilambur.id}`);
  assert.equal(xlsxRes.status, 200);
  assert.equal(xlsxRes.buffer.subarray(0, 2).toString('ascii'), 'PK');
  console.log('✔ 9. Verified PDF and Excel financial exports generate valid binary files');

  // 10. Logout & session cleared
  const outRes = await api(stuJar, '/api/auth/logout', { method: 'POST' });
  assert.equal(outRes.status, 200);
  const sessAfter = await api(stuJar, '/api/auth/session');
  assert.equal(sessAfter.data.data.user, null);
  console.log('✔ 10. Verified logout destroys session cleanly');

  console.log('\n🎉 ALL END-TO-END CHECKS PASSED!');
}

run().catch((err) => {
  console.error('❌ Verification failed:', err);
  process.exit(1);
});
