# Security Architecture — Enterprise HRMS

## 1. Credential & Database Isolation
- Neon PostgreSQL `DATABASE_URL`, `AUTH_SECRET`, and `INITIAL_SETUP_TOKEN` exist exclusively in `backend/.env`.
- `frontend/` has zero access to Prisma, PostgreSQL, password hashes, or private storage files.

## 2. Authentication & Session Controls
- **Hashing:** `bcryptjs` (cost factor `12`).
- **Cookies:** Encrypted Auth.js v5 JWT stored in HTTP-only `SameSite=Lax` cookie (`8h` standard, `30d` when Remember Me is selected).
- **Live Account Validation:** `getServerSessionUser()` re-queries `User.status` and `Role.code` from Neon PostgreSQL so deactivated accounts are blocked immediately.
- **Rate Limiting:** Login and password-reset endpoints are protected by `InMemoryRateLimiter` (`AUTH_RATE_LIMIT`).

## 3. Server-Side RBAC Matrix
- Every protected endpoint enforces `requireApiAuth()` / `requireApiPermission()` (checking PostgreSQL `RolePermission`) and record-level ownership:
  - `ADMIN`: Full organizational, employee, role, and audit access.
  - `MANAGER`: Strictly scoped to `ReportingManager` assigned subordinates (`isEmployeeAssignedToManager`); `403 Forbidden` on unassigned employees and admin endpoints.
  - `EMPLOYEE`: Strictly scoped to own profile (`GET/PATCH /api/employees/me` or own ID); `403 Forbidden` on employee lists, other profiles, and admin endpoints.
  - **Payroll Confidentiality Isolation:** `MANAGER` is denied `PAYROLL_SALARY_READ`, `PAYROLL_SALARY_MANAGE`, `PAYROLL_PROCESS`, `PAYROLL_FINALIZE`, company salary structures, and other employees' payslips (`403 Forbidden`). `EMPLOYEE` and `MANAGER` can access only their own compensation, tax declarations, advances/loans, and PDF payslips (`bankAccountNumber` is always masked to last 4 digits outside admin bank transfer exports).
  - **Organization Hierarchy & Team Scoping:** `MANAGER` team mutations (`PUT/POST/DELETE /api/org/teams/[id]*`) are strictly enforced to teams where the actor is the assigned `leaderEmployeeId` or parent department head (`403` on out-of-scope teams). `EMPLOYEE` organizational views (`GET /api/org/chart`, `/api/org/teams`) redact salary/payroll fields and scope employees to permitted branch/department peers.

## 4. Audit Logging & Storage
- All authentication events (`LOGIN_SUCCESS`, `LOGIN_FAILURE`, `LOGOUT`), HR mutations, manager assignments, and RBAC permission updates are recorded in `AuditLog` without logging passwords or tokens.
- Profile photos are validated (PNG/JPEG/WebP, max 5 MB) and stored in `backend/storage/employee-photos/` outside public directories.
