import { isFullAccessRole } from "@/types/auth";
import { NextRequest } from "next/server";
import { requireApiAuth } from "@/middleware/auth-guard";
import {
  applyForLeaveActor,
  listLeaveApplicationsForActor,
} from "@/modules/leaves/services/leave-application.service";
import { apiError, apiSuccess } from "@/utils/api-response";
import { BadRequestError } from "@/utils/errors";
import { extractRequestMetadata } from "@/utils/request";

export async function GET(request: NextRequest) {
  try {
    const actor = await requireApiAuth();
    const sp = request.nextUrl.searchParams;
    const scopeParam = sp.get("scope");
    const defaultScope =
      isFullAccessRole(actor.role) ? "all" : actor.role === "MANAGER" ? "team" : "self";
    const scope =
      scopeParam === "self" || scopeParam === "team" || scopeParam === "all"
        ? scopeParam
        : defaultScope;

    const result = await listLeaveApplicationsForActor(actor, scope, {
      page: sp.get("page") ?? undefined,
      pageSize: sp.get("pageSize") ?? undefined,
      employeeId: sp.get("employeeId") ?? undefined,
      departmentId: sp.get("departmentId") ?? undefined,
      managerId: sp.get("managerId") ?? undefined,
      leaveTypeId: sp.get("leaveTypeId") ?? undefined,
      status: sp.get("status") ?? undefined,
      startDate: sp.get("startDate") ?? undefined,
      endDate: sp.get("endDate") ?? undefined,
      search: sp.get("search") ?? undefined,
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
    const meta = extractRequestMetadata(request);
    const contentType = request.headers.get("content-type") ?? "";

    let rawInput: Record<string, unknown>;
    let attachment: { name: string; type: string; buffer: Buffer } | null = null;

    if (contentType.includes("multipart/form-data")) {
      const fd = await request.formData();
      const getStr = (k: string) => {
        const v = fd.get(k);
        return typeof v === "string" && v.trim().length > 0 ? v.trim() : undefined;
      };

      rawInput = {
        leaveTypeId: getStr("leaveTypeId"),
        startDate: getStr("startDate"),
        endDate: getStr("endDate"),
        isHalfDay: getStr("isHalfDay") === "true",
        halfDaySession: getStr("halfDaySession"),
        reason: getStr("reason"),
        emergencyContact: getStr("emergencyContact"),
        saveAsDraft: getStr("saveAsDraft") === "true",
      };

      const fileEntry = fd.get("file");
      if (fileEntry && fileEntry instanceof File && fileEntry.size > 0) {
        if (fileEntry.size > 5 * 1024 * 1024) {
          throw new BadRequestError("Attachment must be 5 MB or smaller.");
        }
        attachment = {
          name: fileEntry.name,
          type: fileEntry.type,
          buffer: Buffer.from(await fileEntry.arrayBuffer()),
        };
      }
    } else {
      rawInput = await request.json();
    }

    const created = await applyForLeaveActor(actor, rawInput, attachment, meta);
    return apiSuccess(created, {
      status: 201,
      message: "Leave application submitted successfully",
    });
  } catch (error) {
    return apiError(error);
  }
}
