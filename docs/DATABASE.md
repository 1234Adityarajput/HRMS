# Database Design — Enterprise HRMS

All database schemas, migrations, and Prisma 7 configurations live exclusively inside `backend/`.

## Neon PostgreSQL & Prisma 7 Configuration

- **Provider:** Neon Serverless PostgreSQL (`neondb`)
- **ORM:** Prisma ORM 7 (`prisma-client` generator outputting to `backend/src/generated/prisma`)
- **Driver Adapter:** `@prisma/adapter-pg` with `pg.Pool` (`connectionTimeoutMillis: 15000`) and Prisma `transactionOptions` (`maxWait: 10000`, `timeout: 30000`) in `backend/src/lib/db/prisma.ts`
- **Config File:** `backend/prisma.config.ts`

## Schema Models & Relations

- **Organization:** `Company`, `Branch`, `Department`, `Designation`
- **Identity & RBAC:** `Role`, `Permission`, `RolePermission`, `User`, `PasswordResetToken`
- **People & Reporting:** `Employee`, `ReportingManager`
- **Attendance & Shifts (Phase 3):** `AttendancePolicy`, `Holiday`, `Shift`, `ShiftAssignment`, `Attendance` (includes optional `leaveApplicationId` FK for Phase 4 integration), `AttendanceBreak`, `AttendanceRegularization`, `OvertimeRequest`, `Notification`.
- **Leave Management (Phase 4):**
  - `LeaveType`: Configurable leave type definitions (`isPaid`, `maxAnnualAllocation`, `monthlyAccrualDays`, `carryForwardAllowed`, `maxCarryForwardDays`, `encashmentAllowed`, `minNoticeDays`, `maxConsecutiveDays`, `halfDayAllowed`, `negativeBalanceAllowed`, `requiresDocument`, `applicableEmploymentTypes[]`, `applicableDepartmentIds[]`, `applicableGenders[]`, `isActive`).
  - `LeavePolicy` & `LeavePolicyRule`: Effective-dated leave policy rules (`excludeWeeklyOffs`, `excludeHolidays`, `allowPastDateLeave`, `maxPastDateDays`, `probationRestricted`, `joiningDateEligibilityDays`, `requiresApproval`, `reservePendingBalance`, `allowApprovedCancellation`, `requireCancellationApproval`, `allowManagerSelfApproval`, `requireEmergencyContact`, `isDefault`) and per-`LeaveType` entitlements (`annualAllocation`, `monthlyAccrual`, `carryForwardAllowed`, `maxCarryForward`, `maxAccumulation`, `probationAllowed`, `requiresApproval`).
  - `LeavePolicyAssignment`: Historical employee and department policy assignments (`effectiveFrom`, `effectiveTo`, `isActive`).
  - `LeaveBalance`: Per-employee, per-leave-type annual summary (`@@unique([employeeId, leaveTypeId, year])`) storing `openingBalance`, `annualAllocation`, `accruedBalance`, `usedDays`, `pendingDays`, `carryForwardDays`, `expiredDays`, `manualAdjustmentDays`, `encashedDays`, and `availableDays` as `Decimal(6, 2)`.
  - `LeaveBalanceTransaction`: Immutable historical ledger recording every change (`OPENING`, `ANNUAL_ALLOCATION`, `MONTHLY_ACCRUAL`, `PENDING_RESERVE`, `PENDING_RELEASE`, `APPROVED_DEDUCTION`, `CANCELLATION_RESTORE`, `CARRY_FORWARD`, `EXPIRED`, `ENCASHMENT`, `MANUAL_ADJUSTMENT`) with `balanceBefore`, `balanceAfter`, `reason`, and unique `referenceKey` idempotency guard.
  - `LeaveApplication`: Full/half-day (`HalfDaySession`) applications storing backend-computed `totalDays`, `excludedWeeklyOffDays`, `excludedHolidayDays`, `leaveDates[]`, `status` (`DRAFT`, `PENDING`, `APPROVED`, `REJECTED`, `CANCELLED`, `WITHDRAWN`), `assignedApproverEmployeeId`, and private attachment keys.
  - `LeaveApproval`: Audit history of actions (`SUBMITTED`, `APPROVED`, `REJECTED`, `OVERRIDDEN`, `WITHDRAWN`, `CANCEL_REQUESTED`, `CANCEL_APPROVED`, `CANCEL_REJECTED`, `APPROVER_REASSIGNED`).
  - `LeaveCancellationRequest`: Cancellation requests on approved leaves with `requiresApproval`, `status` (`PENDING`, `APPROVED`, `REJECTED`), and reviewer details.
- **Compliance & Security:** `LoginActivity`, `AuditLog` (extended with `LEAVE_APPLY`, `LEAVE_APPROVE`, `LEAVE_REJECT`, `LEAVE_WITHDRAW`, `LEAVE_CANCEL_REQUEST`, `LEAVE_CANCEL_APPROVE`, `LEAVE_CANCEL_REJECT`, `LEAVE_BALANCE_ADJUST`, `LEAVE_POLICY_ASSIGN`).

## Applied Migrations

- `20261204093837_phase2_core_hrms`: Phase 1 + Phase 2 schema applied to Neon (`neondb`).
- `20261204100639_phase3_attendance_shifts`: Phase 3 Attendance, Shifts, Regularizations, Overtime, Holidays, Policy & Notifications schema applied to Neon (`neondb`).
- `20261204112426_phase4_leave_management`: Phase 4 Leave Types, Policies, Assignments, Balances, Transactions, Applications, Approvals, Cancellations & Attendance link applied to Neon (`neondb`).

## Migration Commands

```bash
npm --prefix backend run db:validate
npm --prefix backend run db:generate
npm --prefix backend run db:migrate -- --name <name>
npm --prefix backend run db:migrate:deploy
```
