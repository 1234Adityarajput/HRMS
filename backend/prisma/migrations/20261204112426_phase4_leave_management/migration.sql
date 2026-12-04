-- CreateEnum
CREATE TYPE "HalfDaySession" AS ENUM ('FIRST_HALF', 'SECOND_HALF');

-- CreateEnum
CREATE TYPE "LeaveApplicationStatus" AS ENUM ('DRAFT', 'PENDING', 'APPROVED', 'REJECTED', 'CANCELLED', 'WITHDRAWN');

-- CreateEnum
CREATE TYPE "LeaveApprovalAction" AS ENUM ('SUBMITTED', 'APPROVED', 'REJECTED', 'OVERRIDDEN', 'WITHDRAWN', 'CANCEL_REQUESTED', 'CANCEL_APPROVED', 'CANCEL_REJECTED', 'APPROVER_REASSIGNED');

-- CreateEnum
CREATE TYPE "LeaveTransactionType" AS ENUM ('OPENING', 'ANNUAL_ALLOCATION', 'MONTHLY_ACCRUAL', 'PENDING_RESERVE', 'PENDING_RELEASE', 'APPROVED_DEDUCTION', 'CANCELLATION_RESTORE', 'CARRY_FORWARD', 'EXPIRED', 'ENCASHMENT', 'MANUAL_ADJUSTMENT');

-- CreateEnum
CREATE TYPE "LeaveCancellationStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED');

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "AuditAction" ADD VALUE 'LEAVE_APPLY';
ALTER TYPE "AuditAction" ADD VALUE 'LEAVE_APPROVE';
ALTER TYPE "AuditAction" ADD VALUE 'LEAVE_REJECT';
ALTER TYPE "AuditAction" ADD VALUE 'LEAVE_WITHDRAW';
ALTER TYPE "AuditAction" ADD VALUE 'LEAVE_CANCEL_REQUEST';
ALTER TYPE "AuditAction" ADD VALUE 'LEAVE_CANCEL_APPROVE';
ALTER TYPE "AuditAction" ADD VALUE 'LEAVE_CANCEL_REJECT';
ALTER TYPE "AuditAction" ADD VALUE 'LEAVE_BALANCE_ADJUST';
ALTER TYPE "AuditAction" ADD VALUE 'LEAVE_POLICY_ASSIGN';

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "NotificationType" ADD VALUE 'LEAVE_SUBMITTED';
ALTER TYPE "NotificationType" ADD VALUE 'LEAVE_APPROVED';
ALTER TYPE "NotificationType" ADD VALUE 'LEAVE_REJECTED';
ALTER TYPE "NotificationType" ADD VALUE 'LEAVE_CANCELLATION_REQUESTED';
ALTER TYPE "NotificationType" ADD VALUE 'LEAVE_CANCELLATION_APPROVED';
ALTER TYPE "NotificationType" ADD VALUE 'LEAVE_CANCELLATION_REJECTED';
ALTER TYPE "NotificationType" ADD VALUE 'LEAVE_BALANCE_ADJUSTED';
ALTER TYPE "NotificationType" ADD VALUE 'LEAVE_UPCOMING';

-- AlterTable
ALTER TABLE "Attendance" ADD COLUMN     "leaveApplicationId" UUID;

-- CreateTable
CREATE TABLE "LeaveType" (
    "id" UUID NOT NULL,
    "companyId" UUID NOT NULL,
    "name" VARCHAR(120) NOT NULL,
    "code" VARCHAR(32) NOT NULL,
    "description" TEXT,
    "isPaid" BOOLEAN NOT NULL DEFAULT true,
    "maxAnnualAllocation" DECIMAL(6,2) NOT NULL DEFAULT 12,
    "monthlyAccrualDays" DECIMAL(5,2) NOT NULL DEFAULT 0,
    "carryForwardAllowed" BOOLEAN NOT NULL DEFAULT false,
    "maxCarryForwardDays" DECIMAL(6,2) NOT NULL DEFAULT 0,
    "encashmentAllowed" BOOLEAN NOT NULL DEFAULT false,
    "minNoticeDays" INTEGER NOT NULL DEFAULT 0,
    "maxConsecutiveDays" INTEGER,
    "halfDayAllowed" BOOLEAN NOT NULL DEFAULT true,
    "negativeBalanceAllowed" BOOLEAN NOT NULL DEFAULT false,
    "requiresDocument" BOOLEAN NOT NULL DEFAULT false,
    "applicableEmploymentTypes" "EmploymentType"[] DEFAULT ARRAY[]::"EmploymentType"[],
    "applicableDepartmentIds" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "applicableGenders" "Gender"[] DEFAULT ARRAY[]::"Gender"[],
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "LeaveType_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LeavePolicy" (
    "id" UUID NOT NULL,
    "companyId" UUID NOT NULL,
    "name" VARCHAR(120) NOT NULL,
    "code" VARCHAR(32) NOT NULL,
    "description" TEXT,
    "effectiveFrom" DATE NOT NULL,
    "effectiveTo" DATE,
    "excludeWeeklyOffs" BOOLEAN NOT NULL DEFAULT true,
    "excludeHolidays" BOOLEAN NOT NULL DEFAULT true,
    "allowPastDateLeave" BOOLEAN NOT NULL DEFAULT false,
    "maxPastDateDays" INTEGER NOT NULL DEFAULT 7,
    "probationRestricted" BOOLEAN NOT NULL DEFAULT false,
    "probationMonths" INTEGER NOT NULL DEFAULT 3,
    "joiningDateEligibilityDays" INTEGER NOT NULL DEFAULT 0,
    "requiresApproval" BOOLEAN NOT NULL DEFAULT true,
    "reservePendingBalance" BOOLEAN NOT NULL DEFAULT true,
    "allowApprovedCancellation" BOOLEAN NOT NULL DEFAULT true,
    "requireCancellationApproval" BOOLEAN NOT NULL DEFAULT true,
    "allowManagerSelfApproval" BOOLEAN NOT NULL DEFAULT false,
    "requireEmergencyContact" BOOLEAN NOT NULL DEFAULT false,
    "isDefault" BOOLEAN NOT NULL DEFAULT false,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "LeavePolicy_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LeavePolicyRule" (
    "id" UUID NOT NULL,
    "policyId" UUID NOT NULL,
    "leaveTypeId" UUID NOT NULL,
    "annualAllocation" DECIMAL(6,2) NOT NULL,
    "monthlyAccrual" DECIMAL(5,2) NOT NULL DEFAULT 0,
    "carryForwardAllowed" BOOLEAN NOT NULL DEFAULT false,
    "maxCarryForward" DECIMAL(6,2) NOT NULL DEFAULT 0,
    "maxAccumulation" DECIMAL(6,2) NOT NULL DEFAULT 30,
    "probationAllowed" BOOLEAN NOT NULL DEFAULT true,
    "requiresApproval" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "LeavePolicyRule_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LeavePolicyAssignment" (
    "id" UUID NOT NULL,
    "policyId" UUID NOT NULL,
    "employeeId" UUID,
    "departmentId" UUID,
    "assignedByUserId" UUID,
    "effectiveFrom" DATE NOT NULL,
    "effectiveTo" DATE,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "LeavePolicyAssignment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LeaveBalance" (
    "id" UUID NOT NULL,
    "companyId" UUID NOT NULL,
    "employeeId" UUID NOT NULL,
    "leaveTypeId" UUID NOT NULL,
    "year" INTEGER NOT NULL,
    "openingBalance" DECIMAL(6,2) NOT NULL DEFAULT 0,
    "annualAllocation" DECIMAL(6,2) NOT NULL DEFAULT 0,
    "accruedBalance" DECIMAL(6,2) NOT NULL DEFAULT 0,
    "usedDays" DECIMAL(6,2) NOT NULL DEFAULT 0,
    "pendingDays" DECIMAL(6,2) NOT NULL DEFAULT 0,
    "carryForwardDays" DECIMAL(6,2) NOT NULL DEFAULT 0,
    "expiredDays" DECIMAL(6,2) NOT NULL DEFAULT 0,
    "manualAdjustmentDays" DECIMAL(6,2) NOT NULL DEFAULT 0,
    "encashedDays" DECIMAL(6,2) NOT NULL DEFAULT 0,
    "availableDays" DECIMAL(6,2) NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "LeaveBalance_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LeaveBalanceTransaction" (
    "id" UUID NOT NULL,
    "companyId" UUID NOT NULL,
    "leaveBalanceId" UUID NOT NULL,
    "employeeId" UUID NOT NULL,
    "leaveTypeId" UUID NOT NULL,
    "leaveApplicationId" UUID,
    "year" INTEGER NOT NULL,
    "transactionType" "LeaveTransactionType" NOT NULL,
    "days" DECIMAL(6,2) NOT NULL,
    "balanceBefore" DECIMAL(6,2) NOT NULL,
    "balanceAfter" DECIMAL(6,2) NOT NULL,
    "referenceKey" VARCHAR(120),
    "reason" VARCHAR(500) NOT NULL,
    "createdByUserId" UUID,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "LeaveBalanceTransaction_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LeaveApplication" (
    "id" UUID NOT NULL,
    "companyId" UUID NOT NULL,
    "employeeId" UUID NOT NULL,
    "leaveTypeId" UUID NOT NULL,
    "policyId" UUID,
    "year" INTEGER NOT NULL,
    "startDate" DATE NOT NULL,
    "endDate" DATE NOT NULL,
    "isHalfDay" BOOLEAN NOT NULL DEFAULT false,
    "halfDaySession" "HalfDaySession",
    "totalDays" DECIMAL(5,2) NOT NULL,
    "excludedWeeklyOffDays" INTEGER NOT NULL DEFAULT 0,
    "excludedHolidayDays" INTEGER NOT NULL DEFAULT 0,
    "leaveDates" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "reason" TEXT NOT NULL,
    "emergencyContact" VARCHAR(150),
    "attachmentStorageKey" VARCHAR(512),
    "attachmentName" VARCHAR(255),
    "status" "LeaveApplicationStatus" NOT NULL DEFAULT 'PENDING',
    "assignedApproverEmployeeId" UUID,
    "reviewedByUserId" UUID,
    "reviewedAt" TIMESTAMP(3),
    "reviewComment" TEXT,
    "appliedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "withdrawnAt" TIMESTAMP(3),
    "cancelledAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "LeaveApplication_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LeaveApproval" (
    "id" UUID NOT NULL,
    "leaveApplicationId" UUID NOT NULL,
    "actorUserId" UUID NOT NULL,
    "actorRole" "SystemRole" NOT NULL,
    "action" "LeaveApprovalAction" NOT NULL,
    "comment" TEXT,
    "isOverride" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "LeaveApproval_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LeaveCancellationRequest" (
    "id" UUID NOT NULL,
    "leaveApplicationId" UUID NOT NULL,
    "employeeId" UUID NOT NULL,
    "reason" TEXT NOT NULL,
    "status" "LeaveCancellationStatus" NOT NULL DEFAULT 'PENDING',
    "requiresApproval" BOOLEAN NOT NULL DEFAULT true,
    "reviewedByUserId" UUID,
    "reviewedAt" TIMESTAMP(3),
    "reviewComment" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "LeaveCancellationRequest_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "LeaveType_companyId_isActive_idx" ON "LeaveType"("companyId", "isActive");

-- CreateIndex
CREATE UNIQUE INDEX "LeaveType_companyId_code_key" ON "LeaveType"("companyId", "code");

-- CreateIndex
CREATE INDEX "LeavePolicy_companyId_isActive_effectiveFrom_idx" ON "LeavePolicy"("companyId", "isActive", "effectiveFrom");

-- CreateIndex
CREATE UNIQUE INDEX "LeavePolicy_companyId_code_key" ON "LeavePolicy"("companyId", "code");

-- CreateIndex
CREATE INDEX "LeavePolicyRule_leaveTypeId_idx" ON "LeavePolicyRule"("leaveTypeId");

-- CreateIndex
CREATE UNIQUE INDEX "LeavePolicyRule_policyId_leaveTypeId_key" ON "LeavePolicyRule"("policyId", "leaveTypeId");

-- CreateIndex
CREATE INDEX "LeavePolicyAssignment_employeeId_isActive_effectiveFrom_idx" ON "LeavePolicyAssignment"("employeeId", "isActive", "effectiveFrom");

-- CreateIndex
CREATE INDEX "LeavePolicyAssignment_departmentId_isActive_effectiveFrom_idx" ON "LeavePolicyAssignment"("departmentId", "isActive", "effectiveFrom");

-- CreateIndex
CREATE INDEX "LeavePolicyAssignment_policyId_isActive_idx" ON "LeavePolicyAssignment"("policyId", "isActive");

-- CreateIndex
CREATE INDEX "LeaveBalance_companyId_year_idx" ON "LeaveBalance"("companyId", "year");

-- CreateIndex
CREATE INDEX "LeaveBalance_employeeId_year_idx" ON "LeaveBalance"("employeeId", "year");

-- CreateIndex
CREATE UNIQUE INDEX "LeaveBalance_employeeId_leaveTypeId_year_key" ON "LeaveBalance"("employeeId", "leaveTypeId", "year");

-- CreateIndex
CREATE UNIQUE INDEX "LeaveBalanceTransaction_referenceKey_key" ON "LeaveBalanceTransaction"("referenceKey");

-- CreateIndex
CREATE INDEX "LeaveBalanceTransaction_leaveBalanceId_createdAt_idx" ON "LeaveBalanceTransaction"("leaveBalanceId", "createdAt");

-- CreateIndex
CREATE INDEX "LeaveBalanceTransaction_employeeId_year_createdAt_idx" ON "LeaveBalanceTransaction"("employeeId", "year", "createdAt");

-- CreateIndex
CREATE INDEX "LeaveBalanceTransaction_leaveApplicationId_idx" ON "LeaveBalanceTransaction"("leaveApplicationId");

-- CreateIndex
CREATE INDEX "LeaveApplication_companyId_status_startDate_idx" ON "LeaveApplication"("companyId", "status", "startDate");

-- CreateIndex
CREATE INDEX "LeaveApplication_employeeId_status_startDate_idx" ON "LeaveApplication"("employeeId", "status", "startDate");

-- CreateIndex
CREATE INDEX "LeaveApplication_assignedApproverEmployeeId_status_idx" ON "LeaveApplication"("assignedApproverEmployeeId", "status");

-- CreateIndex
CREATE INDEX "LeaveApplication_startDate_endDate_idx" ON "LeaveApplication"("startDate", "endDate");

-- CreateIndex
CREATE INDEX "LeaveApproval_leaveApplicationId_createdAt_idx" ON "LeaveApproval"("leaveApplicationId", "createdAt");

-- CreateIndex
CREATE INDEX "LeaveCancellationRequest_leaveApplicationId_status_idx" ON "LeaveCancellationRequest"("leaveApplicationId", "status");

-- CreateIndex
CREATE INDEX "LeaveCancellationRequest_employeeId_status_idx" ON "LeaveCancellationRequest"("employeeId", "status");

-- AddForeignKey
ALTER TABLE "Attendance" ADD CONSTRAINT "Attendance_leaveApplicationId_fkey" FOREIGN KEY ("leaveApplicationId") REFERENCES "LeaveApplication"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LeaveType" ADD CONSTRAINT "LeaveType_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LeavePolicy" ADD CONSTRAINT "LeavePolicy_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LeavePolicyRule" ADD CONSTRAINT "LeavePolicyRule_policyId_fkey" FOREIGN KEY ("policyId") REFERENCES "LeavePolicy"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LeavePolicyRule" ADD CONSTRAINT "LeavePolicyRule_leaveTypeId_fkey" FOREIGN KEY ("leaveTypeId") REFERENCES "LeaveType"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LeavePolicyAssignment" ADD CONSTRAINT "LeavePolicyAssignment_policyId_fkey" FOREIGN KEY ("policyId") REFERENCES "LeavePolicy"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LeavePolicyAssignment" ADD CONSTRAINT "LeavePolicyAssignment_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "Employee"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LeavePolicyAssignment" ADD CONSTRAINT "LeavePolicyAssignment_departmentId_fkey" FOREIGN KEY ("departmentId") REFERENCES "Department"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LeaveBalance" ADD CONSTRAINT "LeaveBalance_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LeaveBalance" ADD CONSTRAINT "LeaveBalance_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "Employee"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LeaveBalance" ADD CONSTRAINT "LeaveBalance_leaveTypeId_fkey" FOREIGN KEY ("leaveTypeId") REFERENCES "LeaveType"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LeaveBalanceTransaction" ADD CONSTRAINT "LeaveBalanceTransaction_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LeaveBalanceTransaction" ADD CONSTRAINT "LeaveBalanceTransaction_leaveBalanceId_fkey" FOREIGN KEY ("leaveBalanceId") REFERENCES "LeaveBalance"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LeaveBalanceTransaction" ADD CONSTRAINT "LeaveBalanceTransaction_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "Employee"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LeaveBalanceTransaction" ADD CONSTRAINT "LeaveBalanceTransaction_leaveTypeId_fkey" FOREIGN KEY ("leaveTypeId") REFERENCES "LeaveType"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LeaveBalanceTransaction" ADD CONSTRAINT "LeaveBalanceTransaction_leaveApplicationId_fkey" FOREIGN KEY ("leaveApplicationId") REFERENCES "LeaveApplication"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LeaveApplication" ADD CONSTRAINT "LeaveApplication_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LeaveApplication" ADD CONSTRAINT "LeaveApplication_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "Employee"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LeaveApplication" ADD CONSTRAINT "LeaveApplication_assignedApproverEmployeeId_fkey" FOREIGN KEY ("assignedApproverEmployeeId") REFERENCES "Employee"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LeaveApplication" ADD CONSTRAINT "LeaveApplication_leaveTypeId_fkey" FOREIGN KEY ("leaveTypeId") REFERENCES "LeaveType"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LeaveApplication" ADD CONSTRAINT "LeaveApplication_policyId_fkey" FOREIGN KEY ("policyId") REFERENCES "LeavePolicy"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LeaveApproval" ADD CONSTRAINT "LeaveApproval_leaveApplicationId_fkey" FOREIGN KEY ("leaveApplicationId") REFERENCES "LeaveApplication"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LeaveCancellationRequest" ADD CONSTRAINT "LeaveCancellationRequest_leaveApplicationId_fkey" FOREIGN KEY ("leaveApplicationId") REFERENCES "LeaveApplication"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LeaveCancellationRequest" ADD CONSTRAINT "LeaveCancellationRequest_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "Employee"("id") ON DELETE CASCADE ON UPDATE CASCADE;
