import { NextRequest } from "next/server";
import { requireApiAuth } from "@/middleware/auth-guard";
import {
  createEmployee,
  listEmployeesForActor,
} from "@/modules/employees/services/employee.service";
import { apiError, apiSuccess } from "@/utils/api-response";
import { extractRequestMetadata } from "@/utils/request";

export async function GET(request: NextRequest) {
  try {
    const actor = await requireApiAuth();
    const sp = request.nextUrl.searchParams;

    const result = await listEmployeesForActor(actor, {
      page: sp.get("page") ? Number(sp.get("page")) : undefined,
      pageSize: sp.get("pageSize") ? Number(sp.get("pageSize")) : undefined,
      search: sp.get("search") ?? undefined,
      departmentId: sp.get("departmentId") ?? undefined,
      designationId: sp.get("designationId") ?? undefined,
      managerId: sp.get("managerId") ?? undefined,
      status: (sp.get("status") as never) ?? undefined,
      isActive: (sp.get("isActive") as never) ?? undefined,
      sortBy: (sp.get("sortBy") as never) ?? undefined,
      sortOrder: (sp.get("sortOrder") as never) ?? undefined,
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
    const created = await createEmployee(actor, body, meta);

    return apiSuccess(created, {
      status: 201,
      message: "Employee created successfully",
    });
  } catch (error) {
    return apiError(error);
  }
}
