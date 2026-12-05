import { NextRequest } from "next/server";
import { z } from "zod";
import { apiSuccess, apiError } from "@/utils/api-response";
import {
  createApplication,
  createCandidate,
} from "@/modules/recruitment/services/recruitment.service";
import { prisma } from "@/lib/db/prisma";
import { getPrimaryCompany } from "@/repositories/company.repository";
import { NotFoundError } from "@/utils/errors";

const publicApplySchema = z.object({
  jobOpeningId: z.string().uuid(),
  firstName: z.string().trim().min(1).max(100),
  lastName: z.string().trim().min(1).max(100),
  email: z.string().trim().email().max(255),
  phone: z.string().trim().max(32).optional().nullable(),
  totalExperience: z.number().min(0).max(60).default(0),
  resumeUrl: z.string().trim().max(2000).optional().nullable(),
});

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = publicApplySchema.parse(body);
    const company = await getPrimaryCompany();
    if (!company) throw new NotFoundError("Company not found.");

    const opening = await prisma.jobOpening.findFirst({
      where: { id: parsed.jobOpeningId, companyId: company.id, status: "OPEN" },
      select: { id: true },
    });
    if (!opening) {
      throw new NotFoundError("Published job opening not found.");
    }

    let candidate = await prisma.candidate.findUnique({
      where: {
        companyId_email: {
          companyId: company.id,
          email: parsed.email.trim().toLowerCase(),
        },
      },
    });
    if (!candidate) {
      candidate = await createCandidate(null, {
        firstName: parsed.firstName,
        lastName: parsed.lastName,
        email: parsed.email,
        phone: parsed.phone ?? null,
        totalExperience: parsed.totalExperience,
        resumeUrl: parsed.resumeUrl ?? null,
        source: "COMPANY_WEBSITE",
      });
    }

    const application = await createApplication({
      jobOpeningId: opening.id,
      candidateId: candidate.id,
      source: "COMPANY_WEBSITE",
    });

    return apiSuccess(
      { applicationId: application.id, status: application.stage },
      { status: 201 }
    );
  } catch (error) {
    return apiError(error);
  }
}
