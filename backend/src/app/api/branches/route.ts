import { requireApiAuth } from "@/middleware/auth-guard";
import {
  getPrimaryCompany,
  listCompanyBranches,
} from "@/repositories/company.repository";
import { apiError, apiSuccess } from "@/utils/api-response";

export async function GET() {
  try {
    await requireApiAuth();
    const company = await getPrimaryCompany();
    if (!company) {
      return apiSuccess([]);
    }
    const branches = await listCompanyBranches(company.id);
    return apiSuccess(branches);
  } catch (error) {
    return apiError(error);
  }
}
