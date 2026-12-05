-- CreateEnum
CREATE TYPE "TimesheetStatus" AS ENUM ('DRAFT', 'SUBMITTED', 'APPROVED', 'REJECTED', 'CORRECTION_REQUESTED');

-- CreateEnum
CREATE TYPE "TimesheetPeriodType" AS ENUM ('DAILY', 'WEEKLY');

-- CreateEnum
CREATE TYPE "TimeSessionStatus" AS ENUM ('RUNNING', 'PAUSED', 'COMPLETED', 'CANCELLED');

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "AuditAction" ADD VALUE 'TIMESHEET_CREATE';
ALTER TYPE "AuditAction" ADD VALUE 'TIMESHEET_UPDATE';
ALTER TYPE "AuditAction" ADD VALUE 'TIMESHEET_SUBMIT';
ALTER TYPE "AuditAction" ADD VALUE 'TIMESHEET_APPROVE';
ALTER TYPE "AuditAction" ADD VALUE 'TIMESHEET_REJECT';
ALTER TYPE "AuditAction" ADD VALUE 'TIMESHEET_OVERRIDE';
ALTER TYPE "AuditAction" ADD VALUE 'TIMESHEET_POLICY_UPDATE';
ALTER TYPE "AuditAction" ADD VALUE 'TIME_SESSION_START';
ALTER TYPE "AuditAction" ADD VALUE 'TIME_SESSION_STOP';

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "NotificationType" ADD VALUE 'TIMESHEET_SUBMITTED';
ALTER TYPE "NotificationType" ADD VALUE 'TIMESHEET_APPROVED';
ALTER TYPE "NotificationType" ADD VALUE 'TIMESHEET_REJECTED';
ALTER TYPE "NotificationType" ADD VALUE 'TIMESHEET_CORRECTION_REQUESTED';
ALTER TYPE "NotificationType" ADD VALUE 'TIMESHEET_REMINDER';
ALTER TYPE "NotificationType" ADD VALUE 'TIMESHEET_OVERTIME_FLAGGED';

-- CreateTable
CREATE TABLE "TimesheetPolicy" (
    "id" UUID NOT NULL,
    "companyId" UUID NOT NULL,
    "dailyMaxHours" DECIMAL(5,2) NOT NULL DEFAULT 12,
    "weeklyTargetHours" DECIMAL(5,2) NOT NULL DEFAULT 40,
    "weeklyMaxHours" DECIMAL(5,2) NOT NULL DEFAULT 60,
    "overtimeThresholdDaily" DECIMAL(5,2) NOT NULL DEFAULT 8,
    "allowFutureEntries" BOOLEAN NOT NULL DEFAULT false,
    "requireTaskSelection" BOOLEAN NOT NULL DEFAULT true,
    "allowHolidayLogging" BOOLEAN NOT NULL DEFAULT false,
    "updatedByUserId" UUID,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TimesheetPolicy_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Timesheet" (
    "id" UUID NOT NULL,
    "companyId" UUID NOT NULL,
    "employeeId" UUID NOT NULL,
    "periodType" "TimesheetPeriodType" NOT NULL DEFAULT 'WEEKLY',
    "periodStart" DATE NOT NULL,
    "periodEnd" DATE NOT NULL,
    "status" "TimesheetStatus" NOT NULL DEFAULT 'DRAFT',
    "totalHours" DECIMAL(7,2) NOT NULL DEFAULT 0,
    "overtimeHours" DECIMAL(7,2) NOT NULL DEFAULT 0,
    "submittedAt" TIMESTAMP(3),
    "approvedAt" TIMESTAMP(3),
    "approvedById" UUID,
    "rejectionReason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Timesheet_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TimesheetEntry" (
    "id" UUID NOT NULL,
    "companyId" UUID NOT NULL,
    "timesheetId" UUID,
    "employeeId" UUID NOT NULL,
    "projectId" UUID NOT NULL,
    "taskId" UUID,
    "workDate" DATE NOT NULL,
    "startTime" TIMESTAMP(3) NOT NULL,
    "endTime" TIMESTAMP(3) NOT NULL,
    "breakMinutes" INTEGER NOT NULL DEFAULT 0,
    "totalHours" DECIMAL(6,2) NOT NULL,
    "isOvertime" BOOLEAN NOT NULL DEFAULT false,
    "isBillable" BOOLEAN NOT NULL DEFAULT true,
    "source" VARCHAR(20) NOT NULL DEFAULT 'MANUAL',
    "description" TEXT,
    "status" "TimesheetStatus" NOT NULL DEFAULT 'DRAFT',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TimesheetEntry_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TimeSession" (
    "id" UUID NOT NULL,
    "companyId" UUID NOT NULL,
    "employeeId" UUID NOT NULL,
    "projectId" UUID NOT NULL,
    "taskId" UUID,
    "description" TEXT,
    "status" "TimeSessionStatus" NOT NULL DEFAULT 'RUNNING',
    "startedAt" TIMESTAMP(3) NOT NULL,
    "lastResumedAt" TIMESTAMP(3),
    "pausedAt" TIMESTAMP(3),
    "stoppedAt" TIMESTAMP(3),
    "elapsedSeconds" INTEGER NOT NULL DEFAULT 0,
    "entryId" UUID,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TimeSession_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TimesheetApproval" (
    "id" UUID NOT NULL,
    "timesheetId" UUID NOT NULL,
    "reviewerId" UUID,
    "action" "TimesheetStatus" NOT NULL,
    "comment" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TimesheetApproval_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TimesheetComment" (
    "id" UUID NOT NULL,
    "timesheetId" UUID NOT NULL,
    "authorId" UUID NOT NULL,
    "content" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TimesheetComment_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "TimesheetPolicy_companyId_key" ON "TimesheetPolicy"("companyId");

-- CreateIndex
CREATE INDEX "Timesheet_companyId_status_idx" ON "Timesheet"("companyId", "status");

-- CreateIndex
CREATE INDEX "Timesheet_employeeId_status_idx" ON "Timesheet"("employeeId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "Timesheet_employeeId_periodStart_periodEnd_key" ON "Timesheet"("employeeId", "periodStart", "periodEnd");

-- CreateIndex
CREATE INDEX "TimesheetEntry_companyId_workDate_idx" ON "TimesheetEntry"("companyId", "workDate");

-- CreateIndex
CREATE INDEX "TimesheetEntry_employeeId_workDate_idx" ON "TimesheetEntry"("employeeId", "workDate");

-- CreateIndex
CREATE INDEX "TimesheetEntry_projectId_status_idx" ON "TimesheetEntry"("projectId", "status");

-- CreateIndex
CREATE INDEX "TimesheetEntry_taskId_status_idx" ON "TimesheetEntry"("taskId", "status");

-- CreateIndex
CREATE INDEX "TimeSession_employeeId_status_idx" ON "TimeSession"("employeeId", "status");

-- CreateIndex
CREATE INDEX "TimesheetApproval_timesheetId_createdAt_idx" ON "TimesheetApproval"("timesheetId", "createdAt");

-- CreateIndex
CREATE INDEX "TimesheetComment_timesheetId_createdAt_idx" ON "TimesheetComment"("timesheetId", "createdAt");

-- AddForeignKey
ALTER TABLE "TimesheetPolicy" ADD CONSTRAINT "TimesheetPolicy_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Timesheet" ADD CONSTRAINT "Timesheet_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Timesheet" ADD CONSTRAINT "Timesheet_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "Employee"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TimesheetEntry" ADD CONSTRAINT "TimesheetEntry_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TimesheetEntry" ADD CONSTRAINT "TimesheetEntry_timesheetId_fkey" FOREIGN KEY ("timesheetId") REFERENCES "Timesheet"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TimesheetEntry" ADD CONSTRAINT "TimesheetEntry_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "Employee"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TimesheetEntry" ADD CONSTRAINT "TimesheetEntry_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TimesheetEntry" ADD CONSTRAINT "TimesheetEntry_taskId_fkey" FOREIGN KEY ("taskId") REFERENCES "Task"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TimeSession" ADD CONSTRAINT "TimeSession_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TimeSession" ADD CONSTRAINT "TimeSession_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "Employee"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TimeSession" ADD CONSTRAINT "TimeSession_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TimeSession" ADD CONSTRAINT "TimeSession_taskId_fkey" FOREIGN KEY ("taskId") REFERENCES "Task"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TimesheetApproval" ADD CONSTRAINT "TimesheetApproval_timesheetId_fkey" FOREIGN KEY ("timesheetId") REFERENCES "Timesheet"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TimesheetApproval" ADD CONSTRAINT "TimesheetApproval_reviewerId_fkey" FOREIGN KEY ("reviewerId") REFERENCES "Employee"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TimesheetComment" ADD CONSTRAINT "TimesheetComment_timesheetId_fkey" FOREIGN KEY ("timesheetId") REFERENCES "Timesheet"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TimesheetComment" ADD CONSTRAINT "TimesheetComment_authorId_fkey" FOREIGN KEY ("authorId") REFERENCES "Employee"("id") ON DELETE CASCADE ON UPDATE CASCADE;
