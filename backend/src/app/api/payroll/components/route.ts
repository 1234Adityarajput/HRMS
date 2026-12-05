import { NextRequest } from "next/server";
import { requireApiAuth } from "@/middleware/auth-guard";
import {
  createSalaryComponent,
  listSalaryComponents,
} from "@/modules/payroll/services/salary-statutory.service";
import { apiError, apiSuccess } from "@/utils/api-response";
import { extractRequestMetadata } from "@/utils/request";

export async function GET() {
  try {
    const actor = await requireApiAuth();
    const data = await listSalaryComponents(actor);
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
    const created = await createSalaryComponent(actor, body, meta);
    return apiSuccess(created, {
      status: 201,
      message: "Salary component created successfully",
    });
  } catch (error) {
    return apiError(error);
  }
}
