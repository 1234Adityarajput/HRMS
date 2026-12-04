import { NextResponse, type NextRequest } from "next/server";
import { applyCorsHeaders, handleCorsPreflight } from "@/middleware/cors";

export function proxy(request: NextRequest) {
  if (request.nextUrl.pathname.startsWith("/api/")) {
    if (request.method === "OPTIONS") {
      return handleCorsPreflight(request);
    }

    const response = NextResponse.next();
    return applyCorsHeaders(response, request);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/api/:path*"],
};
