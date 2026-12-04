import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { AppError } from "@/utils/errors";
import type {
  ApiErrorDetail,
  ApiErrorResponse,
  ApiPaginationMeta,
  ApiSuccessResponse,
} from "@/types/api";

export function apiSuccess<T>(
  data: T,
  options: {
    status?: number;
    message?: string;
    pagination?: ApiPaginationMeta;
    meta?: Record<string, unknown>;
    requestId?: string;
  } = {}
): NextResponse<ApiSuccessResponse<T>> {
  const { status = 200, message, pagination, meta, requestId } = options;

  const responseMeta =
    pagination || meta
      ? {
          ...(meta ?? {}),
          ...(pagination ? { pagination } : {}),
        }
      : undefined;

  return NextResponse.json(
    {
      success: true,
      data,
      ...(message ? { message } : {}),
      ...(responseMeta ? { meta: responseMeta } : {}),
      ...(requestId ? { requestId } : {}),
    },
    { status }
  );
}

export function apiError(
  error: unknown,
  requestId?: string
): NextResponse<ApiErrorResponse> {
  if (error instanceof AppError) {
    return NextResponse.json(
      {
        success: false,
        error: {
          code: error.code,
          message: error.message,
          ...(error.details ? { details: error.details } : {}),
        },
        ...(requestId ? { requestId } : {}),
      },
      { status: error.statusCode }
    );
  }

  if (error instanceof ZodError) {
    const details: ApiErrorDetail[] = error.issues.map((issue) => ({
      field: issue.path.join(".") || undefined,
      message: issue.message,
    }));

    return NextResponse.json(
      {
        success: false,
        error: {
          code: "VALIDATION_ERROR",
          message: "Request validation failed",
          details,
        },
        ...(requestId ? { requestId } : {}),
      },
      { status: 422 }
    );
  }

  if (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    typeof (error as { code: unknown }).code === "string"
  ) {
    const prismaCode = (error as { code: string }).code;
    if (prismaCode === "P2002") {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: "CONFLICT",
            message: "A record with this unique value already exists",
          },
          ...(requestId ? { requestId } : {}),
        },
        { status: 409 }
      );
    }
    if (prismaCode === "P2025") {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: "NOT_FOUND",
            message: "Requested record was not found",
          },
          ...(requestId ? { requestId } : {}),
        },
        { status: 404 }
      );
    }
  }

  if (process.env.NODE_ENV !== "production") {
    console.error("[API_UNHANDLED_ERROR]", error);
  } else {
    console.error(
      "[API_UNHANDLED_ERROR]",
      error instanceof Error ? error.message : "Unknown error"
    );
  }

  return NextResponse.json(
    {
      success: false,
      error: {
        code: "INTERNAL_ERROR",
        message: "An unexpected internal error occurred",
      },
      ...(requestId ? { requestId } : {}),
    },
    { status: 500 }
  );
}
