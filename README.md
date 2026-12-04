# Enterprise HRMS

Production-ready modular Human Resource Management System with a **strictly separated `frontend/` and `backend/` architecture**, connected to **Neon PostgreSQL** via **Prisma ORM 7** and **Auth.js v5**.

- **`frontend/`** (`http://localhost:3000`): Next.js 16 (App Router) UI, `Slate & Indigo Enterprise` theme, Shadcn UI, Recharts, React Hook Form + Zod, role-based layouts, and HTTP API client services.
- **`backend/`** (`http://localhost:3001`): Next.js 16 Route Handlers, repositories, module services, Auth.js v5 + HTTP-only JWT sessions, PostgreSQL RBAC enforcement, Prisma ORM 7 (`@prisma/adapter-pg`), Zod validation, private storage, Excel/PDF exports (`exceljs` / `pdfkit`), and audit logging.

---

## Implemented Modules (Phase 1 + Phase 2 + Phase 3 + Phase 4)

- **Authentication & Security:** Login (Show/Hide Password & Remember Me), Logout, Forgot/Reset Password, Login Activity tracking, Rate Limiting, and Initial Admin Bootstrap (`/setup` & `setup:admin`).
- **Role-Based Access Control (RBAC):** Three system roles (`ADMIN`, `MANAGER`, `EMPLOYEE`) enforced server-side via `RolePermission` in Neon PostgreSQL, plus `/roles` permission matrix UI.
- **Employee, Department, Designation & Manager Management:** Full profiles, Photo upload/retrieval, Status management, Departments & Designations CRUD with deactivation guards, Manager Hierarchy with circular-loop cycle detection, and Manager Team view (`/team`).
- **Attendance & Shift Management (Phase 3):** Server-verified Check-In / Check-Out, Break tracking, Shift CRUD & history-preserving Assignments (`/shifts`, `/shifts/assignments`), Regularizations with attachments (`/regularizations`), Overtime tracking & approvals (`/overtime`), Admin Manual overrides & Policy/Holiday config (`/attendance/overview`), Attendance History (`/attendance/history`), and Reports (`/reports`).
- **Complete Leave Management System (Phase 4):**
  - **Leave Types & Policies (Admin):** Configurable Leave Types (`/leaves/types` with standard templates CL/SL/EL/PL/Paid/LWP/Comp-Off/ML/PAT/BL/MAR + custom types) and effective-dated Leave Policies (`/leaves/policies`) with employee/department assignments preventing overlapping conflicts.
  - **Leave Calculation Engine & Balance Ledger:** Reusable backend duration engine excluding dynamic employee weekly offs (from assigned shift or company `AttendancePolicy`, never hardcoded weekends) and holidays, half-day counting (`0.5`d), plus transactional immutable `LeaveBalanceTransaction` ledger (`/leaves/balances`) with idempotency keys preventing duplicate deductions/restorations.
  - **Application, Approval, Withdrawal & Cancellation Workflows:** Employee Leave Dashboard (`/leaves`), Apply Leave with live backend preview (`/leaves/apply`), History & Withdrawal/Cancellation (`/leaves/history`), Manager & Admin Approvals Queue with overlapping team availability check & overrides (`/leaves/approvals`), and Admin Leave Dashboard with Recharts analytics (`/leaves/admin`).
  - **Attendance Sync, Leave Calendar, Notifications & Reports:** Approved leaves automatically synchronize `Attendance` (`ON_LEAVE` / `HALF_DAY`) while preserving punch logs and restoring upon cancellation; role-scoped Monthly/Weekly/List Leave Calendar (`/leaves/calendar`); real-time header notifications; and 8 Leave Reports with `.xlsx` & `.pdf` exports (`/leaves/reports`).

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
