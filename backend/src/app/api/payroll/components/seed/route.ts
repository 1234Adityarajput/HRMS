import { NextRequest } from "next/server";
import { requireApiAuth } from "@/middleware/auth-guard";
import { seedStandardSalaryComponents } from "@/modules/payroll/services/salary-statutory.service";
import { apiError, apiSuccess } from "@/utils/api-response";
import { extractRequestMetadata } from "@/utils/request";

export async function POST(request: NextRequest) {
  try {
    const actor = await requireApiAuth();
    const meta = extractRequestMetadata(request);
    const data = await seedStandardSalaryComponents(actor, meta);
    return apiSuccess(data, {
      message: "Standard Indian salary components synchronized",
    });
  } catch (error) {
    return apiError(error);
  }
}
