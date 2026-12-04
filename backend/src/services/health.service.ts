import { prisma } from "@/lib/db/prisma";
import { getServerEnv } from "@/lib/env";

export interface HealthCheckReport {
  status: "ok" | "degraded";
  timestamp: string;
  environment: string;
  service: "enterprise-hrms-backend";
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

export async function getSystemHealth(): Promise<HealthCheckReport> {
  const env = getServerEnv();
  const databaseConfigured = Boolean(env.DATABASE_URL);
  const secretConfigured = Boolean(env.AUTH_SECRET);

  let databaseConnected = false;
  let databaseError: string | undefined;

  if (databaseConfigured) {
    try {
      await prisma.$queryRaw`SELECT 1`;
      databaseConnected = true;
    } catch (error) {
      databaseError =
        error instanceof Error ? error.message : "Database ping failed";
    }
  }

  return {
    status:
      databaseConfigured && databaseConnected && secretConfigured
        ? "ok"
        : "degraded",
    timestamp: new Date().toISOString(),
    environment: env.NODE_ENV,
    service: "enterprise-hrms-backend",
    checks: {
      database: {
        configured: databaseConfigured,
        connected: databaseConnected,
        ...(databaseError ? { error: databaseError } : {}),
      },
      auth: {
        secretConfigured,
      },
    },
  };
}
