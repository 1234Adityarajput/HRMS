import type { ReactNode } from "react";
import { GlobalExportButtons } from "@/components/shared/GlobalExportButtons";

interface PageHeaderProps {
  title: string;
  description?: string;
  actions?: ReactNode;
}

export function PageHeader({ title, actions }: PageHeaderProps) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-4">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">{title}</h1>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <GlobalExportButtons filename={title} />
        {actions}
      </div>
    </div>
  );
}
