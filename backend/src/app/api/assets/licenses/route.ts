import { NextRequest } from "next/server";
import { requireApiPermission } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/permissions/rbac";
import { apiSuccess, apiError } from "@/utils/api-response";
import { createLicenseSchema } from "@/modules/assets/schemas/asset.schema";
import {
  createLicense,
  listLicenses,
} from "@/modules/assets/services/asset.service";

export async function GET() {
  try {
    await requireApiPermission(PERMISSIONS.ASSET_READ);
    const data = await listLicenses();
    return apiSuccess(data);
  } catch (error) {
    return apiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    await requireApiPermission(PERMISSIONS.ASSET_MANAGE);
    const body = await request.json();
    const parsed = createLicenseSchema.parse(body);
    const license = await createLicense(parsed);
    return apiSuccess(license, { status: 201 });
  } catch (error) {
    return apiError(error);
  }
}
