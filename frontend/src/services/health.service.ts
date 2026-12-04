import { apiRequest } from "@/services/http-client";

export interface BackendHealthStatus {
  status: "ok" | "degraded";
  timestamp: string;
  environment: string;
  service: string;
  checks: {
    database: {
      configured: boolean;
      connected: boolean;
      error?: string;
    };
    auth: {
      secretConfigured: boolean;
    };
  };
}

export async function getBackendHealth() {
  return apiRequest<BackendHealthStatus>("/api/health", { method: "GET" });
}
