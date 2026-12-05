import { NextRequest } from "next/server";
import { requireApiAuth } from "@/middleware/auth-guard";
import {
  listTaxDeclarationsForActor,
  upsertTaxDeclarationForActor,
} from "@/modules/payroll/services/salary-statutory.service";
import { apiError, apiSuccess } from "@/utils/api-response";
import { extractRequestMetadata } from "@/utils/request";

export async function GET(request: NextRequest) {
  try {
    const actor = await requireApiAuth();
    const sp = request.nextUrl.searchParams;
    const data = await listTaxDeclarationsForActor(
      actor,
      sp.get("employeeId") ?? undefined,
      sp.get("financialYear") ?? undefined
    );
    return apiSuccess(data);
  } catch (error) {
    return apiError(error);
  }
}

export async function PUT(request: NextRequest) {
  try {
    const actor = await requireApiAuth();
    const body = await request.json();
    const meta = extractRequestMetadata(request);
    const saved = await upsertTaxDeclarationForActor(actor, body, meta);
    return apiSuccess(saved, {
      message: "Income tax declaration saved successfully",
    });
  } catch (error) {
    return apiError(error);
  }
}
