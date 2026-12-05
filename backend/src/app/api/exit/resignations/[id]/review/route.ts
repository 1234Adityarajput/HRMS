import { NextRequest } from "next/server";
import { requireApiPermission } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/permissions/rbac";
import { apiSuccess, apiError } from "@/utils/api-response";
import { reviewResignationSchema } from "@/modules/exit/schemas/exit.schema";
import { reviewResignation } from "@/modules/exit/services/exit.service";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requireApiPermission(PERMISSIONS.EXIT_APPROVE);
    const { id } = await context.params;
    const body = await request.json();
    const parsed = reviewResignationSchema.parse(body);
    const updated = await reviewResignation(
      actor,
      id,
      parsed.action,
      parsed.rejectionReason,
      parsed.approvedLastDay
    );
    return apiSuccess(updated);
  } catch (error) {
    return apiError(error);
  }
}
