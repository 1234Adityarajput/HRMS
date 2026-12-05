import { apiSuccess, apiError } from "@/utils/api-response";
import { listJobOpenings } from "@/modules/recruitment/services/recruitment.service";

export async function GET() {
  try {
    const jobs = await listJobOpenings(true);
    return apiSuccess(jobs);
  } catch (error) {
    return apiError(error);
  }
}
