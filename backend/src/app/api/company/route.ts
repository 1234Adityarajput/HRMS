import { NextRequest } from "next/server";
import { requireApiAuth } from "@/middleware/auth-guard";
import {
  getCompanyProfileForActor,
  updateCompanyProfileForAdmin,
} from "@/modules/org/services/org-structure.service";
import { apiError, apiSuccess } from "@/utils/api-response";
import { extractRequestMetadata } from "@/utils/request";

export async function GET() {
  try {
    const actor = await requireApiAuth();
    const company = await getCompanyProfileForActor(actor);
    return apiSuccess(company);
  } catch (error) {
    return apiError(error);
  }
}

export async function PUT(request: NextRequest) {
  try {
    const actor = await requireApiAuth();
    const body = await request.json();
    const meta = extractRequestMetadata(request);
    const updated = await updateCompanyProfileForAdmin(actor, body, meta);
    return apiSuccess(updated, {
      message: "Company profile and organization settings updated",
    });
  } catch (error) {
    return apiError(error);
  }
}
