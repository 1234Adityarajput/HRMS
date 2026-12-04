import { NextRequest } from "next/server";
import type { AuditAction } from "@/generated/prisma/client";
import { PERMISSIONS } from "@/lib/permissions/rbac";
import { requireApiPermission } from "@/middleware/auth-guard";
import { listAuditLogs } from "@/modules/audit/services/audit.service";
import { apiError, apiSuccess } from "@/utils/api-response";
import { paginationQuerySchema } from "@/validators/common";

export async function GET(request: NextRequest) {
  try {
    await requireApiPermission(PERMISSIONS.AUDIT_READ);

    const sp = request.nextUrl.searchParams;
    const query = paginationQuerySchema.parse({
      page: sp.get("page") ?? undefined,
      pageSize: sp.get("pageSize") ?? undefined,
      search: sp.get("search") ?? undefined,
      sortBy: sp.get("sortBy") ?? undefined,
      sortOrder: sp.get("sortOrder") ?? undefined,
    });

    const action = (sp.get("action") as AuditAction | null) ?? undefined;
    const entityType = sp.get("entityType") ?? undefined;

    const result = await listAuditLogs({
      ...query,
      action,
      entityType,
    });

    return apiSuccess(result.items, {
      pagination: result.pagination,
    });
  } catch (error) {
    return apiError(error);
  }
}
