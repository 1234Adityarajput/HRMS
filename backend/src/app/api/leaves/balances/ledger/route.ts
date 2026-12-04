import { NextRequest } from "next/server";
import { requireApiAuth } from "@/middleware/auth-guard";
import { getBalanceLedgerForActor } from "@/modules/leaves/services/leave-config.service";
import { apiError, apiSuccess } from "@/utils/api-response";
import { uuidSchema } from "@/validators/common";

export async function GET(request: NextRequest) {
  try {
    const actor = await requireApiAuth();
    const sp = request.nextUrl.searchParams;
    const empParam = sp.get("employeeId");
    const ltParam = sp.get("leaveTypeId");
    const yearParam = sp.get("year");

    const ledger = await getBalanceLedgerForActor(actor, {
      employeeId: empParam ? uuidSchema.parse(empParam) : undefined,
      leaveTypeId: ltParam ? uuidSchema.parse(ltParam) : undefined,
      year: yearParam ? Number(yearParam) : undefined,
    });
    return apiSuccess(ledger);
  } catch (error) {
    return apiError(error);
  }
}
