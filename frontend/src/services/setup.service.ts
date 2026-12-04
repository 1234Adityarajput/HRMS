import { apiRequest } from "@/services/http-client";

export interface SetupStatusResponse {
  databaseConnected: boolean;
  setupTokenConfigured: boolean;
  hasAdminAccount: boolean;
}

export interface BootstrapAdminRequest {
  setupToken: string;
  companyName: string;
  companyCode: string;
  adminName: string;
  adminEmail: string;
  adminPassword: string;
}

export interface BootstrapAdminResponse {
  companyId: string;
  companyName: string;
  adminUser: {
    id: string;
    email: string;
    name: string;
    status: string;
    createdAt: string;
  };
}

export async function getSetupStatus(): Promise<SetupStatusResponse> {
  try {
    const res = await apiRequest<SetupStatusResponse>("/api/setup/admin", {
      method: "GET",
    });
    if (!res.success) {
      return {
        databaseConnected: false,
        setupTokenConfigured: false,
        hasAdminAccount: false,
      };
    }
    return res.data;
  } catch {
    return {
      databaseConnected: false,
      setupTokenConfigured: false,
      hasAdminAccount: false,
    };
  }
}

export async function bootstrapInitialAdmin(payload: BootstrapAdminRequest) {
  return apiRequest<BootstrapAdminResponse>("/api/setup/admin", {
    method: "POST",
    body: payload,
  });
}
