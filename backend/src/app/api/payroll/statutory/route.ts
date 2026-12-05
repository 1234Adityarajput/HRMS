import { NextRequest } from "next/server";
import { requireApiAuth } from "@/middleware/auth-guard";
import {
  createOrVersionStatutoryConfig,
  listStatutoryConfigurations,
} from "@/modules/payroll/services/salary-statutory.service";
import { apiError, apiSuccess } from "@/utils/api-response";
import { extractRequestMetadata } from "@/utils/request";

export async function GET() {
  try {
    const actor = await requireApiAuth();
    const data = await listStatutoryConfigurations(actor);
    return apiSuccess(data);
  } catch (error) {
    return apiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const actor = await requireApiAuth();
    const body = await request.json();
    const meta = extractRequestMetadata(request);
    const created = await createOrVersionStatutoryConfig(actor, body, meta);
    return apiSuccess(created, {
      status: 201,
      message: "Statutory configuration version saved successfully",
    });
  } catch (error) {
    return apiError(error);
  }
}
