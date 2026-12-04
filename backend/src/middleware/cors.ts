import { NextResponse, type NextRequest } from "next/server";
import { getServerEnv } from "@/lib/env";

const ALLOWED_METHODS = "GET,POST,PUT,PATCH,DELETE,OPTIONS";
const ALLOWED_HEADERS =
  "Content-Type, Authorization, X-CSRF-Token, X-Auth-Return-Redirect";

export function resolveAllowedOrigin(request: NextRequest): string | null {
  const configuredOrigin = getServerEnv().FRONTEND_ORIGIN;
  const requestOrigin = request.headers.get("origin");
  if (!requestOrigin) return configuredOrigin;
  if (requestOrigin === configuredOrigin) return requestOrigin;
  if (
    process.env.NODE_ENV !== "production" &&
    /^https?:\/\/localhost(:\d+)?$/.test(requestOrigin)
  ) {
    return requestOrigin;
  }
  return null;
}

export function applyCorsHeaders(
  response: NextResponse,
  request: NextRequest
): NextResponse {
  const origin = resolveAllowedOrigin(request);
  if (origin) {
    response.headers.set("Access-Control-Allow-Origin", origin);
    response.headers.set("Access-Control-Allow-Credentials", "true");
    response.headers.set("Access-Control-Allow-Methods", ALLOWED_METHODS);
    response.headers.set("Access-Control-Allow-Headers", ALLOWED_HEADERS);
    response.headers.set("Vary", "Origin");
  }
  return response;
}

export function handleCorsPreflight(request: NextRequest): NextResponse {
  const response = new NextResponse(null, { status: 204 });
  return applyCorsHeaders(response, request);
}
