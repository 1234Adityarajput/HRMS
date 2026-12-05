-- CreateEnum
CREATE TYPE "TransferStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED', 'APPLIED', 'CANCELLED');

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "AuditAction" ADD VALUE 'COMPANY_UPDATE';
ALTER TYPE "AuditAction" ADD VALUE 'BRANCH_CREATE';
ALTER TYPE "AuditAction" ADD VALUE 'BRANCH_UPDATE';
ALTER TYPE "AuditAction" ADD VALUE 'BRANCH_DEACTIVATE';
ALTER TYPE "AuditAction" ADD VALUE 'COST_CENTER_MANAGE';
ALTER TYPE "AuditAction" ADD VALUE 'TEAM_CREATE';
ALTER TYPE "AuditAction" ADD VALUE 'TEAM_UPDATE';
ALTER TYPE "AuditAction" ADD VALUE 'TEAM_MEMBER_ADD';
ALTER TYPE "AuditAction" ADD VALUE 'TEAM_MEMBER_REMOVE';
ALTER TYPE "AuditAction" ADD VALUE 'ORG_TRANSFER_REQUEST';
ALTER TYPE "AuditAction" ADD VALUE 'ORG_TRANSFER_APPROVE';
ALTER TYPE "AuditAction" ADD VALUE 'ORG_TRANSFER_REJECT';

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "NotificationType" ADD VALUE 'ORG_TRANSFER_REQUESTED';
ALTER TYPE "NotificationType" ADD VALUE 'ORG_TRANSFER_APPROVED';
ALTER TYPE "NotificationType" ADD VALUE 'ORG_TRANSFER_REJECTED';
ALTER TYPE "NotificationType" ADD VALUE 'TEAM_ASSIGNED';

-- AlterTable
ALTER TABLE "Branch" ADD COLUMN     "managerEmployeeId" UUID;

-- AlterTable
ALTER TABLE "Company" ADD COLUMN     "allowMultiTeamMembership" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "requireTransferApproval" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "Department" ADD COLUMN     "annualBudget" DECIMAL(14,2),
ADD COLUMN     "costCenterId" UUID;

-- AlterTable
ALTER TABLE "Designation" ADD COLUMN     "employmentCategory" "EmploymentType",
ADD COLUMN     "reportingDesignationId" UUID;

-- CreateTable
CREATE TABLE "CostCenter" (
    "id" UUID NOT NULL,
    "companyId" UUID NOT NULL,
    "name" VARCHAR(120) NOT NULL,
    "code" VARCHAR(32) NOT NULL,
    "description" TEXT,
    "annualBudget" DECIMAL(14,2),
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CostCenter_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Team" (
    "id" UUID NOT NULL,
    "companyId" UUID NOT NULL,
    "branchId" UUID,
    "departmentId" UUID NOT NULL,
    "leaderEmployeeId" UUID,
    "name" VARCHAR(120) NOT NULL,
    "code" VARCHAR(32) NOT NULL,
    "description" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Team_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TeamMember" (
    "id" UUID NOT NULL,
    "companyId" UUID NOT NULL,
    "teamId" UUID NOT NULL,
    "employeeId" UUID NOT NULL,
    "roleInTeam" VARCHAR(48) NOT NULL DEFAULT 'MEMBER',
    "joinedAt" DATE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "leftAt" DATE,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TeamMember_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EmployeeTransfer" (
    "id" UUID NOT NULL,
    "companyId" UUID NOT NULL,
    "employeeId" UUID NOT NULL,
    "fromBranchId" UUID,
    "toBranchId" UUID,
    "fromDepartmentId" UUID,
    "toDepartmentId" UUID,
    "fromTeamId" UUID,
    "toTeamId" UUID,
    "fromDesignationId" UUID,
    "toDesignationId" UUID,
    "fromManagerId" UUID,
    "toManagerId" UUID,
    "effectiveDate" DATE NOT NULL,
    "reason" TEXT NOT NULL,
    "status" "TransferStatus" NOT NULL DEFAULT 'APPLIED',
    "requestedByUserId" UUID,
    "reviewedByUserId" UUID,
    "reviewedAt" TIMESTAMP(3),
    "reviewComment" TEXT,
    "appliedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "EmployeeTransfer_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "CostCenter_companyId_isActive_idx" ON "CostCenter"("companyId", "isActive");

-- CreateIndex
CREATE UNIQUE INDEX "CostCenter_companyId_code_key" ON "CostCenter"("companyId", "code");

-- CreateIndex
CREATE INDEX "Team_companyId_isActive_idx" ON "Team"("companyId", "isActive");

-- CreateIndex
CREATE INDEX "Team_departmentId_idx" ON "Team"("departmentId");

-- CreateIndex
CREATE INDEX "Team_branchId_idx" ON "Team"("branchId");

-- CreateIndex
CREATE INDEX "Team_leaderEmployeeId_idx" ON "Team"("leaderEmployeeId");

-- CreateIndex
CREATE UNIQUE INDEX "Team_companyId_code_key" ON "Team"("companyId", "code");

-- CreateIndex
CREATE INDEX "TeamMember_teamId_employeeId_isActive_idx" ON "TeamMember"("teamId", "employeeId", "isActive");

-- CreateIndex
CREATE INDEX "TeamMember_employeeId_isActive_idx" ON "TeamMember"("employeeId", "isActive");

-- CreateIndex
CREATE INDEX "TeamMember_teamId_isActive_idx" ON "TeamMember"("teamId", "isActive");

-- CreateIndex
CREATE INDEX "EmployeeTransfer_companyId_effectiveDate_idx" ON "EmployeeTransfer"("companyId", "effectiveDate");

-- CreateIndex
CREATE INDEX "EmployeeTransfer_employeeId_effectiveDate_idx" ON "EmployeeTransfer"("employeeId", "effectiveDate");

-- CreateIndex
CREATE INDEX "EmployeeTransfer_status_idx" ON "EmployeeTransfer"("status");

-- CreateIndex
CREATE INDEX "Branch_managerEmployeeId_idx" ON "Branch"("managerEmployeeId");

-- CreateIndex
CREATE INDEX "Department_costCenterId_idx" ON "Department"("costCenterId");

-- CreateIndex
CREATE INDEX "Designation_reportingDesignationId_idx" ON "Designation"("reportingDesignationId");

-- AddForeignKey
ALTER TABLE "Branch" ADD CONSTRAINT "Branch_managerEmployeeId_fkey" FOREIGN KEY ("managerEmployeeId") REFERENCES "Employee"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CostCenter" ADD CONSTRAINT "CostCenter_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Department" ADD CONSTRAINT "Department_costCenterId_fkey" FOREIGN KEY ("costCenterId") REFERENCES "CostCenter"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Designation" ADD CONSTRAINT "Designation_reportingDesignationId_fkey" FOREIGN KEY ("reportingDesignationId") REFERENCES "Designation"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Team" ADD CONSTRAINT "Team_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Team" ADD CONSTRAINT "Team_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "Branch"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Team" ADD CONSTRAINT "Team_departmentId_fkey" FOREIGN KEY ("departmentId") REFERENCES "Department"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Team" ADD CONSTRAINT "Team_leaderEmployeeId_fkey" FOREIGN KEY ("leaderEmployeeId") REFERENCES "Employee"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TeamMember" ADD CONSTRAINT "TeamMember_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TeamMember" ADD CONSTRAINT "TeamMember_teamId_fkey" FOREIGN KEY ("teamId") REFERENCES "Team"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TeamMember" ADD CONSTRAINT "TeamMember_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "Employee"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EmployeeTransfer" ADD CONSTRAINT "EmployeeTransfer_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EmployeeTransfer" ADD CONSTRAINT "EmployeeTransfer_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "Employee"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EmployeeTransfer" ADD CONSTRAINT "EmployeeTransfer_fromBranchId_fkey" FOREIGN KEY ("fromBranchId") REFERENCES "Branch"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EmployeeTransfer" ADD CONSTRAINT "EmployeeTransfer_toBranchId_fkey" FOREIGN KEY ("toBranchId") REFERENCES "Branch"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EmployeeTransfer" ADD CONSTRAINT "EmployeeTransfer_fromDepartmentId_fkey" FOREIGN KEY ("fromDepartmentId") REFERENCES "Department"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EmployeeTransfer" ADD CONSTRAINT "EmployeeTransfer_toDepartmentId_fkey" FOREIGN KEY ("toDepartmentId") REFERENCES "Department"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EmployeeTransfer" ADD CONSTRAINT "EmployeeTransfer_fromTeamId_fkey" FOREIGN KEY ("fromTeamId") REFERENCES "Team"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EmployeeTransfer" ADD CONSTRAINT "EmployeeTransfer_toTeamId_fkey" FOREIGN KEY ("toTeamId") REFERENCES "Team"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EmployeeTransfer" ADD CONSTRAINT "EmployeeTransfer_fromDesignationId_fkey" FOREIGN KEY ("fromDesignationId") REFERENCES "Designation"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EmployeeTransfer" ADD CONSTRAINT "EmployeeTransfer_toDesignationId_fkey" FOREIGN KEY ("toDesignationId") REFERENCES "Designation"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EmployeeTransfer" ADD CONSTRAINT "EmployeeTransfer_fromManagerId_fkey" FOREIGN KEY ("fromManagerId") REFERENCES "Employee"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EmployeeTransfer" ADD CONSTRAINT "EmployeeTransfer_toManagerId_fkey" FOREIGN KEY ("toManagerId") REFERENCES "Employee"("id") ON DELETE SET NULL ON UPDATE CASCADE;

