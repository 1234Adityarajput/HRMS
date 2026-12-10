import { isFullAccessRole } from "@/types/auth";
import { NextRequest } from "next/server";
import { requireApiAuth } from "@/middleware/auth-guard";
import {
  createRegularizationRequest,
  listRegularizationsForActor,
} from "@/modules/attendance/services/regularization-overtime.service";
import { apiError, apiSuccess } from "@/utils/api-response";
import { BadRequestError } from "@/utils/errors";
import { extractRequestMetadata } from "@/utils/request";

export async function GET(request: NextRequest) {
  try {
    const actor = await requireApiAuth();
    const { searchParams } = new URL(request.url);
    const scopeParam = searchParams.get("scope");
    const defaultScope =
      isFullAccessRole(actor.role) ? "all" : actor.role === "MANAGER" ? "team" : "self";
    const scope =
      scopeParam === "self" || scopeParam === "team" || scopeParam === "all"
        ? scopeParam
        : defaultScope;

    const page = searchParams.get("page")
      ? Number(searchParams.get("page"))
      : undefined;
    const pageSize = searchParams.get("pageSize")
      ? Number(searchParams.get("pageSize"))
      : undefined;
    const status = searchParams.get("status") ?? undefined;

    const result = await listRegularizationsForActor(actor, scope, {
      page,
      pageSize,
      status,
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
      const formData = await request.formData();
      const getString = (key: string) => {
        const val = formData.get(key);
        return typeof val === "string" && val.trim().length > 0
          ? val.trim()
          : undefined;
      };

      rawInput = {
        attendanceDate: getString("attendanceDate"),
        requestedCheckIn: getString("requestedCheckIn"),
        requestedCheckOut: getString("requestedCheckOut"),
        requestedStatus: getString("requestedStatus"),
        reason: getString("reason"),
      };

      const fileEntry = formData.get("file");
      if (fileEntry && fileEntry instanceof File && fileEntry.size > 0) {
        if (fileEntry.size > 5 * 1024 * 1024) {
          throw new BadRequestError("Attachment must be 5MB or smaller.");
        }
        const arrayBuf = await fileEntry.arrayBuffer();
        attachment = {
          name: fileEntry.name,
          type: fileEntry.type,
          buffer: Buffer.from(arrayBuf),
        };
      }
    } else {
      rawInput = await request.json();
    }

    const created = await createRegularizationRequest(
      actor,
      rawInput,
      attachment,
      meta
    );
    return apiSuccess(created, {
      status: 201,
      message: "Attendance regularization request submitted",
    });
  } catch (error) {
    return apiError(error);
  }
}
