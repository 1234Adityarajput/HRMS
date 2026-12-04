import * as React from "react";
import type { LucideIcon } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";

export interface DashboardCardProps {
  title: string;
  value: string | number;
  subtitle?: string;
  trend?: {
    value: string;
    direction: "up" | "down" | "neutral";
  };
  icon?: LucideIcon;
  iconTone?: "indigo" | "emerald" | "amber" | "sky" | "slate";
  badge?: React.ReactNode;
  className?: string;
}

const ICON_TONE_CLASSES: Record<
  NonNullable<DashboardCardProps["iconTone"]>,
  string
> = {
  indigo:
    "bg-indigo-50 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-400",
  emerald:
    "bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400",
  amber:
    "bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-400",
  sky: "bg-sky-50 text-sky-600 dark:bg-sky-500/15 dark:text-sky-400",
  slate: "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300",
};

const TREND_CLASSES = {
  up: "text-emerald-600 dark:text-emerald-400",
  down: "text-rose-600 dark:text-rose-400",
  neutral: "text-muted-foreground",
};

export function DashboardCard({
  title,
  value,
  subtitle,
  trend,
  icon: Icon,
  iconTone = "indigo",
  badge,
  className,
}: DashboardCardProps) {
  return (
    <Card
      className={cn(
        "group relative overflow-hidden transition-all duration-200 hover:border-primary/30 hover:shadow-[var(--shadow-enterprise-md)]",
        className
      )}
    >
      <CardContent className="p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2">
              <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                {title}
              </p>
              {badge}
            </div>
            <p className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
              {value}
            </p>
          </div>

          {Icon && (
            <div
              className={cn(
                "flex size-10 shrink-0 items-center justify-center rounded-xl transition-transform duration-200 group-hover:scale-105",
                ICON_TONE_CLASSES[iconTone]
              )}
            >
              <Icon className="size-5" />
            </div>
          )}
        </div>

        {(subtitle || trend) && (
          <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
            {trend && (
              <span className={cn("font-semibold", TREND_CLASSES[trend.direction])}>
                {trend.value}
              </span>
            )}
            {subtitle && <span className="text-muted-foreground">{subtitle}</span>}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
