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
