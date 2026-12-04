import { z } from "zod";

const serverEnvSchema = z.object({
  NODE_ENV: z
    .enum(["development", "test", "production"])
    .default("development"),
  DATABASE_URL: z.string().min(1).optional(),
  AUTH_SECRET: z.string().min(16).optional(),
  AUTH_URL: z.string().url().optional(),
  FRONTEND_ORIGIN: z.string().url().default("http://localhost:3000"),
  INITIAL_SETUP_TOKEN: z.string().min(8).optional(),
  STORAGE_DRIVER: z.enum(["local", "s3"]).default("local"),
  STORAGE_LOCAL_ROOT: z.string().default("./storage"),
});

export type ServerEnv = z.infer<typeof serverEnvSchema>;

let cachedEnv: ServerEnv | null = null;

export function getServerEnv(): ServerEnv {
  if (cachedEnv) {
    return cachedEnv;
  }

  const parsed = serverEnvSchema.safeParse({
    NODE_ENV: process.env.NODE_ENV,
    DATABASE_URL: process.env.DATABASE_URL,
    AUTH_SECRET: process.env.AUTH_SECRET,
    AUTH_URL: process.env.AUTH_URL,
    FRONTEND_ORIGIN: process.env.FRONTEND_ORIGIN,
    INITIAL_SETUP_TOKEN: process.env.INITIAL_SETUP_TOKEN,
    STORAGE_DRIVER: process.env.STORAGE_DRIVER,
    STORAGE_LOCAL_ROOT: process.env.STORAGE_LOCAL_ROOT,
  });

  if (!parsed.success) {
    throw new Error(
      `Invalid backend environment configuration: ${parsed.error.issues
        .map((i) => `${i.path.join(".")}: ${i.message}`)
        .join("; ")}`
    );
  }

  cachedEnv = parsed.data;
  return cachedEnv;
}

export function requireDatabaseUrl(): string {
  const url = getServerEnv().DATABASE_URL;
  if (!url) {
    throw new Error(
      "DATABASE_URL is not configured. Copy backend/.env.example to backend/.env and set a valid PostgreSQL connection string."
    );
  }
  return url;
}

export function requireAuthSecret(): string {
  const env = getServerEnv();
  if (env.AUTH_SECRET) {
    return env.AUTH_SECRET;
  }
  if (env.NODE_ENV === "production") {
    throw new Error(
      "AUTH_SECRET must be configured in production environments."
    );
  }
  return "dev-only-insecure-fallback-secret-replace-in-env";
}

export function getAuthSecretForConfig(): string | undefined {
  if (process.env.NEXT_PHASE === "phase-production-build") {
    return getServerEnv().AUTH_SECRET;
  }
  return requireAuthSecret();
}
