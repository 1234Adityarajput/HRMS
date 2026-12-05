import { NextRequest } from "next/server";
import { requireApiAuth } from "@/middleware/auth-guard";
import {
  addTeamMemberForActor,
  removeTeamMemberForActor,
} from "@/modules/org/services/team-transfer.service";
import { apiError, apiSuccess } from "@/utils/api-response";
import { extractRequestMetadata } from "@/utils/request";
import { uuidSchema } from "@/validators/common";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requireApiAuth();
    const { id } = await context.params;
    const body = await request.json();
    const meta = extractRequestMetadata(request);
    const created = await addTeamMemberForActor(
      actor,
      uuidSchema.parse(id),
      body,
      meta
    );
    return apiSuccess(created, {
      status: 201,
      message: "Employee added to team",
    });
  } catch (error) {
    return apiError(error);
  }
}

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requireApiAuth();
    const { id } = await context.params;
    const employeeId = request.nextUrl.searchParams.get("employeeId");
    const meta = extractRequestMetadata(request);
    const updated = await removeTeamMemberForActor(
      actor,
      uuidSchema.parse(id),
      uuidSchema.parse(employeeId),
      meta
    );
    return apiSuccess(updated, {
      message: "Employee removed from team (history preserved)",
    });
  } catch (error) {
    return apiError(error);
  }
}
