import Link from "next/link";
import { Layers } from "lucide-react";
import { EmptyState } from "@/components/shared/EmptyState";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/layouts/PageHeader";

export default async function ComingSoonPage({
  searchParams,
}: {
  searchParams: Promise<{ module?: string }>;
}) {
  const resolved = await searchParams;
  const moduleName = (resolved.module ?? "Module")
    .split("-")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");

  return (
    <div className="space-y-6">
      <PageHeader
        title={moduleName}
        description="This business module is part of the sequential HRMS implementation roadmap."
        badge={<Badge variant="planned">Planned Module</Badge>}
      />

      <EmptyState
        icon={Layers}
        title={`${moduleName} is scheduled for a future implementation phase`}
        description="Per the Enterprise HRMS architecture standard, modules are delivered end-to-end with backend Prisma migrations, service logic, Zod validation, RBAC enforcement, frontend UI, and tests."
        action={
          <Button asChild variant="outline">
            <Link href="/dashboard">Return to Dashboard</Link>
          </Button>
        }
      />
    </div>
  );
}
