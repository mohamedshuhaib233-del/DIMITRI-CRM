# DIMITRI DESIGN — Education Management System

A complete, full-stack, multi-branch Education Institution CRM & Management System built with **Next.js 14 (App Router)**, **TypeScript**, **Tailwind CSS**, **Prisma ORM**, **Recharts**, and **WebAuthn / Passkeys**, branded in **Deep Olive Green (`#455230`)** and **Soft Cream / Ivory (`#EBEBD8`)**.

## Branches & Roles
- **Branches:** `NILAMBUR`, `CALICUT`, `EDAKKARA`
- **Roles:**
  - **Founder** (restricted to authorized phone `9048230191` with backend normalization & OTP verification; institution-wide access)
  - **Admin** (branch-scoped; requires Founder approval)
  - **Staff** (`Teaching`, `Administration`, `Managing`, `Accounting` categories with backend-enforced permissions; requires approval)
  - **Student** (automatic course enrollment, attendance roster inclusion, and fee schedule with monthly due dates set to the **10th**)

---

## Local Setup & Quick Start

1. **Install dependencies:**
   ```bash
   npm install
   ```
2. **Initialize database & seed initial data:**
   ```bash
   npm run setup
   ```
   This generates the Prisma client, pushes `prisma/schema.prisma` to `prisma/dev.db`, and seeds the 3 branches, sample courses, active Admins, Staff (all 4 categories), Students, attendance, fees, salaries, and account book entries.
   > **Note:** The **Founder** account is intentionally **not** pre-seeded so you can test the restricted `9048230191` OTP Founder registration flow directly.

3. **Run the development server:**
   ```bash
   npm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000).

---

## Sample Seeded Accounts (Password: `Demo@123`)
- **Nilambur Admin:** Name `Arjun Menon` | Reg `ADM-NLB-001` | Branch `NILAMBUR`
- **Calicut Admin:** Name `Divya Krishnan` | Reg `ADM-CLT-001` | Branch `CALICUT`
- **Edakkara Admin:** Name `Faisal Rahman` | Reg `ADM-EDK-001` | Branch `EDAKKARA`
- **Nilambur Staff (Teaching):** `Meera Nair` | `STF-NLB-101`
- **Nilambur Staff (Administration):** `Rohan Thomas` | `STF-NLB-102`
- **Nilambur Staff (Managing):** `Suhail Ali` | `STF-NLB-103`
- **Nilambur Staff (Accounting):** `Lakshmi Priya` | `STF-NLB-104`
- **Nilambur Student:** `Aisha Fathima` | `STU-NLB-2026-01`

---

## Production Configuration & External Services

Before deploying to production, configure the following environment variables in `.env`:

1. **Database (`DATABASE_URL`):**
   - Local default uses SQLite (`file:./dev.db`).
   - For **PostgreSQL / Supabase**, update `provider = "postgresql"` in `prisma/schema.prisma`, set `DATABASE_URL="postgresql://..."`, and run `npx prisma db push`.
   - Backup strategy: schedule automated `pg_dump` / Supabase daily snapshots.

2. **Authentication & Sessions (`SESSION_SECRET`):**
   - Set `SESSION_SECRET` to a cryptographically random 64-character hex string.

3. **OTP Delivery (`SMS_PROVIDER`):**
   - Local default uses `SMS_PROVIDER="console"` (prints 6-digit OTP to server console and surfaces a Dev Mode notice).
   - For production SMS delivery, set `SMS_PROVIDER="twilio"` (`TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_FROM_NUMBER`) or `SMS_PROVIDER="msg91"` (`MSG91_AUTH_KEY`, `MSG91_TEMPLATE_ID`).

4. **File Storage (`STORAGE_DRIVER`):**
   - Local default stores validated uploads in `./storage/uploads/` served via access-controlled `/api/files/[id]`.
   - For cloud object storage in serverless deployments, configure `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, and `SUPABASE_STORAGE_BUCKET`.

5. **WebAuthn / Biometric Login (`WEBAUTHN_RP_ID`, `WEBAUTHN_ORIGIN`):**
   - Set `WEBAUTHN_RP_ID` to your production domain (e.g. `portal.dimitridesign.edu.in`) and `WEBAUTHN_ORIGIN` to `https://portal.dimitridesign.edu.in` (HTTPS is required by browsers for Passkeys / Face ID / Touch ID / Windows Hello).
