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
- **Compliance & Security:** `LoginActivity`, `AuditLog` (extended with `LEAVE_*` and Phase 5 `SALARY_STRUCTURE_ASSIGN`, `SALARY_REVISION`, `PAYROLL_CALCULATE`, `PAYROLL_SUBMIT`, `PAYROLL_APPROVE`, `PAYROLL_REJECT`, `PAYROLL_FINALIZE`, `PAYROLL_PAID`, `BONUS_*`, `ADVANCE_*`, `LOAN_*`, `PAYSLIP_GENERATE`, `STATUTORY_CONFIG_UPDATE`).
- **Payroll & Salary Management (Phase 5):**
  - **Compensation Profiles & Templates:** `EmployeePayrollProfile`, `SalaryComponent`, `SalaryStructure`, `SalaryStructureComponent`, `EmployeeSalaryAssignment`, `SalaryRevision`.
  - **Statutory & Tax Declarations:** `StatutoryConfiguration` (effective-dated versioned `rulesJson` per `PF`, `ESI`, `PROFESSIONAL_TAX` by `stateCode`, `TDS` by `financialYear`), `TaxDeclaration`.
  - **Bonuses, Advances & Loans:** `Bonus`, `Incentive`, `SalaryAdvance`, `EmployeeLoan`, `LoanRepayment` (idempotent `referenceKey` ledger).
  - **Payroll Runs, Payslips & Disbursements:** `PayrollPeriod`, `PayrollRun`, `EmployeePayroll`, `PayrollEarning`, `PayrollDeduction`, `PayrollApproval`, `Payslip` (immutable `snapshotJson`), `PayrollPayment`.
- **Department & Organization Management (Phase 6):**
  - **Company Governance & Cost Centers:** Extended `Company` (`requireTransferApproval`, `allowMultiTeamMembership`), `Branch` (`managerEmployeeId`), `Department` (`costCenterId`, `annualBudget`), `Designation` (`employmentCategory`, `reportingDesignationId`), and `CostCenter`.
  - **Teams & Employee Transfers:** `Team`, `TeamMember` (preserves historical membership with `joinedAt`, `leftAt`, `isActive`), and `EmployeeTransfer` (tracks `from`/`to` Branch, Department, Team, Designation, Manager, `effectiveDate`, `reason`, `status`).

## Applied Migrations

- `20261204093837_phase2_core_hrms`: Phase 1 + Phase 2 schema applied to Neon (`neondb`).
- `20261204100639_phase3_attendance_shifts`: Phase 3 Attendance, Shifts, Regularizations, Overtime, Holidays, Policy & Notifications schema applied to Neon (`neondb`).
- `20261204112426_phase4_leave_management`: Phase 4 Leave Types, Policies, Assignments, Balances, Transactions, Applications, Approvals, Cancellations & Attendance link applied to Neon (`neondb`).
- `20261204122512_phase5_payroll_salary`: Phase 5 Salary Structures, Assignments, Revisions, Statutory Configs, Tax Declarations, Bonuses, Incentives, Advances, Loans, Payroll Runs, Payslips & Payments schema applied to Neon (`neondb`).
- `20261204131500_phase6_department_organization`: Phase 6 CostCenters, Teams, TeamMembers, EmployeeTransfers & extended Company/Branch/Department/Designation hierarchy applied to Neon (`neondb`).

## Migration Commands

```bash
npm --prefix backend run db:validate
npm --prefix backend run db:generate
npm --prefix backend run db:migrate -- --name <name>
npm --prefix backend run db:migrate:deploy
```
