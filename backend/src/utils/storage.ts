import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { getServerEnv } from "@/lib/env";
import { BadRequestError, NotFoundError } from "@/utils/errors";

export interface StoredFileDescriptor {
  storageKey: string;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  checksumSha256: string;
}

export interface StorageProvider {
  put(params: {
    namespace: string;
    originalName: string;
    mimeType: string;
    content: Buffer;
  }): Promise<StoredFileDescriptor>;
  get(storageKey: string): Promise<Buffer>;
  delete(storageKey: string): Promise<void>;
}

const ALLOWED_MIME_TYPES = new Set([
  "application/pdf",
  "image/png",
  "image/jpeg",
  "image/webp",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "text/csv",
]);

const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024;

function sanitizeSegment(input: string): string {
  return input.replace(/[^a-zA-Z0-9._-]/g, "_");
}

class LocalPrivateStorageProvider implements StorageProvider {
  private readonly rootDir: string;

  constructor(rootDir: string) {
    this.rootDir = path.resolve(process.cwd(), rootDir);
  }

  private resolveSafePath(storageKey: string): string {
    const normalized = path
      .normalize(storageKey)
      .replace(/^(\.\.(\/|\\|$))+/, "");
    const target = path.resolve(this.rootDir, normalized);
    if (!target.startsWith(this.rootDir + path.sep)) {
      throw new BadRequestError("Invalid storage key path");
    }
    return target;
  }

  async put(params: {
    namespace: string;
    originalName: string;
    mimeType: string;
    content: Buffer;
  }): Promise<StoredFileDescriptor> {
    if (!ALLOWED_MIME_TYPES.has(params.mimeType)) {
      throw new BadRequestError("Unsupported file type");
    }
    if (
      params.content.byteLength === 0 ||
      params.content.byteLength > MAX_FILE_SIZE_BYTES
    ) {
      throw new BadRequestError("File size must be between 1 byte and 10 MB");
    }

    const safeNs = sanitizeSegment(params.namespace);
    const ext = path.extname(params.originalName).slice(0, 12);
    const safeExt = ext ? sanitizeSegment(ext) : "";
    const uniqueName = `${crypto.randomUUID()}${safeExt}`;
    const storageKey = path.posix.join(safeNs, uniqueName);
    const absolutePath = this.resolveSafePath(storageKey);

    await fs.mkdir(path.dirname(absolutePath), { recursive: true });
    await fs.writeFile(absolutePath, params.content);

    const checksumSha256 = crypto
      .createHash("sha256")
      .update(params.content)
      .digest("hex");

    return {
      storageKey,
      originalName: params.originalName,
      mimeType: params.mimeType,
      sizeBytes: params.content.byteLength,
      checksumSha256,
    };
  }

  async get(storageKey: string): Promise<Buffer> {
    const absolutePath = this.resolveSafePath(storageKey);
    try {
      return await fs.readFile(absolutePath);
    } catch {
      throw new NotFoundError("Stored file not found");
    }
  }

  async delete(storageKey: string): Promise<void> {
    const absolutePath = this.resolveSafePath(storageKey);
    try {
      await fs.unlink(absolutePath);
    } catch {
      // Idempotent delete
    }
  }
}

export function getPrivateStorage(): StorageProvider {
  const env = getServerEnv();
  if (env.STORAGE_DRIVER === "s3") {
    throw new Error(
      "S3 storage driver adapter is not yet configured. Implement S3StorageProvider when cloud storage credentials are provisioned."
    );
  }
  return new LocalPrivateStorageProvider(env.STORAGE_LOCAL_ROOT);
}
