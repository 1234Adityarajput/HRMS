"use client";

import * as React from "react";
import { ScrollText } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { DataTable, type DataTableColumn } from "@/components/shared/DataTable";
import { ErrorState } from "@/components/shared/ErrorState";
import { FilterBar } from "@/components/shared/FilterBar";
import { useDebounce } from "@/hooks/use-debounce";
import { PageHeader } from "@/layouts/PageHeader";
import { fetchAuditLogs } from "@/services/hrms.service";
import type { ApiPaginationMeta } from "@/types/api";
import type { AuditLogItem } from "@/types/hrms";

export function AuditLogsWorkspace() {
  const [logs, setLogs] = React.useState<AuditLogItem[]>([]);
  const [pagination, setPagination] = React.useState<ApiPaginationMeta>();
  const [search, setSearch] = React.useState("");
  const debouncedSearch = useDebounce(search, 300);
  const [action, setAction] = React.useState("");
  const [page, setPage] = React.useState(1);
  const [isLoading, setIsLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [reloadKey, setReloadKey] = React.useState(0);

  const loadLogs = React.useCallback(() => {
    setIsLoading(true);
    setError(null);
    setReloadKey((k) => k + 1);
  }, []);

  React.useEffect(() => {
    let cancelled = false;
    async function run() {
      try {
        const res = await fetchAuditLogs({
          page,
          pageSize: 20,
          search: debouncedSearch || undefined,
          action: action || undefined,
        });
        if (cancelled) return;
        if (!res.success) {
          setError(res.error.message);
        } else {
          setLogs(res.data);
          setPagination(res.meta?.pagination as ApiPaginationMeta | undefined);
        }
      } catch {
        if (!cancelled) setError("Failed to load audit logs.");
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    }
    void run();
    return () => {
      cancelled = true;
    };
  }, [page, debouncedSearch, action, reloadKey]);

  const columns: DataTableColumn<AuditLogItem>[] = [
    {
      key: "timestamp",
      header: "Timestamp",
      cell: (item) => (
        <span className="whitespace-nowrap text-xs text-muted-foreground">
          {new Date(item.createdAt).toLocaleString()}
        </span>
      ),
    },
    {
      key: "actor",
      header: "Actor",
      cell: (item) => (
        <div>
          <p className="text-sm font-medium text-foreground">
            {item.actorEmail ?? "System"}
          </p>
          {item.actorRole && (
            <Badge variant="secondary" className="text-[10px]">
              {item.actorRole}
            </Badge>
          )}
        </div>
      ),
    },
    {
      key: "action",
      header: "Action",
      cell: (item) => <Badge variant="default">{item.action}</Badge>,
    },
    {
      key: "entity",
      header: "Entity",
      cell: (item) => (
        <span className="font-mono text-xs text-foreground">
          {item.entityType}
        </span>
      ),
    },
    {
      key: "summary",
      header: "Summary",
      cell: (item) => (
        <p className="max-w-md text-sm text-foreground">{item.summary}</p>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Security & Compliance Audit Logs"
        description="Immutable activity trail for authentication, HR mutations, and RBAC changes"
        badge={
          <Badge variant="default">
            <ScrollText className="size-3" />
            {pagination?.totalItems ?? logs.length} Events
          </Badge>
        }
      />

      <FilterBar
        search={search}
        onSearchChange={(v) => {
          setSearch(v);
          setPage(1);
        }}
        searchPlaceholder="Search actor email, entity, or summary..."
        hasActiveFilters={Boolean(search || action)}
        onReset={() => {
          setSearch("");
          setAction("");
          setPage(1);
        }}
      >
        <select
          aria-label="Filter by audit action"
          value={action}
          onChange={(e) => {
            setAction(e.target.value);
            setPage(1);
          }}
          className="h-9 rounded-lg border border-input bg-card px-2.5 text-xs text-foreground outline-none"
        >
          <option value="">All Actions</option>
          <option value="LOGIN_SUCCESS">LOGIN_SUCCESS</option>
          <option value="LOGIN_FAILURE">LOGIN_FAILURE</option>
          <option value="LOGOUT">LOGOUT</option>
          <option value="CREATE">CREATE</option>
          <option value="UPDATE">UPDATE</option>
          <option value="ACTIVATE">ACTIVATE</option>
          <option value="DEACTIVATE">DEACTIVATE</option>
          <option value="MANAGER_ASSIGN">MANAGER_ASSIGN</option>
          <option value="PERMISSION_CHANGE">PERMISSION_CHANGE</option>
          <option value="SYSTEM_BOOTSTRAP">SYSTEM_BOOTSTRAP</option>
        </select>
      </FilterBar>

      {error ? (
        <ErrorState
          title="Unable to load audit logs"
          description={error}
          onRetry={() => void loadLogs()}
        />
      ) : (
        <DataTable
          columns={columns}
          data={logs}
          keyExtractor={(l) => l.id}
          isLoading={isLoading}
          pagination={pagination}
          onPageChange={setPage}
          emptyTitle="No audit events found"
          emptyDescription="Events will appear as users sign in and manage records."
        />
      )}
    </div>
  );
}
