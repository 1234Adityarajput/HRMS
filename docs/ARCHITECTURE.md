# Architecture Guide — Enterprise HRMS

## Separated Frontend & Backend Monorepo

Enterprise HRMS enforces strict separation between the **Frontend Next.js application (`frontend/`)** and the **Backend Next.js API application (`backend/`)**:

- **`frontend/` (Port `3000`):** Renders UI pages, layouts, forms, tables, and charts. Communicates with `backend/` exclusively over HTTP (`NEXT_PUBLIC_BACKEND_API_URL` in browser, `BACKEND_INTERNAL_URL` in Server Components) via `frontend/src/services/` (`apiRequest`, `apiFormDataRequest`, `apiDownload`).
- **`backend/` (Port `3001`):** Owns PostgreSQL connectivity, Prisma ORM 7, Auth.js v5 session issuance, RBAC enforcement, business logic (`backend/src/modules/`), repositories (`backend/src/repositories/`), audit logging, private file storage (`backend/storage/`), and Excel/PDF export generation (`exceljs`, `pdfkit`).

## Implemented Module Architecture

- **Core Auth, RBAC, Employees, Departments, Designations, Managers, Dashboard, Audit**
- **Shifts & Attendance (`backend/src/modules/shifts/`, `backend/src/modules/attendance/`):** Server-generated timezone-aware timestamps, breaks, regularizations, overtime approvals, manual adjustments, and exports.
- **Leave Management (`backend/src/modules/leaves/` + `backend/src/repositories/leave.repository.ts` + `frontend/src/components/leaves/`):**
  - **Leave Calculation Engine (`leave-calculator.ts`):** Pure backend calculator reading the employee's assigned `Shift.weeklyOffDays` (falling back to `AttendancePolicy.weeklyOffDays` rather than hardcoding Saturday/Sunday), company `Holiday` records, half-day selection, and policy exclusion flags (`excludeWeeklyOffs`, `excludeHolidays`). Frontend never computes authoritative leave days.
  - **Policy Resolution & History:** Effective-date resolution checks active employee `LeavePolicyAssignment` -> department `LeavePolicyAssignment` -> company default `LeavePolicy`. Reassignments close previous open-ended records cleanly without modifying previously approved leave records.
  - **Transactional Balance Ledger:** `ensureLeaveBalanceInTx` and `recordBalanceLedgerChangeInTx` execute inside `prisma.$transaction(...)` with unique `referenceKey` tokens (`reserve:<id>`, `release:<id>`, `deduct:<id>`, `restore:<id>`) preventing duplicate deductions or restorations under concurrent requests.
  - **Attendance Integration:** Approving a leave updates or creates `Attendance` rows (`ON_LEAVE` / `HALF_DAY`) with `leaveApplicationId` while preserving existing check-in/check-out punch records. Approving leave cancellation removes punchless placeholder `ON_LEAVE` rows or restores punched `PRESENT`/`LATE` status inside the same DB transaction.
- **Notifications (`backend/src/modules/notifications/` + `NotificationDropdown.tsx`):** Persistent PostgreSQL alerts triggered across attendance, shifts, leave submissions, approvals/rejections, cancellations, balance adjustments, payroll approvals, finalizations, payslips, advances, loans, and salary payments.
- **Payroll & Salary Management (`backend/src/modules/payroll/` + `frontend/src/components/payroll/`):**
  - **Arbitrary-Precision Payroll Engine (`payroll-calculator.ts`):** Uses `decimal.js` (`ROUND_HALF_UP`, 20-digit precision) across `CALENDAR_DAYS`, `FIXED_PAYABLE_DAYS`, and `WORKING_DAYS`, integrating Phase 3 attendance/overtime, Phase 4 paid vs unpaid leaves, approved bonuses/incentives, loan/advance EMIs, and database-driven statutory configurations (`PF`, `ESI`, State `PROFESSIONAL_TAX` slabs, and Financial Year `TDS` slabs).
  - **Finalization & Immutable Snapshots (`payroll-run.service.ts`):** Enforces calculation error checks blocking finalization, freezes immutable `Payslip.snapshotJson` records (including INR amount in words via `inrAmountInWords`), posts idempotent `LoanRepayment` entries with `referenceKey`, and queues `PayrollPayment` rows inside a single Prisma transaction.
  - **Payslip & Export Rendering:** Server-side `pdfkit` PDF payslip rendering + `exceljs` / CSV bank transfer and 14 statutory/financial reports, gated behind strict role and ownership verification.
- **Department & Organization Management (`backend/src/modules/org/`, extending `departments/`, `designations/`, `managers/` & `frontend/src/components/organization/`):**
  - **Full Hierarchy (`Company → Branch → Department → Team → Employee`):** Supports parent/child sub-departments, cost centers with budgets, branch managers, designation reporting levels, and cycle guards across departments, designations, and managers.
  - **Teams & Transactional Transfers (`team-transfer.service.ts`):** Preserves historical `TeamMember` (`leftAt`) and `ReportingManager` (`effectiveTo`, `isActive: false`) records across employee transfers inside a single `prisma.$transaction`, updating current employee organizational attributes without mutating historical attendance, leaves, or finalized payroll snapshots.
  - **Interactive Org Chart & Reports (`org-chart-reports.service.ts`):** Role-scoped hierarchy projection (Admin company-wide, Manager subordinate-scoped, Employee department/team-scoped) plus 5 downloadable `.xlsx`/`.pdf`/`.csv` reports.

## Module Integration Standard

Every subsequent business module (`payroll`, `expenses`, `projects`, etc.) follows the same contract:
1. **Schema & Migrations (`backend/prisma/schema.prisma`):** Add UUID models/enums (use `Decimal` for financial/day quantities) and run `npm --prefix backend run db:migrate`.
2. **Repository & Module Service (`backend/src/repositories/`, `backend/src/modules/<module>/`):** Encapsulate Prisma queries, Zod validation, notifications, and `recordAuditLog()` calls.
3. **API Route Handlers (`backend/src/app/api/<module>/`):** Enforce `requireApiAuth()` + `assertPermission(...)`, validate input, and return `apiSuccess` / `apiError`.
4. **Frontend Services & Workspaces (`frontend/src/types/`, `frontend/src/services/`, `frontend/src/components/`, `frontend/src/app/(dashboard)/`):** Add typed HTTP client functions, build screens using shared primitives, and activate entries in `frontend/src/lib/navigation.ts`.
