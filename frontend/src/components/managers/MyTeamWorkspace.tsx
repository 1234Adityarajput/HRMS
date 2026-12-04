"use client";

import * as React from "react";
import Link from "next/link";
import { Eye, Users } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DataTable, type DataTableColumn } from "@/components/shared/DataTable";
import { ErrorState } from "@/components/shared/ErrorState";
import { FilterBar } from "@/components/shared/FilterBar";
import { PageHeader } from "@/layouts/PageHeader";
import { fetchManagerTeam } from "@/services/hrms.service";
import type { ManagerAssignmentItem } from "@/types/hrms";

export function MyTeamWorkspace() {
  const [assignments, setAssignments] = React.useState<ManagerAssignmentItem[]>(
    []
  );
  const [search, setSearch] = React.useState("");
  const [isLoading, setIsLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [reloadKey, setReloadKey] = React.useState(0);

  const loadTeam = React.useCallback(() => {
    setIsLoading(true);
    setError(null);
    setReloadKey((k) => k + 1);
  }, []);

  React.useEffect(() => {
    let cancelled = false;
    async function run() {
      try {
        const res = await fetchManagerTeam();
        if (cancelled) return;
        if (!res.success) {
          setError(res.error.message);
        } else {
          setAssignments(res.data);
        }
      } catch {
        if (!cancelled) setError("Failed to load assigned team members.");
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    }
    void run();
    return () => {
      cancelled = true;
    };
  }, [reloadKey]);

  const filtered = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return assignments;
    return assignments.filter(
      (a) =>
        `${a.employee.firstName} ${a.employee.lastName}`
          .toLowerCase()
          .includes(q) ||
        a.employee.employeeCode.toLowerCase().includes(q) ||
        a.employee.workEmail.toLowerCase().includes(q)
    );
  }, [assignments, search]);

  const columns: DataTableColumn<ManagerAssignmentItem>[] = [
    {
      key: "member",
      header: "Team Member",
      cell: (item) => (
        <div>
          <Link
            href={`/employees/${item.employee.id}`}
            className="font-semibold text-foreground hover:text-primary hover:underline"
          >
            {item.employee.firstName} {item.employee.lastName}
          </Link>
          <p className="text-xs text-muted-foreground">
            {item.employee.employeeCode} · {item.employee.workEmail}
          </p>
        </div>
      ),
    },
    {
      key: "role",
      header: "Department & Designation",
      cell: (item) => (
        <div>
          <p className="text-sm font-medium text-foreground">
            {item.employee.department?.name ?? "Unassigned"}
          </p>
          <p className="text-xs text-muted-foreground">
            {item.employee.designation?.title ?? "No designation"}
          </p>
        </div>
      ),
    },
    {
      key: "reportingType",
      header: "Reporting Line",
      cell: (item) => (
        <Badge variant="default">
          {item.reportingType.replace("_", " ")}
        </Badge>
      ),
    },
    {
      key: "status",
      header: "Status",
      cell: (item) => (
        <Badge variant={item.employee.isActive ? "success" : "secondary"}>
          {item.employee.employmentStatus.replace("_", " ")}
        </Badge>
      ),
    },
    {
      key: "actions",
      header: "Profile",
      className: "text-right",
      cell: (item) => (
        <Button asChild variant="outline" size="sm">
          <Link href={`/employees/${item.employee.id}`}>
            <Eye className="size-3.5" />
            View Profile
          </Link>
        </Button>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="My Team"
        description="Employees directly or dotted-line assigned to report to you"
        badge={
          <Badge variant="default">
            <Users className="size-3" />
            {assignments.length} Assigned
          </Badge>
        }
      />

      <FilterBar
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search assigned team members..."
        hasActiveFilters={Boolean(search)}
        onReset={() => setSearch("")}
      />

      {error ? (
        <ErrorState
          title="Unable to load your team"
          description={error}
          onRetry={() => void loadTeam()}
        />
      ) : (
        <DataTable
          columns={columns}
          data={filtered}
          keyExtractor={(a) => a.id}
          isLoading={isLoading}
          emptyTitle="No team members assigned"
          emptyDescription="Once an administrator assigns employees to report to you, they will appear here."
        />
      )}
    </div>
  );
}
