# Enterprise HRMS

Production-ready modular Human Resource Management System with a **strictly separated `frontend/` and `backend/` architecture**, connected to **Neon PostgreSQL** via **Prisma ORM 7** and **Auth.js v5**.

- **`frontend/`** (`http://localhost:3000`): Next.js 16 (App Router) UI, `Slate & Indigo Enterprise` theme, Shadcn UI, Recharts, React Hook Form + Zod, role-based layouts, and HTTP API client services.
- **`backend/`** (`http://localhost:3001`): Next.js 16 Route Handlers, repositories, module services, Auth.js v5 + HTTP-only JWT sessions, PostgreSQL RBAC enforcement, Prisma ORM 7 (`@prisma/adapter-pg`), Zod validation, private storage, Excel/PDF exports (`exceljs` / `pdfkit`), and audit logging.

---

## Implemented Modules (Phase 1 + Phase 2 + Phase 3 + Phase 4 + Phase 5 + Phase 6)

- **Authentication & Security:** Login (Show/Hide Password & Remember Me), Logout, Forgot/Reset Password, Login Activity tracking, Rate Limiting, and Initial Admin Bootstrap (`/setup` & `setup:admin`).
- **Role-Based Access Control (RBAC):** Three system roles (`ADMIN`, `MANAGER`, `EMPLOYEE`) enforced server-side via `RolePermission` in Neon PostgreSQL, plus `/roles` permission matrix UI.
- **Employee, Department, Designation & Manager Management:** Full profiles, Photo upload/retrieval, Status management, Departments & Designations CRUD with deactivation guards, Manager Hierarchy with circular-loop cycle detection, and Manager Team view (`/team`).
- **Attendance & Shift Management (Phase 3):** Server-verified Check-In / Check-Out, Break tracking, Shift CRUD & history-preserving Assignments (`/shifts`, `/shifts/assignments`), Regularizations with attachments (`/regularizations`), Overtime tracking & approvals (`/overtime`), Admin Manual overrides & Policy/Holiday config (`/attendance/overview`), Attendance History (`/attendance/history`), and Reports (`/reports`).
- **Complete Leave Management System (Phase 4):** Configurable Leave Types (`/leaves/types`), effective-dated Leave Policies (`/leaves/policies`), dynamic weekly-off & holiday leave calculator, transactional `LeaveBalanceTransaction` ledger (`/leaves/balances`), Approvals & Cancellations (`/leaves/approvals`), Attendance auto-sync, Calendar (`/leaves/calendar`), and 8 `.xlsx`/`.pdf` Reports (`/leaves/reports`).
- **Complete Payroll & Salary Management System (Phase 5):**
  - **Salary Components, Structures & Revisions (`/payroll/structures`, `/payroll/salaries`):** Admin-configurable Earnings, Deductions & Employer Contributions (`BASIC`, `HRA`, `CONVEYANCE`, `SPECIAL_ALLOWANCE`, `PF_EMPLOYER`, custom rules), CTC vs Gross vs Net breakdowns, effective-dated Salary Assignments preserving historical snapshots & `SalaryRevision` timeline, and confidential bank/PAN/UAN/tax profiles with masked account display.
  - **Decimal Calculation Engine & Statutory Compliance (`/payroll/statutory`, `/payroll/process`):** Arbitrary-precision `decimal.js` arithmetic (`CALENDAR_DAYS`, `FIXED_PAYABLE_DAYS`, `WORKING_DAYS`), Attendance & Approved Overtime integration, Paid vs Unpaid LWP Leave deduction, and dynamic versioned database statutory rules (`PF`, `ESI`, State-wise `PROFESSIONAL_TAX` slabs, Financial Year `TDS` slabs + Employee `TaxDeclaration`).
  - **Bonuses, Incentives, Advances & Loans (`/payroll/bonuses`, `/payroll/advances`):** Admin bonuses/recurring allowances, Manager team incentive proposals with Admin approval, Salary Advance & Employee Loan applications/disbursement with automated EMI payroll deductions and `LoanRepayment` ledger.
  - **Approval Workflow, Payslip PDFs, Bank Payments & Reports (`/payroll/history`, `/payroll/payslips`, `/payroll/payments`, `/payroll/reports`):** Multi-stage workflow (`CALCULATED` -> `PENDING_APPROVAL` -> `APPROVED` -> `FINALIZED` -> `PAID`) locking finalized runs, `pdfkit` INR payslips with Net Salary in words & strict ownership RBAC, NEFT/CSV/XLSX Bank Transfer exports, and all 14 `.xlsx`/`.pdf`/`.csv` Payroll & Statutory Reports.
- **Department & Organization Management (Phase 6):**
  - **Organization Overview, Cost Centers & Governance (`/organization`):** Company legal profile & defaults, `CostCenter` budgets, `requireTransferApproval` & `allowMultiTeamMembership` settings, and Recharts headcount analytics across branches & departments.
  - **Branches, Departments, Teams & Designations (`/branches`, `/departments`, `/teams`, `/designations`):** Regional branch CRUD & Branch Manager assignments with safe deactivation guards; hierarchical sub-departments, cost centers & annual budgets with cycle protection; cross-functional teams, Team Leaders & membership history (`TeamMember` `leftAt` preservation) with Manager-scoped controls; and designations with employment category & reporting designation hierarchy.
  - **Reporting Hierarchy, Interactive Org Chart & Employee Transfers (`/managers`, `/org-chart`, `/transfers`, `/organization/reports`):** Active & historical `ReportingManager` tracking with circular-loop rejection; expandable visual Company → Branch → Department → Team → Employee org chart with branch/department filters & privacy scoping; transactional multi-dimension employee transfers (Branch, Department, Team, Designation, Manager) with optional approval workflow that preserve historical attendance, leaves & finalized payrolls; and 5 `.xlsx`/`.pdf`/`.csv` Organization Reports.

---

## Running Locally

### 1. Environment Configuration

- **`backend/.env`** (configured with Neon PostgreSQL `DATABASE_URL`, `AUTH_SECRET`, `AUTH_URL="http://localhost:3001"`, `FRONTEND_ORIGIN="http://localhost:3000"`, `INITIAL_SETUP_TOKEN`). Never expose database credentials in `frontend/`.
- **`frontend/.env.local`** (`NEXT_PUBLIC_BACKEND_API_URL="http://localhost:3001"`, `BACKEND_INTERNAL_URL="http://localhost:3001"`).

### 2. Neon PostgreSQL & Prisma 7 Migrations

```bash
npm --prefix backend run db:validate
npm --prefix backend run db:generate
npm --prefix backend run db:migrate -- --name <migration_name>
```

### 3. Initial Admin Creation

No default admin credentials exist in source code. Create the first Administrator using **either**:

- **Web Setup UI:** Visit `http://localhost:3000/setup` and supply `INITIAL_SETUP_TOKEN` from `backend/.env`.
- **Server CLI:**

```bash
COMPANY_NAME="Acme IT Systems" COMPANY_CODE="ACME" ADMIN_NAME="Alex Morgan" ADMIN_EMAIL="admin@acme.com" ADMIN_PASSWORD="YourStrong!Password1" npm --prefix backend run setup:admin
```

Once an `ADMIN` exists, `/api/setup/admin` permanently locks (`409 Conflict`).

### 4. Start Backend & Frontend

```bash
# Terminal 1 — Backend API (http://localhost:3001)
npm --prefix backend run dev

# Terminal 2 — Frontend UI (http://localhost:3000)
npm --prefix frontend run dev
```

*(Root workspace scripts `npm run dev:backend` and `npm run dev:frontend` are also available.)*

---

## Documentation Index

- [Architecture Guide](docs/ARCHITECTURE.md)
- [Database Design](docs/DATABASE.md)
- [Security Architecture](docs/SECURITY.md)
- [API Standards](docs/API_STANDARDS.md)
- [Implementation Status](docs/IMPLEMENTATION_STATUS.md)
