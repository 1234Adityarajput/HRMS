import { getInternalBackendUrl, getPublicBackendUrl } from "@/lib/env";
import type { ApiResponse } from "@/types/api";

export interface ApiRequestOptions extends Omit<RequestInit, "body"> {
  body?: unknown;
  cookieHeader?: string;
}

export function resolveBackendUrl(path: string): string {
  const base =
    typeof window === "undefined"
      ? getInternalBackendUrl()
      : getPublicBackendUrl();
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  return `${base}${normalizedPath}`;
}

export async function apiRequest<T>(
  path: string,
  options: ApiRequestOptions = {}
): Promise<ApiResponse<T>> {
  const { body, cookieHeader, headers, ...rest } = options;

  const requestHeaders = new Headers(headers);
  if (body !== undefined && !requestHeaders.has("Content-Type")) {
    requestHeaders.set("Content-Type", "application/json");
  }
  if (cookieHeader) {
    requestHeaders.set("Cookie", cookieHeader);
  }

  const response = await fetch(resolveBackendUrl(path), {
    ...rest,
    headers: requestHeaders,
    credentials: "include",
    cache: rest.cache ?? "no-store",
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });

  const payload = (await response.json()) as ApiResponse<T>;
  return payload;
}

export async function apiFormDataRequest<T>(
  path: string,
  formData: FormData,
  method = "POST"
): Promise<ApiResponse<T>> {
  const response = await fetch(resolveBackendUrl(path), {
    method,
    body: formData,
    credentials: "include",
    cache: "no-store",
  });

  const payload = (await response.json()) as ApiResponse<T>;
  return payload;
}

export async function apiDownload(path: string, fallbackFilename: string): Promise<{
  ok: boolean;
  filename: string;
  error?: string;
}> {
  const response = await fetch(resolveBackendUrl(path), {
    method: "GET",
    credentials: "include",
    cache: "no-store",
  });

  if (!response.ok) {
    try {
      const errJson = (await response.json()) as { error?: { message?: string } };
      return {
        ok: false,
        filename: fallbackFilename,
        error: errJson.error?.message ?? "Failed to download file",
      };
    } catch {
      return {
        ok: false,
        filename: fallbackFilename,
        error: `Download failed (${response.status})`,
      };
    }
  }

  const disposition = response.headers.get("content-disposition") ?? "";
  const match = disposition.match(/filename="?([^"]+)"?/i);
  const filename = match?.[1] ?? fallbackFilename;

  const blob = await response.blob();
  if (typeof window !== "undefined") {
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }

  return { ok: true, filename };
}
