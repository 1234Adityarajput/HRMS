-- CreateEnum
CREATE TYPE "SalaryComponentCategory" AS ENUM ('EARNING', 'DEDUCTION', 'EMPLOYER_CONTRIBUTION');

-- CreateEnum
CREATE TYPE "SalaryCalculationType" AS ENUM ('FIXED', 'PERCENTAGE_OF_BASIC', 'PERCENTAGE_OF_GROSS', 'PERCENTAGE_OF_CTC');

-- CreateEnum
CREATE TYPE "PayrollCalculationMethod" AS ENUM ('CALENDAR_DAYS', 'FIXED_PAYABLE_DAYS', 'WORKING_DAYS');

-- CreateEnum
CREATE TYPE "PayrollStatus" AS ENUM ('DRAFT', 'PROCESSING', 'CALCULATED', 'PENDING_APPROVAL', 'APPROVED', 'REJECTED', 'FINALIZED', 'PAID');

-- CreateEnum
CREATE TYPE "StatutoryType" AS ENUM ('PF', 'ESI', 'PROFESSIONAL_TAX', 'TDS');

-- CreateEnum
CREATE TYPE "TaxRegime" AS ENUM ('NEW_REGIME', 'OLD_REGIME');

-- CreateEnum
CREATE TYPE "BonusType" AS ENUM ('MONTHLY', 'QUARTERLY', 'ANNUAL', 'PERFORMANCE', 'FESTIVAL', 'ONE_TIME', 'RECURRING_ALLOWANCE');

-- CreateEnum
CREATE TYPE "BonusStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED', 'PAID');

-- CreateEnum
CREATE TYPE "AdvanceLoanStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED', 'DISBURSED', 'ACTIVE', 'CLOSED');

-- CreateEnum
CREATE TYPE "PayrollPaymentStatus" AS ENUM ('PENDING', 'PROCESSING', 'PAID', 'FAILED');

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "AuditAction" ADD VALUE 'SALARY_STRUCTURE_ASSIGN';
ALTER TYPE "AuditAction" ADD VALUE 'SALARY_REVISION';
ALTER TYPE "AuditAction" ADD VALUE 'PAYROLL_CALCULATE';
ALTER TYPE "AuditAction" ADD VALUE 'PAYROLL_SUBMIT';
ALTER TYPE "AuditAction" ADD VALUE 'PAYROLL_APPROVE';
ALTER TYPE "AuditAction" ADD VALUE 'PAYROLL_REJECT';
ALTER TYPE "AuditAction" ADD VALUE 'PAYROLL_FINALIZE';
ALTER TYPE "AuditAction" ADD VALUE 'PAYROLL_PAID';
ALTER TYPE "AuditAction" ADD VALUE 'BONUS_APPROVE';
ALTER TYPE "AuditAction" ADD VALUE 'BONUS_REJECT';
ALTER TYPE "AuditAction" ADD VALUE 'ADVANCE_APPROVE';
ALTER TYPE "AuditAction" ADD VALUE 'ADVANCE_REJECT';
ALTER TYPE "AuditAction" ADD VALUE 'LOAN_APPROVE';
ALTER TYPE "AuditAction" ADD VALUE 'LOAN_REJECT';
ALTER TYPE "AuditAction" ADD VALUE 'PAYSLIP_GENERATE';
ALTER TYPE "AuditAction" ADD VALUE 'STATUTORY_CONFIG_UPDATE';

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "NotificationType" ADD VALUE 'PAYROLL_APPROVAL_REQUIRED';
ALTER TYPE "NotificationType" ADD VALUE 'PAYROLL_APPROVED';
ALTER TYPE "NotificationType" ADD VALUE 'PAYROLL_REJECTED';
ALTER TYPE "NotificationType" ADD VALUE 'PAYROLL_FINALIZED';
ALTER TYPE "NotificationType" ADD VALUE 'PAYSLIP_AVAILABLE';
ALTER TYPE "NotificationType" ADD VALUE 'ADVANCE_DECISION';
ALTER TYPE "NotificationType" ADD VALUE 'LOAN_DECISION';
ALTER TYPE "NotificationType" ADD VALUE 'PAYROLL_PAID';

-- CreateTable
CREATE TABLE "EmployeePayrollProfile" (
    "id" UUID NOT NULL,
    "employeeId" UUID NOT NULL,
    "bankAccountName" VARCHAR(150),
    "bankAccountNumber" VARCHAR(64),
    "bankIfscCode" VARCHAR(20),
    "bankName" VARCHAR(120),
    "panNumber" VARCHAR(20),
    "uanNumber" VARCHAR(24),
    "pfMemberId" VARCHAR(40),
    "esiNumber" VARCHAR(32),
    "workState" VARCHAR(64),
    "pfApplicable" BOOLEAN NOT NULL DEFAULT true,
    "esiApplicable" BOOLEAN NOT NULL DEFAULT true,
    "ptApplicable" BOOLEAN NOT NULL DEFAULT true,
    "tdsApplicable" BOOLEAN NOT NULL DEFAULT true,
    "taxRegime" "TaxRegime" NOT NULL DEFAULT 'NEW_REGIME',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "EmployeePayrollProfile_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SalaryComponent" (
    "id" UUID NOT NULL,
    "companyId" UUID NOT NULL,
    "name" VARCHAR(120) NOT NULL,
    "code" VARCHAR(32) NOT NULL,
    "category" "SalaryComponentCategory" NOT NULL,
    "calculationType" "SalaryCalculationType" NOT NULL DEFAULT 'FIXED',
    "defaultValue" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "isTaxable" BOOLEAN NOT NULL DEFAULT true,
    "isStatutoryApplicable" BOOLEAN NOT NULL DEFAULT true,
    "isSystem" BOOLEAN NOT NULL DEFAULT false,
    "effectiveFrom" DATE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "description" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SalaryComponent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SalaryStructure" (
    "id" UUID NOT NULL,
    "companyId" UUID NOT NULL,
    "name" VARCHAR(120) NOT NULL,
    "code" VARCHAR(32) NOT NULL,
    "description" TEXT,
    "calculationMethod" "PayrollCalculationMethod" NOT NULL DEFAULT 'CALENDAR_DAYS',
    "fixedPayableDays" INTEGER NOT NULL DEFAULT 30,
    "effectiveFrom" DATE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SalaryStructure_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SalaryStructureComponent" (
    "id" UUID NOT NULL,
    "salaryStructureId" UUID NOT NULL,
    "salaryComponentId" UUID NOT NULL,
    "calculationType" "SalaryCalculationType" NOT NULL DEFAULT 'FIXED',
    "value" DECIMAL(12,2) NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SalaryStructureComponent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EmployeeSalaryAssignment" (
    "id" UUID NOT NULL,
    "companyId" UUID NOT NULL,
    "employeeId" UUID NOT NULL,
    "salaryStructureId" UUID NOT NULL,
    "annualCtc" DECIMAL(14,2) NOT NULL,
    "monthlyCtc" DECIMAL(14,2) NOT NULL,
    "monthlyGross" DECIMAL(14,2) NOT NULL,
    "monthlyBasic" DECIMAL(14,2) NOT NULL,
    "monthlyEmployerContrib" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "monthlyDeductionsEst" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "monthlyNetEst" DECIMAL(14,2) NOT NULL,
    "componentOverrides" JSONB,
    "effectiveFrom" DATE NOT NULL,
    "effectiveTo" DATE,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "assignedByUserId" UUID,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "EmployeeSalaryAssignment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SalaryRevision" (
    "id" UUID NOT NULL,
    "companyId" UUID NOT NULL,
    "employeeId" UUID NOT NULL,
    "previousAssignmentId" UUID,
    "newAssignmentId" UUID NOT NULL,
    "previousAnnualCtc" DECIMAL(14,2) NOT NULL,
    "newAnnualCtc" DECIMAL(14,2) NOT NULL,
    "revisionPercentage" DECIMAL(6,2) NOT NULL,
    "effectiveFrom" DATE NOT NULL,
    "reason" TEXT NOT NULL,
    "approvedByUserId" UUID,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SalaryRevision_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StatutoryConfiguration" (
    "id" UUID NOT NULL,
    "companyId" UUID NOT NULL,
    "statutoryType" "StatutoryType" NOT NULL,
    "name" VARCHAR(120) NOT NULL,
    "stateCode" VARCHAR(32),
    "financialYear" VARCHAR(16),
    "effectiveFrom" DATE NOT NULL,
    "effectiveTo" DATE,
    "version" INTEGER NOT NULL DEFAULT 1,
    "rulesJson" JSONB NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "StatutoryConfiguration_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TaxDeclaration" (
    "id" UUID NOT NULL,
    "companyId" UUID NOT NULL,
    "employeeId" UUID NOT NULL,
    "financialYear" VARCHAR(16) NOT NULL,
    "regime" "TaxRegime" NOT NULL DEFAULT 'NEW_REGIME',
    "declaredExemptions" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "section80C" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "section80D" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "hraExemption" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "otherExemptions" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "remarks" TEXT,
    "isVerified" BOOLEAN NOT NULL DEFAULT false,
    "verifiedByUserId" UUID,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TaxDeclaration_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Bonus" (
    "id" UUID NOT NULL,
    "companyId" UUID NOT NULL,
    "employeeId" UUID NOT NULL,
    "departmentId" UUID,
    "bonusType" "BonusType" NOT NULL,
    "title" VARCHAR(150) NOT NULL,
    "amount" DECIMAL(14,2) NOT NULL,
    "payMonth" VARCHAR(7) NOT NULL,
    "isRecurring" BOOLEAN NOT NULL DEFAULT false,
    "status" "BonusStatus" NOT NULL DEFAULT 'PENDING',
    "remarks" TEXT,
    "approvedByUserId" UUID,
    "approvedAt" TIMESTAMP(3),
    "payrollRunId" UUID,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Bonus_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Incentive" (
    "id" UUID NOT NULL,
    "companyId" UUID NOT NULL,
    "employeeId" UUID NOT NULL,
    "departmentId" UUID,
    "title" VARCHAR(150) NOT NULL,
    "amount" DECIMAL(14,2) NOT NULL,
    "payMonth" VARCHAR(7) NOT NULL,
    "status" "BonusStatus" NOT NULL DEFAULT 'PENDING',
    "remarks" TEXT,
    "proposedByUserId" UUID,
    "approvedByUserId" UUID,
    "approvedAt" TIMESTAMP(3),
    "payrollRunId" UUID,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Incentive_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SalaryAdvance" (
    "id" UUID NOT NULL,
    "companyId" UUID NOT NULL,
    "employeeId" UUID NOT NULL,
    "amount" DECIMAL(12,2) NOT NULL,
    "monthlyRecovery" DECIMAL(12,2) NOT NULL,
    "recoveredAmount" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "outstandingBalance" DECIMAL(12,2) NOT NULL,
    "startMonth" VARCHAR(7) NOT NULL,
    "reason" TEXT NOT NULL,
    "status" "AdvanceLoanStatus" NOT NULL DEFAULT 'PENDING',
    "disbursedAt" TIMESTAMP(3),
    "reviewedByUserId" UUID,
    "reviewedAt" TIMESTAMP(3),
    "reviewComment" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SalaryAdvance_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EmployeeLoan" (
    "id" UUID NOT NULL,
    "companyId" UUID NOT NULL,
    "employeeId" UUID NOT NULL,
    "loanType" VARCHAR(80) NOT NULL,
    "principalAmount" DECIMAL(14,2) NOT NULL,
    "interestRateAnnual" DECIMAL(5,2) NOT NULL DEFAULT 0,
    "tenureMonths" INTEGER NOT NULL,
    "monthlyEmi" DECIMAL(12,2) NOT NULL,
    "repaidAmount" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "outstandingBalance" DECIMAL(14,2) NOT NULL,
    "startMonth" VARCHAR(7) NOT NULL,
    "reason" TEXT NOT NULL,
    "status" "AdvanceLoanStatus" NOT NULL DEFAULT 'PENDING',
    "disbursedAt" TIMESTAMP(3),
    "reviewedByUserId" UUID,
    "reviewedAt" TIMESTAMP(3),
    "reviewComment" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "EmployeeLoan_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LoanRepayment" (
    "id" UUID NOT NULL,
    "companyId" UUID NOT NULL,
    "employeeId" UUID NOT NULL,
    "loanId" UUID,
    "advanceId" UUID,
    "employeePayrollId" UUID,
    "repaymentMonth" VARCHAR(7) NOT NULL,
    "amount" DECIMAL(12,2) NOT NULL,
    "balanceBefore" DECIMAL(14,2) NOT NULL,
    "balanceAfter" DECIMAL(14,2) NOT NULL,
    "referenceKey" VARCHAR(120),
    "remarks" VARCHAR(300),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "LoanRepayment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PayrollPeriod" (
    "id" UUID NOT NULL,
    "companyId" UUID NOT NULL,
    "month" INTEGER NOT NULL,
    "year" INTEGER NOT NULL,
    "monthKey" VARCHAR(7) NOT NULL,
    "financialYear" VARCHAR(16) NOT NULL,
    "startDate" DATE NOT NULL,
    "endDate" DATE NOT NULL,
    "totalCalendarDays" INTEGER NOT NULL,
    "standardWorkingDays" INTEGER NOT NULL,
    "status" "PayrollStatus" NOT NULL DEFAULT 'DRAFT',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PayrollPeriod_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PayrollRun" (
    "id" UUID NOT NULL,
    "companyId" UUID NOT NULL,
    "payrollPeriodId" UUID NOT NULL,
    "monthKey" VARCHAR(7) NOT NULL,
    "financialYear" VARCHAR(16) NOT NULL,
    "calculationMethod" "PayrollCalculationMethod" NOT NULL DEFAULT 'CALENDAR_DAYS',
    "status" "PayrollStatus" NOT NULL DEFAULT 'DRAFT',
    "totalEmployees" INTEGER NOT NULL DEFAULT 0,
    "errorCount" INTEGER NOT NULL DEFAULT 0,
    "totalGross" DECIMAL(16,2) NOT NULL DEFAULT 0,
    "totalDeductions" DECIMAL(16,2) NOT NULL DEFAULT 0,
    "totalEmployerContrib" DECIMAL(16,2) NOT NULL DEFAULT 0,
    "totalNet" DECIMAL(16,2) NOT NULL DEFAULT 0,
    "statutorySnapshotJson" JSONB,
    "isSupplementary" BOOLEAN NOT NULL DEFAULT false,
    "parentRunId" UUID,
    "calculatedByUserId" UUID,
    "calculatedAt" TIMESTAMP(3),
    "submittedByUserId" UUID,
    "submittedAt" TIMESTAMP(3),
    "approvedByUserId" UUID,
    "approvedAt" TIMESTAMP(3),
    "finalizedByUserId" UUID,
    "finalizedAt" TIMESTAMP(3),
    "paidAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PayrollRun_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EmployeePayroll" (
    "id" UUID NOT NULL,
    "companyId" UUID NOT NULL,
    "payrollRunId" UUID NOT NULL,
    "payrollPeriodId" UUID NOT NULL,
    "employeeId" UUID NOT NULL,
    "salaryAssignmentId" UUID,
    "monthKey" VARCHAR(7) NOT NULL,
    "status" "PayrollStatus" NOT NULL DEFAULT 'CALCULATED',
    "calculationMethod" "PayrollCalculationMethod" NOT NULL DEFAULT 'CALENDAR_DAYS',
    "calendarDays" INTEGER NOT NULL,
    "payableDays" DECIMAL(6,2) NOT NULL,
    "presentDays" DECIMAL(6,2) NOT NULL DEFAULT 0,
    "absentDays" DECIMAL(6,2) NOT NULL DEFAULT 0,
    "paidLeaveDays" DECIMAL(6,2) NOT NULL DEFAULT 0,
    "unpaidLeaveDays" DECIMAL(6,2) NOT NULL DEFAULT 0,
    "halfDays" DECIMAL(6,2) NOT NULL DEFAULT 0,
    "weeklyOffDays" INTEGER NOT NULL DEFAULT 0,
    "holidayDays" INTEGER NOT NULL DEFAULT 0,
    "approvedOvertimeMinutes" INTEGER NOT NULL DEFAULT 0,
    "overtimeAmount" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "basicSalary" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "hraAmount" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "allowancesTotal" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "bonusTotal" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "totalEarnings" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "grossSalary" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "unpaidLeaveDeduction" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "pfEmployee" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "pfEmployer" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "esiEmployee" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "esiEmployer" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "professionalTax" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "tdsAmount" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "loanRecovery" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "advanceRecovery" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "otherDeductions" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "totalDeductions" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "employerContributions" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "netSalary" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "ctcMonthly" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "warningsJson" JSONB,
    "errorsJson" JSONB,
    "hasErrors" BOOLEAN NOT NULL DEFAULT false,
    "breakdownSnapshotJson" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "EmployeePayroll_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PayrollEarning" (
    "id" UUID NOT NULL,
    "employeePayrollId" UUID NOT NULL,
    "salaryComponentId" UUID,
    "componentCode" VARCHAR(32) NOT NULL,
    "componentName" VARCHAR(120) NOT NULL,
    "amount" DECIMAL(14,2) NOT NULL,
    "isTaxable" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PayrollEarning_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PayrollDeduction" (
    "id" UUID NOT NULL,
    "employeePayrollId" UUID NOT NULL,
    "salaryComponentId" UUID,
    "componentCode" VARCHAR(32) NOT NULL,
    "componentName" VARCHAR(120) NOT NULL,
    "amount" DECIMAL(14,2) NOT NULL,
    "isStatutory" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PayrollDeduction_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PayrollApproval" (
    "id" UUID NOT NULL,
    "payrollRunId" UUID NOT NULL,
    "actorUserId" UUID NOT NULL,
    "actorRole" "SystemRole" NOT NULL,
    "action" VARCHAR(48) NOT NULL,
    "statusAfter" "PayrollStatus" NOT NULL,
    "comment" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PayrollApproval_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Payslip" (
    "id" UUID NOT NULL,
    "companyId" UUID NOT NULL,
    "payrollRunId" UUID NOT NULL,
    "employeePayrollId" UUID NOT NULL,
    "employeeId" UUID NOT NULL,
    "payslipNumber" VARCHAR(64) NOT NULL,
    "monthKey" VARCHAR(7) NOT NULL,
    "financialYear" VARCHAR(16) NOT NULL,
    "snapshotJson" JSONB NOT NULL,
    "generatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Payslip_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PayrollPayment" (
    "id" UUID NOT NULL,
    "companyId" UUID NOT NULL,
    "payrollRunId" UUID NOT NULL,
    "employeePayrollId" UUID NOT NULL,
    "employeeId" UUID NOT NULL,
    "amount" DECIMAL(14,2) NOT NULL,
    "status" "PayrollPaymentStatus" NOT NULL DEFAULT 'PENDING',
    "paymentMode" VARCHAR(40) NOT NULL DEFAULT 'BANK_TRANSFER',
    "paymentDate" DATE,
    "referenceNumber" VARCHAR(120),
    "remarks" TEXT,
    "updatedByUserId" UUID,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PayrollPayment_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "EmployeePayrollProfile_employeeId_key" ON "EmployeePayrollProfile"("employeeId");

-- CreateIndex
CREATE INDEX "SalaryComponent_companyId_category_isActive_idx" ON "SalaryComponent"("companyId", "category", "isActive");

-- CreateIndex
CREATE UNIQUE INDEX "SalaryComponent_companyId_code_key" ON "SalaryComponent"("companyId", "code");

-- CreateIndex
CREATE INDEX "SalaryStructure_companyId_isActive_idx" ON "SalaryStructure"("companyId", "isActive");

-- CreateIndex
CREATE UNIQUE INDEX "SalaryStructure_companyId_code_key" ON "SalaryStructure"("companyId", "code");

-- CreateIndex
CREATE INDEX "SalaryStructureComponent_salaryComponentId_idx" ON "SalaryStructureComponent"("salaryComponentId");

-- CreateIndex
CREATE UNIQUE INDEX "SalaryStructureComponent_salaryStructureId_salaryComponentI_key" ON "SalaryStructureComponent"("salaryStructureId", "salaryComponentId");

-- CreateIndex
CREATE INDEX "EmployeeSalaryAssignment_employeeId_isActive_effectiveFrom_idx" ON "EmployeeSalaryAssignment"("employeeId", "isActive", "effectiveFrom");

-- CreateIndex
CREATE INDEX "EmployeeSalaryAssignment_salaryStructureId_idx" ON "EmployeeSalaryAssignment"("salaryStructureId");

-- CreateIndex
CREATE INDEX "SalaryRevision_employeeId_effectiveFrom_idx" ON "SalaryRevision"("employeeId", "effectiveFrom");

-- CreateIndex
CREATE INDEX "StatutoryConfiguration_companyId_statutoryType_isActive_eff_idx" ON "StatutoryConfiguration"("companyId", "statutoryType", "isActive", "effectiveFrom");

-- CreateIndex
CREATE INDEX "StatutoryConfiguration_stateCode_financialYear_idx" ON "StatutoryConfiguration"("stateCode", "financialYear");

-- CreateIndex
CREATE INDEX "TaxDeclaration_companyId_financialYear_idx" ON "TaxDeclaration"("companyId", "financialYear");

-- CreateIndex
CREATE UNIQUE INDEX "TaxDeclaration_employeeId_financialYear_key" ON "TaxDeclaration"("employeeId", "financialYear");

-- CreateIndex
CREATE INDEX "Bonus_employeeId_payMonth_status_idx" ON "Bonus"("employeeId", "payMonth", "status");

-- CreateIndex
CREATE INDEX "Bonus_companyId_payMonth_status_idx" ON "Bonus"("companyId", "payMonth", "status");

-- CreateIndex
CREATE INDEX "Incentive_employeeId_payMonth_status_idx" ON "Incentive"("employeeId", "payMonth", "status");

-- CreateIndex
CREATE INDEX "Incentive_companyId_payMonth_status_idx" ON "Incentive"("companyId", "payMonth", "status");

-- CreateIndex
CREATE INDEX "SalaryAdvance_employeeId_status_idx" ON "SalaryAdvance"("employeeId", "status");

-- CreateIndex
CREATE INDEX "SalaryAdvance_companyId_status_startMonth_idx" ON "SalaryAdvance"("companyId", "status", "startMonth");

-- CreateIndex
CREATE INDEX "EmployeeLoan_employeeId_status_idx" ON "EmployeeLoan"("employeeId", "status");

-- CreateIndex
CREATE INDEX "EmployeeLoan_companyId_status_startMonth_idx" ON "EmployeeLoan"("companyId", "status", "startMonth");

-- CreateIndex
CREATE UNIQUE INDEX "LoanRepayment_referenceKey_key" ON "LoanRepayment"("referenceKey");

-- CreateIndex
CREATE INDEX "LoanRepayment_employeeId_repaymentMonth_idx" ON "LoanRepayment"("employeeId", "repaymentMonth");

-- CreateIndex
CREATE INDEX "LoanRepayment_loanId_idx" ON "LoanRepayment"("loanId");

-- CreateIndex
CREATE INDEX "LoanRepayment_advanceId_idx" ON "LoanRepayment"("advanceId");

-- CreateIndex
CREATE INDEX "PayrollPeriod_companyId_financialYear_idx" ON "PayrollPeriod"("companyId", "financialYear");

-- CreateIndex
CREATE UNIQUE INDEX "PayrollPeriod_companyId_monthKey_key" ON "PayrollPeriod"("companyId", "monthKey");

-- CreateIndex
CREATE INDEX "PayrollRun_companyId_monthKey_status_idx" ON "PayrollRun"("companyId", "monthKey", "status");

-- CreateIndex
CREATE INDEX "PayrollRun_payrollPeriodId_isSupplementary_idx" ON "PayrollRun"("payrollPeriodId", "isSupplementary");

-- CreateIndex
CREATE INDEX "EmployeePayroll_companyId_monthKey_idx" ON "EmployeePayroll"("companyId", "monthKey");

-- CreateIndex
CREATE INDEX "EmployeePayroll_employeeId_monthKey_idx" ON "EmployeePayroll"("employeeId", "monthKey");

-- CreateIndex
CREATE UNIQUE INDEX "EmployeePayroll_payrollRunId_employeeId_key" ON "EmployeePayroll"("payrollRunId", "employeeId");

-- CreateIndex
CREATE INDEX "PayrollEarning_employeePayrollId_idx" ON "PayrollEarning"("employeePayrollId");

-- CreateIndex
CREATE INDEX "PayrollDeduction_employeePayrollId_idx" ON "PayrollDeduction"("employeePayrollId");

-- CreateIndex
CREATE INDEX "PayrollApproval_payrollRunId_createdAt_idx" ON "PayrollApproval"("payrollRunId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "Payslip_employeePayrollId_key" ON "Payslip"("employeePayrollId");

-- CreateIndex
CREATE UNIQUE INDEX "Payslip_payslipNumber_key" ON "Payslip"("payslipNumber");

-- CreateIndex
CREATE INDEX "Payslip_employeeId_monthKey_idx" ON "Payslip"("employeeId", "monthKey");

-- CreateIndex
CREATE INDEX "Payslip_companyId_monthKey_idx" ON "Payslip"("companyId", "monthKey");

-- CreateIndex
CREATE UNIQUE INDEX "PayrollPayment_employeePayrollId_key" ON "PayrollPayment"("employeePayrollId");

-- CreateIndex
CREATE INDEX "PayrollPayment_companyId_status_idx" ON "PayrollPayment"("companyId", "status");

-- CreateIndex
CREATE INDEX "PayrollPayment_payrollRunId_status_idx" ON "PayrollPayment"("payrollRunId", "status");

-- AddForeignKey
ALTER TABLE "EmployeePayrollProfile" ADD CONSTRAINT "EmployeePayrollProfile_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "Employee"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SalaryComponent" ADD CONSTRAINT "SalaryComponent_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SalaryStructure" ADD CONSTRAINT "SalaryStructure_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SalaryStructureComponent" ADD CONSTRAINT "SalaryStructureComponent_salaryStructureId_fkey" FOREIGN KEY ("salaryStructureId") REFERENCES "SalaryStructure"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SalaryStructureComponent" ADD CONSTRAINT "SalaryStructureComponent_salaryComponentId_fkey" FOREIGN KEY ("salaryComponentId") REFERENCES "SalaryComponent"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EmployeeSalaryAssignment" ADD CONSTRAINT "EmployeeSalaryAssignment_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EmployeeSalaryAssignment" ADD CONSTRAINT "EmployeeSalaryAssignment_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "Employee"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EmployeeSalaryAssignment" ADD CONSTRAINT "EmployeeSalaryAssignment_salaryStructureId_fkey" FOREIGN KEY ("salaryStructureId") REFERENCES "SalaryStructure"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SalaryRevision" ADD CONSTRAINT "SalaryRevision_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SalaryRevision" ADD CONSTRAINT "SalaryRevision_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "Employee"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SalaryRevision" ADD CONSTRAINT "SalaryRevision_previousAssignmentId_fkey" FOREIGN KEY ("previousAssignmentId") REFERENCES "EmployeeSalaryAssignment"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SalaryRevision" ADD CONSTRAINT "SalaryRevision_newAssignmentId_fkey" FOREIGN KEY ("newAssignmentId") REFERENCES "EmployeeSalaryAssignment"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StatutoryConfiguration" ADD CONSTRAINT "StatutoryConfiguration_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TaxDeclaration" ADD CONSTRAINT "TaxDeclaration_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TaxDeclaration" ADD CONSTRAINT "TaxDeclaration_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "Employee"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Bonus" ADD CONSTRAINT "Bonus_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Bonus" ADD CONSTRAINT "Bonus_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "Employee"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Bonus" ADD CONSTRAINT "Bonus_departmentId_fkey" FOREIGN KEY ("departmentId") REFERENCES "Department"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Bonus" ADD CONSTRAINT "Bonus_payrollRunId_fkey" FOREIGN KEY ("payrollRunId") REFERENCES "PayrollRun"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Incentive" ADD CONSTRAINT "Incentive_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Incentive" ADD CONSTRAINT "Incentive_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "Employee"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Incentive" ADD CONSTRAINT "Incentive_departmentId_fkey" FOREIGN KEY ("departmentId") REFERENCES "Department"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Incentive" ADD CONSTRAINT "Incentive_payrollRunId_fkey" FOREIGN KEY ("payrollRunId") REFERENCES "PayrollRun"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SalaryAdvance" ADD CONSTRAINT "SalaryAdvance_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SalaryAdvance" ADD CONSTRAINT "SalaryAdvance_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "Employee"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EmployeeLoan" ADD CONSTRAINT "EmployeeLoan_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EmployeeLoan" ADD CONSTRAINT "EmployeeLoan_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "Employee"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LoanRepayment" ADD CONSTRAINT "LoanRepayment_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LoanRepayment" ADD CONSTRAINT "LoanRepayment_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "Employee"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LoanRepayment" ADD CONSTRAINT "LoanRepayment_loanId_fkey" FOREIGN KEY ("loanId") REFERENCES "EmployeeLoan"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LoanRepayment" ADD CONSTRAINT "LoanRepayment_advanceId_fkey" FOREIGN KEY ("advanceId") REFERENCES "SalaryAdvance"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LoanRepayment" ADD CONSTRAINT "LoanRepayment_employeePayrollId_fkey" FOREIGN KEY ("employeePayrollId") REFERENCES "EmployeePayroll"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PayrollPeriod" ADD CONSTRAINT "PayrollPeriod_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PayrollRun" ADD CONSTRAINT "PayrollRun_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PayrollRun" ADD CONSTRAINT "PayrollRun_payrollPeriodId_fkey" FOREIGN KEY ("payrollPeriodId") REFERENCES "PayrollPeriod"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EmployeePayroll" ADD CONSTRAINT "EmployeePayroll_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EmployeePayroll" ADD CONSTRAINT "EmployeePayroll_payrollRunId_fkey" FOREIGN KEY ("payrollRunId") REFERENCES "PayrollRun"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EmployeePayroll" ADD CONSTRAINT "EmployeePayroll_payrollPeriodId_fkey" FOREIGN KEY ("payrollPeriodId") REFERENCES "PayrollPeriod"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EmployeePayroll" ADD CONSTRAINT "EmployeePayroll_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "Employee"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EmployeePayroll" ADD CONSTRAINT "EmployeePayroll_salaryAssignmentId_fkey" FOREIGN KEY ("salaryAssignmentId") REFERENCES "EmployeeSalaryAssignment"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PayrollEarning" ADD CONSTRAINT "PayrollEarning_employeePayrollId_fkey" FOREIGN KEY ("employeePayrollId") REFERENCES "EmployeePayroll"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PayrollEarning" ADD CONSTRAINT "PayrollEarning_salaryComponentId_fkey" FOREIGN KEY ("salaryComponentId") REFERENCES "SalaryComponent"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PayrollDeduction" ADD CONSTRAINT "PayrollDeduction_employeePayrollId_fkey" FOREIGN KEY ("employeePayrollId") REFERENCES "EmployeePayroll"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PayrollDeduction" ADD CONSTRAINT "PayrollDeduction_salaryComponentId_fkey" FOREIGN KEY ("salaryComponentId") REFERENCES "SalaryComponent"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PayrollApproval" ADD CONSTRAINT "PayrollApproval_payrollRunId_fkey" FOREIGN KEY ("payrollRunId") REFERENCES "PayrollRun"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Payslip" ADD CONSTRAINT "Payslip_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Payslip" ADD CONSTRAINT "Payslip_payrollRunId_fkey" FOREIGN KEY ("payrollRunId") REFERENCES "PayrollRun"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Payslip" ADD CONSTRAINT "Payslip_employeePayrollId_fkey" FOREIGN KEY ("employeePayrollId") REFERENCES "EmployeePayroll"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Payslip" ADD CONSTRAINT "Payslip_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "Employee"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PayrollPayment" ADD CONSTRAINT "PayrollPayment_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PayrollPayment" ADD CONSTRAINT "PayrollPayment_payrollRunId_fkey" FOREIGN KEY ("payrollRunId") REFERENCES "PayrollRun"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PayrollPayment" ADD CONSTRAINT "PayrollPayment_employeePayrollId_fkey" FOREIGN KEY ("employeePayrollId") REFERENCES "EmployeePayroll"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PayrollPayment" ADD CONSTRAINT "PayrollPayment_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "Employee"("id") ON DELETE CASCADE ON UPDATE CASCADE;
