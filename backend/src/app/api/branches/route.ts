import { NextRequest } from "next/server";
import { requireApiAuth } from "@/middleware/auth-guard";
import {
  createBranchForAdmin,
  listBranchesForActor,
} from "@/modules/org/services/org-structure.service";
import {
  getPrimaryCompany,
  listCompanyBranches,
} from "@/repositories/company.repository";
import { apiError, apiSuccess } from "@/utils/api-response";
import { extractRequestMetadata } from "@/utils/request";

export async function GET(request: NextRequest) {
  try {
    const actor = await requireApiAuth();
    const sp = request.nextUrl.searchParams;
    const isFullQuery =
      sp.has("page") ||
      sp.has("pageSize") ||
      sp.has("search") ||
      sp.has("isActive") ||
      sp.get("full") === "true";

    if (!isFullQuery) {
      const company = await getPrimaryCompany();
      if (!company) return apiSuccess([]);
      const branches = await listCompanyBranches(company.id);
      return apiSuccess(branches);
    }

    const result = await listBranchesForActor(actor, {
      page: sp.get("page") ?? undefined,
      pageSize: sp.get("pageSize") ?? undefined,
      search: sp.get("search") ?? undefined,
      isActive: sp.get("isActive") ?? undefined,
      sortBy: sp.get("sortBy") ?? undefined,
      sortOrder: sp.get("sortOrder") ?? undefined,
    });
    return apiSuccess(result.items, { pagination: result.pagination });
  } catch (error) {
    return apiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const actor = await requireApiAuth();
    const body = await request.json();
    const meta = extractRequestMetadata(request);
    const created = await createBranchForAdmin(actor, body, meta);
    return apiSuccess(created, {
      status: 201,
      message: "Branch created successfully",
    });
  } catch (error) {
    return apiError(error);
  }
}
