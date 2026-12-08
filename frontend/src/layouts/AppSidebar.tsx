"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ArrowLeftRight,
  BarChart3,
  Briefcase,
  Building2,
  Calculator,
  CalendarCheck,
  CalendarDays,
  CalendarOff,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  Clock,
  FileText,
  FolderKanban,
  GitFork,
  Landmark,
  Laptop,
  LayoutDashboard,
  Megaphone,
  Network,
  Receipt,
  ScrollText,
  Settings,
  ShieldCheck,
  Timer,
  TrendingUp,
  UserCircle,
  UserMinus,
  UserPlus,
  Users,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { getNavigationForRole } from "@/lib/navigation";
import { cn } from "@/lib/utils";
import type { SystemRole } from "@/types/auth";
import type { NavItemConfig } from "@/types/navigation";

const ICON_MAP: Record<string, LucideIcon> = {
  LayoutDashboard,
  Users,
  Building2,
  Briefcase,
  GitFork,
  ShieldCheck,
  ScrollText,
  UserPlus,
  ClipboardCheck,
  UserMinus,
  Clock,
  CalendarOff,
  Wallet,
  Receipt,
  FolderKanban,
  Timer,
  TrendingUp,
  Laptop,
  FileText,
  Megaphone,
  CalendarDays,
  ArrowLeftRight,
  BarChart3,
  Settings,
  CalendarCheck,
  CheckSquare,
  UserCircle,
  Calculator,
  Landmark,
  Network,
};

function NavIcon({ name }: { name: string }) {
  const Icon = ICON_MAP[name] ?? LayoutDashboard;
  return <Icon className="size-4 shrink-0" />;
}

export interface SidebarNavListProps {
  role: SystemRole;
  collapsed?: boolean;
  onNavigate?: () => void;
}

export function SidebarNavList({
  role,
  collapsed = false,
  onNavigate,
}: SidebarNavListProps) {
  const pathname = usePathname();
  const groups = getNavigationForRole(role);

  const renderItem = (item: NavItemConfig) => {
    const isActive =
      pathname === item.href ||
      (item.href !== "/dashboard" &&
        !item.href.startsWith("/coming-soon") &&
        pathname.startsWith(item.href + "/"));
    const isPlanned = item.status === "planned";

    const content = (
      <div
        className={cn(
          "flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm font-medium transition-colors",
          collapsed && "justify-center px-2",
          isActive &&
            "bg-sidebar-accent text-sidebar-accent-foreground shadow-2xs",
          !isActive &&
            !isPlanned &&
            "text-muted-foreground hover:bg-secondary hover:text-foreground",
          isPlanned &&
            "cursor-not-allowed text-muted-foreground/70 hover:bg-muted/50"
        )}
      >
        <NavIcon name={item.icon} />
        {!collapsed && (
          <>
            <span className="truncate flex-1 text-left">{item.label}</span>
            {isPlanned && (
              <Badge
                variant="planned"
                className="px-1.5 py-0 text-[10px] font-medium"
              >
                {item.badge ?? "Planned"}
              </Badge>
            )}
          </>
        )}
      </div>
    );

    if (isPlanned) {
      return (
        <Tooltip key={item.id}>
          <TooltipTrigger asChild>
            <span
              aria-disabled="true"
              className="block w-full select-none"
              tabIndex={0}
            >
              {content}
            </span>
          </TooltipTrigger>
          <TooltipContent side="right">
            {item.label} — Scheduled for upcoming module phase
          </TooltipContent>
        </Tooltip>
      );
    }

    if (collapsed) {
      return (
        <Tooltip key={item.id}>
          <TooltipTrigger asChild>
            <Link href={item.href} onClick={onNavigate} className="block">
              {content}
            </Link>
          </TooltipTrigger>
          <TooltipContent side="right">{item.label}</TooltipContent>
        </Tooltip>
      );
    }

    return (
      <Link key={item.id} href={item.href} onClick={onNavigate} className="block">
        {content}
      </Link>
    );
  };

  return (
    <TooltipProvider delayDuration={120}>
      <nav aria-label="Primary navigation" className="space-y-5 px-3 py-4">
        {groups.map((group) => (
          <div key={group.label} className="space-y-1">
            {!collapsed && (
              <p className="px-2.5 pb-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground/80">
                {group.label}
              </p>
            )}
            <div className="space-y-0.5">{group.items.map(renderItem)}</div>
          </div>
        ))}
      </nav>
    </TooltipProvider>
  );
}

export interface AppSidebarProps {
  role: SystemRole;
  collapsed: boolean;
  onToggleCollapse: () => void;
}

export function AppSidebar({
  role,
  collapsed,
  onToggleCollapse,
}: AppSidebarProps) {
  return (
    <aside
      className={cn(
        "hidden lg:flex lg:flex-col lg:shrink-0 border-r border-sidebar-border bg-sidebar transition-[width] duration-200 ease-in-out",
        collapsed ? "w-[72px]" : "w-64"
      )}
    >
      <div
        className={cn(
          "flex h-16 items-center border-b border-sidebar-border px-4",
          collapsed ? "justify-center" : "justify-between"
        )}
      >
        <Link
          href="/dashboard"
          className="flex items-center gap-2.5 overflow-hidden"
        >
          <img
            src="/images/company-logo.jpg"
            alt="Black Grapes Softtech"
            className="size-9 shrink-0 rounded-full object-cover shadow-xs"
          />
          {!collapsed && (
            <div className="min-w-0">
              <p className="truncate text-sm font-bold tracking-tight text-foreground">
                Enterprise HRMS
              </p>
              <p className="truncate text-[11px] text-muted-foreground">
                People Operations
              </p>
            </div>
          )}
        </Link>

        {!collapsed && (
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            onClick={onToggleCollapse}
            aria-label="Collapse sidebar"
            className="text-muted-foreground"
          >
            <ChevronLeft className="size-4" />
          </Button>
        )}
      </div>

      {collapsed && (
        <div className="flex justify-center border-b border-sidebar-border py-2">
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            onClick={onToggleCollapse}
            aria-label="Expand sidebar"
            className="text-muted-foreground"
          >
            <ChevronRight className="size-4" />
          </Button>
        </div>
      )}

      <ScrollArea className="flex-1">
        <SidebarNavList role={role} collapsed={collapsed} />
      </ScrollArea>

      <div className="border-t border-sidebar-border p-3">
        {!collapsed ? (
          <div className="rounded-lg bg-muted/60 px-3 py-2 text-[11px] text-muted-foreground">
            <p className="font-semibold text-foreground">Foundation v0.1</p>
            <p className="mt-0.5">Slate &amp; Indigo Enterprise</p>
          </div>
        ) : (
          <div className="flex justify-center">
            <span className="text-[10px] font-semibold text-muted-foreground">
              v0.1
            </span>
          </div>
        )}
      </div>
    </aside>
  );
}
