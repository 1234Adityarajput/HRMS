import { NextRequest } from "next/server";
import { requireApiPermission } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/permissions/rbac";
import { apiSuccess, apiError } from "@/utils/api-response";
import { createProjectSchema } from "@/modules/projects/schemas/project.schema";
import {
  createProject,
  listProjects,
} from "@/modules/projects/services/project.service";

export async function GET(request: NextRequest) {
  try {
    const actor = await requireApiPermission(PERMISSIONS.PROJECT_READ);

    const { searchParams } = new URL(request.url);
    const projects = await listProjects(actor, {
      status: searchParams.get("status") ?? undefined,
      priority: searchParams.get("priority") ?? undefined,
      departmentId: searchParams.get("departmentId") ?? undefined,
      search: searchParams.get("search") ?? undefined,
      includeArchived: searchParams.get("includeArchived") === "true",
    });

    return apiSuccess(projects);
  } catch (error) {
    return apiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const actor = await requireApiPermission(PERMISSIONS.PROJECT_MANAGE);

    const body = await request.json();
    const parsed = createProjectSchema.parse(body);
    const project = await createProject(actor, parsed);

    return apiSuccess(project, { status: 201 });
  } catch (error) {
    return apiError(error);
  }
}
