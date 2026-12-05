import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { requireApiPermission } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/permissions/rbac";

const updateSettingsSchema = z.object({
  name: z.string().trim().min(2).max(150).optional(),
  email: z.string().trim().email().optional().or(z.literal("")),
  phone: z.string().trim().max(40).optional().or(z.literal("")),
  website: z.string().trim().max(200).optional().or(z.literal("")),
  address: z.string().trim().max(300).optional().or(z.literal("")),
  city: z.string().trim().max(100).optional().or(z.literal("")),
  state: z.string().trim().max(100).optional().or(z.literal("")),
  country: z.string().trim().max(100).optional().or(z.literal("")),
  timezone: z.string().trim().min(2).max(100).optional(),
  currency: z.string().trim().min(2).max(10).optional(),
});

export async function GET() {
  try {
    await requireApiPermission(PERMISSIONS.SETTINGS_MANAGE);

    const [company, branchCount, departmentCount, roleCount, activeEmployees] =
      await Promise.all([
        prisma.company.findFirst({ orderBy: { createdAt: "asc" } }),
        prisma.branch.count(),
        prisma.department.count(),
        prisma.role.count(),
        prisma.employee.count({ where: { employmentStatus: "ACTIVE" } }),
      ]);

    return NextResponse.json({
      success: true,
      data: {
        company,
        stats: {
          branchCount,
          departmentCount,
          roleCount,
          activeEmployees,
        },
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to load settings";
    const status = message.toLowerCase().includes("forbidden") ? 403 : message.toLowerCase().includes("unauthorized") ? 401 : 500;
    return NextResponse.json({ success: false, error: { message } }, { status });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    await requireApiPermission(PERMISSIONS.SETTINGS_MANAGE);

    const body = await req.json();
    const parsed = updateSettingsSchema.parse(body);

    const existing = await prisma.company.findFirst({
      orderBy: { createdAt: "asc" },
    });
    if (!existing) {
      return NextResponse.json(
        { success: false, error: { message: "Company record not found" } },
        { status: 404 }
      );
    }

    const updated = await prisma.company.update({
      where: { id: existing.id },
      data: {
        ...(parsed.name !== undefined ? { name: parsed.name } : {}),
        ...(parsed.email !== undefined ? { email: parsed.email || null } : {}),
        ...(parsed.phone !== undefined ? { phone: parsed.phone || null } : {}),
        ...(parsed.website !== undefined ? { website: parsed.website || null } : {}),
        ...(parsed.address !== undefined ? { address: parsed.address || null } : {}),
        ...(parsed.city !== undefined ? { city: parsed.city || null } : {}),
        ...(parsed.state !== undefined ? { state: parsed.state || null } : {}),
        ...(parsed.country !== undefined ? { country: parsed.country || null } : {}),
        ...(parsed.timezone !== undefined ? { timezone: parsed.timezone } : {}),
        ...(parsed.currency !== undefined ? { currency: parsed.currency } : {}),
      },
    });

    return NextResponse.json({ success: true, data: { company: updated } });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to load settings";
    const status = message.toLowerCase().includes("forbidden") ? 403 : message.toLowerCase().includes("unauthorized") ? 401 : 500;
    return NextResponse.json({ success: false, error: { message } }, { status });
  }
}
