-- CreateEnum
CREATE TYPE "ReviewFrequency" AS ENUM ('MONTHLY', 'QUARTERLY', 'HALF_YEARLY', 'ANNUALLY', 'CUSTOM');

-- CreateEnum
CREATE TYPE "PerformanceCycleStatus" AS ENUM ('DRAFT', 'ACTIVE', 'PAUSED', 'COMPLETED', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "PerformanceReviewStatus" AS ENUM ('NOT_STARTED', 'SELF_ASSESSMENT_DRAFT', 'SELF_ASSESSMENT_SUBMITTED', 'MANAGER_REVIEW_PENDING', 'HR_REVIEW_PENDING', 'RETURNED_FOR_CORRECTION', 'COMPLETED');

-- CreateEnum
CREATE TYPE "GoalStatus" AS ENUM ('NOT_STARTED', 'IN_PROGRESS', 'COMPLETED', 'DELAYED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "PIPStatus" AS ENUM ('ACTIVE', 'EXTENDED', 'SUCCESSFUL', 'CLOSED');

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "AuditAction" ADD VALUE 'PERFORMANCE_CYCLE_CREATE';
ALTER TYPE "AuditAction" ADD VALUE 'PERFORMANCE_CYCLE_UPDATE';
ALTER TYPE "AuditAction" ADD VALUE 'PERFORMANCE_GOAL_MANAGE';
ALTER TYPE "AuditAction" ADD VALUE 'PERFORMANCE_KPI_MANAGE';
ALTER TYPE "AuditAction" ADD VALUE 'PERFORMANCE_SELF_SUBMIT';
ALTER TYPE "AuditAction" ADD VALUE 'PERFORMANCE_REVIEW_SUBMIT';
ALTER TYPE "AuditAction" ADD VALUE 'PERFORMANCE_PIP_MANAGE';
ALTER TYPE "AuditAction" ADD VALUE 'PERFORMANCE_FEEDBACK_SUBMIT';

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "NotificationType" ADD VALUE 'PERFORMANCE_REVIEW_ASSIGNED';
ALTER TYPE "NotificationType" ADD VALUE 'PERFORMANCE_SELF_DUE';
ALTER TYPE "NotificationType" ADD VALUE 'PERFORMANCE_MANAGER_REVIEW_DUE';
ALTER TYPE "NotificationType" ADD VALUE 'PERFORMANCE_REVIEW_COMPLETED';
ALTER TYPE "NotificationType" ADD VALUE 'PERFORMANCE_REVIEW_RETURNED';
ALTER TYPE "NotificationType" ADD VALUE 'PERFORMANCE_FEEDBACK_REQUESTED';
ALTER TYPE "NotificationType" ADD VALUE 'PERFORMANCE_PIP_UPDATED';

-- CreateTable
CREATE TABLE "PerformanceRatingScale" (
    "id" UUID NOT NULL,
    "companyId" UUID NOT NULL,
    "score" INTEGER NOT NULL,
    "label" VARCHAR(80) NOT NULL,
    "minAvg" DECIMAL(4,2) NOT NULL,
    "maxAvg" DECIMAL(4,2) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PerformanceRatingScale_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PerformanceCycle" (
    "id" UUID NOT NULL,
    "companyId" UUID NOT NULL,
    "name" VARCHAR(180) NOT NULL,
    "description" TEXT,
    "frequency" "ReviewFrequency" NOT NULL DEFAULT 'QUARTERLY',
    "status" "PerformanceCycleStatus" NOT NULL DEFAULT 'DRAFT',
    "startDate" DATE NOT NULL,
    "endDate" DATE NOT NULL,
    "selfReviewDeadline" DATE,
    "managerDeadline" DATE,
    "goalWeight" INTEGER NOT NULL DEFAULT 40,
    "kpiWeight" INTEGER NOT NULL DEFAULT 40,
    "competencyWeight" INTEGER NOT NULL DEFAULT 20,
    "requireHrApproval" BOOLEAN NOT NULL DEFAULT false,
    "createdByUserId" UUID,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PerformanceCycle_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PerformanceReview" (
    "id" UUID NOT NULL,
    "cycleId" UUID NOT NULL,
    "employeeId" UUID NOT NULL,
    "managerId" UUID,
    "status" "PerformanceReviewStatus" NOT NULL DEFAULT 'NOT_STARTED',
    "selfRating" DECIMAL(4,2),
    "selfAchievements" TEXT,
    "selfChallenges" TEXT,
    "selfImprovementAreas" TEXT,
    "selfSubmittedAt" TIMESTAMP(3),
    "managerRating" DECIMAL(4,2),
    "managerStrengths" TEXT,
    "managerImprovements" TEXT,
    "managerFeedback" TEXT,
    "managerSubmittedAt" TIMESTAMP(3),
    "goalScore" DECIMAL(4,2),
    "kpiScore" DECIMAL(4,2),
    "overallScore" DECIMAL(4,2),
    "ratingLabel" VARCHAR(80),
    "returnReason" TEXT,
    "finalizedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PerformanceReview_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PerformanceGoal" (
    "id" UUID NOT NULL,
    "companyId" UUID NOT NULL,
    "cycleId" UUID,
    "employeeId" UUID NOT NULL,
    "title" VARCHAR(200) NOT NULL,
    "description" TEXT,
    "successCriteria" TEXT,
    "priority" VARCHAR(20) NOT NULL DEFAULT 'MEDIUM',
    "targetValue" DECIMAL(12,2),
    "currentValue" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "progressPercent" INTEGER NOT NULL DEFAULT 0,
    "status" "GoalStatus" NOT NULL DEFAULT 'NOT_STARTED',
    "startDate" DATE,
    "deadline" DATE,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PerformanceGoal_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "KPI" (
    "id" UUID NOT NULL,
    "companyId" UUID NOT NULL,
    "name" VARCHAR(180) NOT NULL,
    "category" VARCHAR(80) NOT NULL,
    "description" TEXT,
    "unit" VARCHAR(30) NOT NULL DEFAULT '%',
    "targetValue" DECIMAL(12,2) NOT NULL,
    "weightage" INTEGER NOT NULL DEFAULT 20,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "KPI_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EmployeeKPI" (
    "id" UUID NOT NULL,
    "kpiId" UUID NOT NULL,
    "employeeId" UUID NOT NULL,
    "targetValue" DECIMAL(12,2) NOT NULL,
    "actualValue" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "score" DECIMAL(5,2),
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "EmployeeKPI_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FeedbackRequest" (
    "id" UUID NOT NULL,
    "subjectId" UUID NOT NULL,
    "title" VARCHAR(200) NOT NULL,
    "isAnonymous" BOOLEAN NOT NULL DEFAULT true,
    "deadline" DATE,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "FeedbackRequest_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FeedbackResponse" (
    "id" UUID NOT NULL,
    "requestId" UUID NOT NULL,
    "reviewerId" UUID NOT NULL,
    "rating" INTEGER NOT NULL DEFAULT 3,
    "strengths" TEXT NOT NULL,
    "improvements" TEXT NOT NULL,
    "submittedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "FeedbackResponse_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PerformanceImprovementPlan" (
    "id" UUID NOT NULL,
    "companyId" UUID NOT NULL,
    "employeeId" UUID NOT NULL,
    "supervisorId" UUID,
    "title" VARCHAR(200) NOT NULL,
    "concerns" TEXT NOT NULL,
    "objectives" TEXT NOT NULL,
    "status" "PIPStatus" NOT NULL DEFAULT 'ACTIVE',
    "startDate" DATE NOT NULL,
    "endDate" DATE NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PerformanceImprovementPlan_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PIPMilestone" (
    "id" UUID NOT NULL,
    "pipId" UUID NOT NULL,
    "title" VARCHAR(200) NOT NULL,
    "dueDate" DATE NOT NULL,
    "isCompleted" BOOLEAN NOT NULL DEFAULT false,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PIPMilestone_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DevelopmentRecommendation" (
    "id" UUID NOT NULL,
    "employeeId" UUID NOT NULL,
    "skillGap" VARCHAR(200) NOT NULL,
    "training" VARCHAR(200) NOT NULL,
    "status" VARCHAR(40) NOT NULL DEFAULT 'RECOMMENDED',
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DevelopmentRecommendation_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "PerformanceRatingScale_companyId_score_key" ON "PerformanceRatingScale"("companyId", "score");

-- CreateIndex
CREATE INDEX "PerformanceCycle_companyId_status_idx" ON "PerformanceCycle"("companyId", "status");

-- CreateIndex
CREATE INDEX "PerformanceReview_employeeId_status_idx" ON "PerformanceReview"("employeeId", "status");

-- CreateIndex
CREATE INDEX "PerformanceReview_managerId_status_idx" ON "PerformanceReview"("managerId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "PerformanceReview_cycleId_employeeId_key" ON "PerformanceReview"("cycleId", "employeeId");

-- CreateIndex
CREATE INDEX "PerformanceGoal_employeeId_status_idx" ON "PerformanceGoal"("employeeId", "status");

-- CreateIndex
CREATE INDEX "PerformanceGoal_cycleId_idx" ON "PerformanceGoal"("cycleId");

-- CreateIndex
CREATE INDEX "KPI_companyId_isActive_idx" ON "KPI"("companyId", "isActive");

-- CreateIndex
CREATE UNIQUE INDEX "EmployeeKPI_kpiId_employeeId_key" ON "EmployeeKPI"("kpiId", "employeeId");

-- CreateIndex
CREATE UNIQUE INDEX "FeedbackResponse_requestId_reviewerId_key" ON "FeedbackResponse"("requestId", "reviewerId");

-- CreateIndex
CREATE INDEX "PerformanceImprovementPlan_employeeId_status_idx" ON "PerformanceImprovementPlan"("employeeId", "status");

-- CreateIndex
CREATE INDEX "DevelopmentRecommendation_employeeId_idx" ON "DevelopmentRecommendation"("employeeId");

-- AddForeignKey
ALTER TABLE "PerformanceRatingScale" ADD CONSTRAINT "PerformanceRatingScale_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PerformanceCycle" ADD CONSTRAINT "PerformanceCycle_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PerformanceReview" ADD CONSTRAINT "PerformanceReview_cycleId_fkey" FOREIGN KEY ("cycleId") REFERENCES "PerformanceCycle"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PerformanceReview" ADD CONSTRAINT "PerformanceReview_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "Employee"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PerformanceReview" ADD CONSTRAINT "PerformanceReview_managerId_fkey" FOREIGN KEY ("managerId") REFERENCES "Employee"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PerformanceGoal" ADD CONSTRAINT "PerformanceGoal_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PerformanceGoal" ADD CONSTRAINT "PerformanceGoal_cycleId_fkey" FOREIGN KEY ("cycleId") REFERENCES "PerformanceCycle"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PerformanceGoal" ADD CONSTRAINT "PerformanceGoal_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "Employee"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "KPI" ADD CONSTRAINT "KPI_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EmployeeKPI" ADD CONSTRAINT "EmployeeKPI_kpiId_fkey" FOREIGN KEY ("kpiId") REFERENCES "KPI"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EmployeeKPI" ADD CONSTRAINT "EmployeeKPI_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "Employee"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FeedbackRequest" ADD CONSTRAINT "FeedbackRequest_subjectId_fkey" FOREIGN KEY ("subjectId") REFERENCES "Employee"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FeedbackResponse" ADD CONSTRAINT "FeedbackResponse_requestId_fkey" FOREIGN KEY ("requestId") REFERENCES "FeedbackRequest"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FeedbackResponse" ADD CONSTRAINT "FeedbackResponse_reviewerId_fkey" FOREIGN KEY ("reviewerId") REFERENCES "Employee"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PerformanceImprovementPlan" ADD CONSTRAINT "PerformanceImprovementPlan_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PerformanceImprovementPlan" ADD CONSTRAINT "PerformanceImprovementPlan_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "Employee"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PerformanceImprovementPlan" ADD CONSTRAINT "PerformanceImprovementPlan_supervisorId_fkey" FOREIGN KEY ("supervisorId") REFERENCES "Employee"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PIPMilestone" ADD CONSTRAINT "PIPMilestone_pipId_fkey" FOREIGN KEY ("pipId") REFERENCES "PerformanceImprovementPlan"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DevelopmentRecommendation" ADD CONSTRAINT "DevelopmentRecommendation_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "Employee"("id") ON DELETE CASCADE ON UPDATE CASCADE;
