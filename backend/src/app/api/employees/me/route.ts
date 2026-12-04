import { NextRequest } from "next/server";
import { requireApiAuth } from "@/middleware/auth-guard";
import {
  getOwnEmployeeProfile,
  updateOwnEmployeeProfile,
} from "@/modules/employees/services/employee.service";
import { apiError, apiSuccess } from "@/utils/api-response";
import { extractRequestMetadata } from "@/utils/request";

export async function GET() {
  try {
    const actor = await requireApiAuth();
    const profile = await getOwnEmployeeProfile(actor);
    return apiSuccess(profile);
  } catch (error) {
    return apiError(error);
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const actor = await requireApiAuth();
    const body = await request.json();
    const meta = extractRequestMetadata(request);
    const updated = await updateOwnEmployeeProfile(actor, body, meta);

    return apiSuccess(updated, {
      message: "Personal profile updated successfully",
    });
  } catch (error) {
    return apiError(error);
  }
}
