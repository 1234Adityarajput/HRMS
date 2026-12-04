import { NextRequest, NextResponse } from "next/server";
import { requireApiAuth } from "@/middleware/auth-guard";
import {
  getEmployeePhotoStream,
  uploadEmployeePhoto,
} from "@/modules/employees/services/employee.service";
import { apiError, apiSuccess } from "@/utils/api-response";
import { BadRequestError } from "@/utils/errors";
import { extractRequestMetadata } from "@/utils/request";
import { uuidSchema } from "@/validators/common";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requireApiAuth();
    const { id } = await context.params;
    const validId = uuidSchema.parse(id);

    const { buffer, mimeType } = await getEmployeePhotoStream(actor, validId);
    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type": mimeType,
        "Cache-Control": "private, max-age=300",
      },
    });
  } catch (error) {
    return apiError(error);
  }
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requireApiAuth();
    const { id } = await context.params;
    const validId = uuidSchema.parse(id);
    const meta = extractRequestMetadata(request);

    const formData = await request.formData();
    const file = formData.get("file");

    if (!(file instanceof File)) {
      throw new BadRequestError("No image file uploaded under 'file' field.");
    }

    const arrayBuffer = await file.arrayBuffer();
    const result = await uploadEmployeePhoto(
      actor,
      validId,
      {
        name: file.name,
        type: file.type,
        buffer: Buffer.from(arrayBuffer),
      },
      meta
    );

    return apiSuccess(result, {
      message: "Profile photo uploaded successfully",
    });
  } catch (error) {
    return apiError(error);
  }
}
