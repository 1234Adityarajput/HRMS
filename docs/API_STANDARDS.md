# API Standards — Enterprise HRMS

All backend REST APIs live under `backend/src/app/api/` and are consumed by `frontend/src/services/` over HTTP with credentialed CORS (`FRONTEND_ORIGIN`).

## Standard Response Envelope

- **Success:** `{ "success": true, "data": ..., "message": "...", "meta": { "pagination": { ... } } }`
- **Error:** `{ "success": false, "error": { "code": "...", "message": "...", "details": [...] } }`

## Phase 2 Endpoints

- **Auth & Setup:** `/api/health`, `/api/setup/admin`, `/api/auth/login`, `/api/auth/logout`, `/api/auth/me`, `/api/auth/[...nextauth]`, `/api/auth/forgot-password`, `/api/auth/reset-password`
- **Organization & People:** `/api/employees`, `/api/employees/me`, `/api/employees/[id]`, `/api/employees/[id]/status`, `/api/employees/[id]/photo`, `/api/departments`, `/api/designations`, `/api/branches`, `/api/managers/team`, `/api/managers/assignments`, `/api/roles`, `/api/dashboard`, `/api/audit-logs`

## Phase 3 Endpoints

- **Attendance & Breaks:** `GET /api/attendance/today`, `POST /api/attendance/check-in`, `POST /api/attendance/check-out`, `POST /api/attendance/breaks/start`, `POST /api/attendance/breaks/end`, `GET /api/attendance/breaks/history`, `GET /api/attendance/history`, `GET /api/attendance/[id]`, `GET /api/attendance/summary`, `GET /api/attendance/overview`, `POST /api/attendance/manual`, `GET/PUT /api/attendance/policy`, `POST /api/attendance/holidays`, `DELETE /api/attendance/holidays/[id]`, `GET /api/attendance/reports`
- **Shifts, Regularizations, Overtime & Notifications:** `/api/shifts`, `/api/shifts/[id]`, `/api/shifts/[id]/status`, `/api/shifts/assignments`, `/api/shifts/employee`, `/api/shifts/team`, `/api/regularizations`, `/api/overtime`, `/api/overtime/summary`, `/api/notifications`, `/api/notifications/[id]/read`

## Phase 4 Endpoints (Leave Management)

### Leave Types & Policies
- `GET /api/leaves/types` & `POST /api/leaves/types` — Paginated, filterable leave types listing & Admin creation
- `POST /api/leaves/types/seed` — Seeds configurable standard leave type presets (`CL`, `SL`, `EL`, `PL`, `PAID`, `LWP`, `COMP_OFF`, `ML`, `PAT`, `BL`, `MAR`)
- `PUT /api/leaves/types/[id]` & `PATCH /api/leaves/types/[id]/status` — Update leave type & toggle active status
- `GET /api/leaves/policies`, `POST /api/leaves/policies`, `PUT /api/leaves/policies/[id]` — Manage effective-dated leave policies and per-type rules
- `POST /api/leaves/policies/assign` — Assign leave policy to employees or a department preserving prior assignments and preventing overlapping conflicts

### Leave Applications, Preview & Approvals
- `POST /api/leaves/preview` — Server-side leave duration, weekly off exclusion, holiday exclusion, and remaining balance preview
- `GET /api/leaves` (`?scope=self|team|all`, pagination, sorting, multi-filters) & `POST /api/leaves` (JSON or `multipart/form-data` with optional attachment)
- `GET /api/leaves/[id]` — Leave application detail, approval history & overlapping department leaves
- `POST /api/leaves/[id]/approve` & `POST /api/leaves/[id]/reject` — Manager (assigned team, self-approval blocked) & Admin approval/override with transactional balance update + Attendance synchronization
- `PATCH /api/leaves/[id]/approver` — Admin approver reassignment
- `POST /api/leaves/[id]/withdraw` — Withdraw own `DRAFT`/`PENDING` application and release reserved pending balance
- `POST /api/leaves/[id]/cancel` — Cancel approved leave (instant or routed for approval per policy)
- `GET /api/leaves/cancellations` & `POST /api/leaves/cancellations/[id]/review` — Review pending cancellation requests, restoring leave balance and cleaning up Attendance rows on approval

### Leave Balances, Dashboard, Calendar & Reports
- `GET /api/leaves/balances` (`?employeeId=&year=`) — Role-scoped annual balances
- `GET /api/leaves/balances/ledger` — Immutable balance transaction history
- `POST /api/leaves/balances/adjust` — Admin manual balance adjustment with mandatory audit reason & notification
- `GET /api/leaves/dashboard` — Role-specific Employee, Manager, or Admin leave dashboard payload
- `GET /api/leaves/calendar` (`?scope=self|team|company&startDate=&endDate=&departmentId=`) — Role-scoped leave & holiday events (private reasons redacted from peers)
- `GET /api/leaves/reports` (`reportType`: `employee`, `department`, `leave_type`, `monthly`, `annual`, `balance`, `pending`, `utilization`; `format`: `json`, `xlsx`, `pdf`, `csv`)

## Phase 5 Endpoints (Payroll & Salary Management)

- **Salary Components & Structures:** `GET/POST /api/payroll/components`, `POST /api/payroll/components/seed`, `PUT /api/payroll/components/[id]`, `GET/POST /api/payroll/structures`, `GET/PUT /api/payroll/structures/[id]`
- **Employee Salaries, Revisions & Confidential Profile:** `GET /api/payroll/salaries`, `POST /api/payroll/salaries/assign`, `POST /api/payroll/salaries/revise`, `GET /api/payroll/salaries/employee`, `PUT /api/payroll/salaries/profile/[employeeId]`
- **Statutory Configs & Tax Declarations:** `GET/POST /api/payroll/statutory`, `GET/PUT /api/payroll/tax-declarations`
- **Bonuses, Incentives, Advances & Loans:** `GET/POST /api/payroll/bonuses`, `POST /api/payroll/bonuses/[id]/decision`, `GET/POST /api/payroll/incentives`, `POST /api/payroll/incentives/[id]/decision`, `GET/POST /api/payroll/advances`, `POST /api/payroll/advances/[id]/decision`, `POST /api/payroll/loans`, `POST /api/payroll/loans/[id]/decision`
- **Payroll Processing, Workflow & Dashboard:** `GET /api/payroll/dashboard`, `GET/POST /api/payroll/periods`, `GET /api/payroll/runs`, `POST /api/payroll/runs/calculate`, `GET /api/payroll/runs/[id]`, `GET /api/payroll/employee-payroll/[id]`, `POST /api/payroll/runs/[id]/submit`, `POST /api/payroll/runs/[id]/approve`, `POST /api/payroll/runs/[id]/reject`, `POST /api/payroll/runs/[id]/finalize`
- **Payslips, Disbursements & 14 Reports:** `GET /api/payroll/payslips`, `GET /api/payroll/payslips/[id]`, `GET /api/payroll/payslips/[id]/pdf` (binary `%PDF`), `GET /api/payroll/payments`, `PATCH /api/payroll/payments/[id]`, `GET /api/payroll/payments/export` (`csv`/`xlsx`), `GET /api/payroll/reports` (`reportType`: `monthly`, `annual`, `employee_salary`, `department`, `earnings`, `deductions`, `net_salary`, `pf`, `esi`, `professional_tax`, `tds`, `overtime`, `loan_advance`, `payment`; `format`: `json`, `xlsx`, `pdf`, `csv`)

## Phase 6 Endpoints (Department & Organization Management)

- **Company, Branches & Cost Centers:** `GET/PUT /api/company`, `GET/POST /api/branches`, `GET/PUT /api/branches/[id]`, `PATCH /api/branches/[id]/status`, `GET/POST /api/org/cost-centers`, `PUT /api/org/cost-centers/[id]`
- **Departments, Designations & Reporting:** Extended `GET/POST /api/departments`, `GET/PUT /api/departments/[id]`, `GET/POST /api/designations`, `GET/PUT /api/designations/[id]`, `GET /api/managers/team?includeHistory=true`
- **Teams & Rosters:** `GET/POST /api/org/teams`, `GET/PUT /api/org/teams/[id]`, `PATCH /api/org/teams/[id]/status`, `POST/DELETE /api/org/teams/[id]/members`
- **Transfers, Org Chart, Dashboard & Reports:** `GET/POST /api/org/transfers`, `POST /api/org/transfers/[id]/review`, `GET /api/org/chart`, `GET /api/org/dashboard`, `GET /api/org/reports` (`reportType`: `branch_distribution`, `department_distribution`, `team_distribution`, `transfer_history`, `reporting_hierarchy`; `format`: `json`, `xlsx`, `pdf`, `csv`)
