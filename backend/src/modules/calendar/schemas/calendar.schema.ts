import { z } from "zod";

export const selectOptionalHolidaySchema = z.object({
  holidayId: z.string().uuid(),
});

export const createCompanyEventSchema = z.object({
  title: z.string().trim().min(2).max(200),
  category: z.string().trim().min(2).max(80),
  description: z.string().trim().max(3000).optional().nullable(),
  startAt: z.string().min(1),
  endAt: z.string().min(1),
  location: z.string().trim().max(200).optional().nullable(),
  meetingLink: z.string().trim().max(500).optional().nullable(),
  requiresRegistration: z.boolean().default(false),
  maxParticipants: z.number().int().positive().optional().nullable(),
});
