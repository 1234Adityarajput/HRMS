import { NextRequest } from "next/server";
import { requireApiAuth } from "@/middleware/auth-guard";
import {
  getTeamDetailForActor,
  updateTeamForActor,
} from "@/modules/org/services/team-transfer.service";
import { apiError, apiSuccess } from "@/utils/api-response";
import { extractRequestMetadata } from "@/utils/request";
import { uuidSchema } from "@/validators/common";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requireApiAuth();
    const { id } = await context.params;
    const data = await getTeamDetailForActor(actor, uuidSchema.parse(id));
    return apiSuccess(data);
  } catch (error) {
    return apiError(error);
  }
}

export async function PUT(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requireApiAuth();
    const { id } = await context.params;
    const body = await request.json();
    const meta = extractRequestMetadata(request);
    const updated = await updateTeamForActor(
      actor,
      uuidSchema.parse(id),
      body,
      meta
    );
    return apiSuccess(updated, {
      message: "Team updated successfully",
    });
  } catch (error) {
    return apiError(error);
  }
}
