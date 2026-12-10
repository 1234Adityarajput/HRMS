import { prisma } from "@/lib/db/prisma";
import { requireApiAuth } from "@/middleware/auth-guard";
import { apiError, apiSuccess } from "@/utils/api-response";
import { ForbiddenError } from "@/utils/errors";

export async function GET() {
  try {
    const actor = await requireApiAuth();
    if (actor.role !== "SUPER_ADMIN") {
      throw new ForbiddenError(
        "Only Super Admin can view system user credentials and roles."
      );
    }

    const users = await prisma.user.findMany({
      orderBy: [{ createdAt: "asc" }],
      select: {
        id: true,
        email: true,
        name: true,
        status: true,
        mustChangePassword: true,
        lastLoginAt: true,
        passwordChangedAt: true,
        createdAt: true,
        role: {
          select: {
            code: true,
            name: true,
          },
        },
        employee: {
          select: {
            id: true,
            employeeCode: true,
            firstName: true,
            lastName: true,
            department: { select: { name: true } },
            designation: { select: { title: true } },
          },
        },
      },
    });

    return apiSuccess(users);
  } catch (error) {
    return apiError(error);
  }
}
