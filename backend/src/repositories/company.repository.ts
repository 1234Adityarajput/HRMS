import { prisma } from "@/lib/db/prisma";

export async function getPrimaryCompany() {
  return prisma.company.findFirst({
    where: { isActive: true },
    orderBy: { createdAt: "asc" },
  });
}

export async function listCompanyBranches(companyId: string) {
  return prisma.branch.findMany({
    where: { companyId, isActive: true },
    orderBy: [{ isHeadquarters: "desc" }, { name: "asc" }],
    select: {
      id: true,
      name: true,
      code: true,
      city: true,
      country: true,
      isHeadquarters: true,
    },
  });
}
