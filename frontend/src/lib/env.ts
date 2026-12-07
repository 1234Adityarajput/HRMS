export function getPublicBackendUrl(): string {
  if (typeof window !== "undefined") {
    return "";
  }
  return (
    process.env.NEXT_PUBLIC_BACKEND_API_URL?.replace(/\/+$/, "") ||
    "http://localhost:3001"
  );
}

export function getInternalBackendUrl(): string {
  return (
    process.env.BACKEND_INTERNAL_URL?.replace(/\/+$/, "") ??
    getPublicBackendUrl()
  );
}

export function getAppName(): string {
  return process.env.NEXT_PUBLIC_APP_NAME ?? "Enterprise HRMS";
}
