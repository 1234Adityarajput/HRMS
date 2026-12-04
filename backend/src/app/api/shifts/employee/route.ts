import { NextRequest } from "next/server";
import { requireApiAuth } from "@/middleware/auth-guard";
import { getEmployeeShiftAndHistory } from "@/modules/shifts/services/shift.service";
import { apiError, apiSuccess } from "@/utils/api-response";
import { uuidSchema } from "@/validators/common";

export async function GET(request: NextRequest) {
  try {
    const actor = await requireApiAuth();
    const empParam = request.nextUrl.searchParams.get("employeeId");
    const employeeId = empParam ? uuidSchema.parse(empParam) : undefined;
    const data = await getEmployeeShiftAndHistory(actor, employeeId);
    return apiSuccess(data);
  } catch (error) {
    return apiError(error);
  }
}
