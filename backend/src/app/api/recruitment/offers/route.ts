import { NextRequest } from "next/server";
import { requireApiPermission } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/permissions/rbac";
import { apiSuccess, apiError } from "@/utils/api-response";
import { createOfferSchema } from "@/modules/recruitment/schemas/recruitment.schema";
import {
  createOffer,
  listOffers,
} from "@/modules/recruitment/services/hiring.service";

export async function GET() {
  try {
    await requireApiPermission(PERMISSIONS.RECRUITMENT_OFFER_MANAGE);
    const data = await listOffers();
    return apiSuccess(data);
  } catch (error) {
    return apiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const actor = await requireApiPermission(PERMISSIONS.RECRUITMENT_OFFER_MANAGE);
    const body = await request.json();
    const parsed = createOfferSchema.parse(body);
    const offer = await createOffer(actor, parsed);
    return apiSuccess(offer, { status: 201 });
  } catch (error) {
    return apiError(error);
  }
}
