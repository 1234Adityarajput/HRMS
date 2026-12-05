-- CreateEnum
CREATE TYPE "EventStatus" AS ENUM ('DRAFT', 'SCHEDULED', 'PUBLISHED', 'COMPLETED', 'CANCELLED');

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "AuditAction" ADD VALUE 'EVENT_CREATE';
ALTER TYPE "AuditAction" ADD VALUE 'EVENT_REGISTER';
ALTER TYPE "AuditAction" ADD VALUE 'OPTIONAL_HOLIDAY_SELECT';

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "NotificationType" ADD VALUE 'HOLIDAY_PUBLISHED';
ALTER TYPE "NotificationType" ADD VALUE 'EVENT_PUBLISHED';
ALTER TYPE "NotificationType" ADD VALUE 'EVENT_REGISTERED';

-- CreateTable
CREATE TABLE "OptionalHolidaySelection" (
    "id" UUID NOT NULL,
    "holidayId" UUID NOT NULL,
    "employeeId" UUID NOT NULL,
    "year" INTEGER NOT NULL,
    "selectedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "OptionalHolidaySelection_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CompanyEvent" (
    "id" UUID NOT NULL,
    "companyId" UUID NOT NULL,
    "title" VARCHAR(200) NOT NULL,
    "category" VARCHAR(80) NOT NULL,
    "description" TEXT,
    "startAt" TIMESTAMP(3) NOT NULL,
    "endAt" TIMESTAMP(3) NOT NULL,
    "location" VARCHAR(200),
    "meetingLink" VARCHAR(500),
    "requiresRegistration" BOOLEAN NOT NULL DEFAULT false,
    "maxParticipants" INTEGER,
    "status" "EventStatus" NOT NULL DEFAULT 'PUBLISHED',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CompanyEvent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EventRegistration" (
    "id" UUID NOT NULL,
    "eventId" UUID NOT NULL,
    "employeeId" UUID NOT NULL,
    "status" VARCHAR(30) NOT NULL DEFAULT 'REGISTERED',
    "registeredAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "EventRegistration_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "OptionalHolidaySelection_employeeId_year_idx" ON "OptionalHolidaySelection"("employeeId", "year");

-- CreateIndex
CREATE UNIQUE INDEX "OptionalHolidaySelection_holidayId_employeeId_key" ON "OptionalHolidaySelection"("holidayId", "employeeId");

-- CreateIndex
CREATE INDEX "CompanyEvent_companyId_status_idx" ON "CompanyEvent"("companyId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "EventRegistration_eventId_employeeId_key" ON "EventRegistration"("eventId", "employeeId");

-- AddForeignKey
ALTER TABLE "OptionalHolidaySelection" ADD CONSTRAINT "OptionalHolidaySelection_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "Employee"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CompanyEvent" ADD CONSTRAINT "CompanyEvent_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EventRegistration" ADD CONSTRAINT "EventRegistration_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "CompanyEvent"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EventRegistration" ADD CONSTRAINT "EventRegistration_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "Employee"("id") ON DELETE CASCADE ON UPDATE CASCADE;
