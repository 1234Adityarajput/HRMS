import { prisma } from "@/lib/db/prisma";
import { recordAuditLog } from "@/modules/audit/services/audit.service";
import { getPrimaryCompany } from "@/repositories/company.repository";
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
} from "@/utils/errors";
import type { AuthenticatedUser } from "@/types/auth";

export async function getCalendarDashboard(actor: AuthenticatedUser) {
  const company = await getPrimaryCompany();
  if (!company) throw new NotFoundError("Company not found.");

  const now = new Date();
  const year = now.getFullYear();

  const [holidays, events, approvedLeaves] = await Promise.all([
    prisma.holiday.findMany({
      where: { companyId: company.id, isActive: true },
      orderBy: { date: "asc" },
    }),
    prisma.companyEvent.findMany({
      where: { companyId: company.id, status: "PUBLISHED" },
      include: { _count: { select: { registrations: true } } },
      orderBy: { startAt: "asc" },
    }),
    actor.employeeId
      ? prisma.leaveApplication.findMany({
          where: {
            employeeId: actor.employeeId,
            status: "APPROVED",
          },
          select: { id: true, startDate: true, endDate: true, leaveType: { select: { name: true } } },
        })
      : Promise.resolve([]),
  ]);

  const upcomingHolidays = holidays.filter((h) => h.date >= now);
  return {
    totalHolidays: holidays.filter((h) => h.date.getFullYear() === year).length,
    optionalHolidays: holidays.filter((h) => h.isOptional).length,
    upcomingHolidaysCount: upcomingHolidays.length,
    nextHoliday: upcomingHolidays[0] ?? null,
    totalEvents: events.length,
    holidays,
    events,
    approvedLeaves,
  };
}

export async function selectOptionalHoliday(
  actor: AuthenticatedUser,
  holidayId: string
) {
  if (!actor.employeeId) {
    throw new ForbiddenError("Only employees can select optional holidays.");
  }
  const holiday = await prisma.holiday.findUnique({
    where: { id: holidayId },
  });
  if (!holiday || !holiday.isOptional) {
    throw new NotFoundError("Optional holiday not found.");
  }

  const year = holiday.date.getFullYear();
  const count = await prisma.optionalHolidaySelection.count({
    where: { employeeId: actor.employeeId, year },
  });
  if (count >= 2) {
    throw new BadRequestError(
      "You have reached the maximum of 2 optional holidays for this year."
    );
  }

  const existing = await prisma.optionalHolidaySelection.findUnique({
    where: {
      holidayId_employeeId: { holidayId, employeeId: actor.employeeId },
    },
  });
  if (existing) {
    throw new ConflictError("You have already selected this optional holiday.");
  }

  const selection = await prisma.optionalHolidaySelection.create({
    data: { holidayId, employeeId: actor.employeeId, year },
  });

  await recordAuditLog({
    actorUserId: actor.id,
    actorEmail: actor.email,
    actorRole: actor.role,
    action: "OPTIONAL_HOLIDAY_SELECT",
    entityType: "OptionalHolidaySelection",
    entityId: selection.id,
    summary: `Selected optional holiday ${holiday.name}`,
  });

  return selection;
}

export async function createCompanyEvent(
  actor: AuthenticatedUser,
  input: {
    title: string;
    category: string;
    description?: string | null;
    startAt: string;
    endAt: string;
    location?: string | null;
    meetingLink?: string | null;
    requiresRegistration: boolean;
    maxParticipants?: number | null;
  }
) {
  const company = await getPrimaryCompany();
  if (!company) throw new NotFoundError("Company not found.");

  const startAt = new Date(input.startAt);
  const endAt = new Date(input.endAt);
  if (endAt < startAt) {
    throw new BadRequestError("Event end time cannot be earlier than start time.");
  }

  const event = await prisma.companyEvent.create({
    data: {
      companyId: company.id,
      title: input.title.trim(),
      category: input.category.trim(),
      description: input.description ?? null,
      startAt,
      endAt,
      location: input.location ?? null,
      meetingLink: input.meetingLink ?? null,
      requiresRegistration: input.requiresRegistration,
      maxParticipants: input.maxParticipants ?? null,
      status: "PUBLISHED",
    },
  });

  await recordAuditLog({
    actorUserId: actor.id,
    actorEmail: actor.email,
    actorRole: actor.role,
    action: "EVENT_CREATE",
    entityType: "CompanyEvent",
    entityId: event.id,
    summary: `Created company event ${event.title}`,
  });

  return event;
}

export async function registerForEvent(
  actor: AuthenticatedUser,
  eventId: string
) {
  if (!actor.employeeId) {
    throw new ForbiddenError("Only employees can register for events.");
  }
  const event = await prisma.companyEvent.findUnique({
    where: { id: eventId },
    include: { _count: { select: { registrations: true } } },
  });
  if (!event || event.status === "CANCELLED") {
    throw new BadRequestError("Event is not open for registration.");
  }
  if (
    event.maxParticipants &&
    event._count.registrations >= event.maxParticipants
  ) {
    throw new ConflictError("Event has reached maximum participant capacity.");
  }

  const existing = await prisma.eventRegistration.findUnique({
    where: { eventId_employeeId: { eventId, employeeId: actor.employeeId } },
  });
  if (existing) {
    throw new ConflictError("You are already registered for this event.");
  }

  const reg = await prisma.eventRegistration.create({
    data: { eventId, employeeId: actor.employeeId },
  });

  await recordAuditLog({
    actorUserId: actor.id,
    actorEmail: actor.email,
    actorRole: actor.role,
    action: "EVENT_REGISTER",
    entityType: "EventRegistration",
    entityId: reg.id,
    summary: `Registered for event ${event.title}`,
  });

  return reg;
}
