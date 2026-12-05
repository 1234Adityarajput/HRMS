"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { formatDistanceToNow } from "date-fns";
import { Bell, CheckCheck, Clock, CalendarCheck, CheckCircle2, AlertCircle, Wallet, GitFork } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  fetchNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from "@/services/hrms.service";
import type { NotificationItem, NotificationType } from "@/types/hrms";

function NotificationIcon({ type }: { type: NotificationType }) {
  switch (type) {
    case "ATTENDANCE_CHECK_IN":
    case "ATTENDANCE_CHECK_OUT":
      return <Clock className="h-3.5 w-3.5 text-primary" />;
    case "REGULARIZATION_APPROVED":
    case "OVERTIME_APPROVED":
    case "LEAVE_APPROVED":
    case "LEAVE_CANCELLATION_APPROVED":
    case "PAYROLL_APPROVED":
    case "PAYROLL_FINALIZED":
    case "PAYROLL_PAID":
    case "ORG_TRANSFER_APPROVED":
      return <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />;
    case "REGULARIZATION_REJECTED":
    case "OVERTIME_REJECTED":
    case "LEAVE_REJECTED":
    case "LEAVE_CANCELLATION_REJECTED":
    case "PAYROLL_REJECTED":
    case "ORG_TRANSFER_REJECTED":
      return <AlertCircle className="h-3.5 w-3.5 text-destructive" />;
    case "ORG_TRANSFER_REQUESTED":
    case "TEAM_ASSIGNED":
      return <GitFork className="h-3.5 w-3.5 text-indigo-600" />;
    case "PAYSLIP_AVAILABLE":
    case "PAYROLL_APPROVAL_REQUIRED":
    case "ADVANCE_DECISION":
    case "LOAN_DECISION":
      return <Wallet className="h-3.5 w-3.5 text-primary" />;
    case "SHIFT_ASSIGNED":
    case "LEAVE_SUBMITTED":
    case "LEAVE_CANCELLATION_REQUESTED":
    case "LEAVE_BALANCE_ADJUSTED":
    case "LEAVE_UPCOMING":
      return <CalendarCheck className="h-3.5 w-3.5 text-indigo-600" />;
    default:
      return <Bell className="h-3.5 w-3.5 text-muted-foreground" />;
  }
}

export function NotificationDropdown() {
  const router = useRouter();
  const [items, setItems] = React.useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = React.useState(0);
  const [isMarkingAll, setIsMarkingAll] = React.useState(false);
  const [reloadKey, setReloadKey] = React.useState(0);

  React.useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const res = await fetchNotifications();
        if (!cancelled && res.success && res.data) {
          setItems(res.data.items);
          setUnreadCount(res.data.unreadCount);
        }
      } catch {
        // Silent fallback on transient polling error
      }
    }
    void load();

    const timer = window.setInterval(() => {
      void load();
    }, 60_000);

    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [reloadKey]);

  async function handleItemClick(item: NotificationItem) {
    if (!item.isRead) {
      try {
        const res = await markNotificationRead(item.id);
        if (res.success && res.data) {
          setItems(res.data.items);
          setUnreadCount(res.data.unreadCount);
        }
      } catch {
        // Ignore error on optimistic read
      }
    }
    if (item.linkUrl) {
      router.push(item.linkUrl);
    }
  }

  async function handleMarkAllRead() {
    setIsMarkingAll(true);
    try {
      const res = await markAllNotificationsRead();
      if (res.success && res.data) {
        setItems(res.data.items);
        setUnreadCount(res.data.unreadCount);
      }
    } finally {
      setIsMarkingAll(false);
    }
  }

  return (
    <DropdownMenu
      onOpenChange={(open) => {
        if (open) setReloadKey((k) => k + 1);
      }}
    >
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="relative h-9 w-9 text-muted-foreground hover:text-foreground"
          aria-label="Notifications"
        >
          <Bell className="h-4 w-4" />
          {unreadCount > 0 ? (
            <span className="absolute right-1.5 top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-semibold leading-none text-primary-foreground">
              {unreadCount > 9 ? "9+" : unreadCount}
            </span>
          ) : null}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-88 p-0">
        <div className="flex items-center justify-between px-3 py-2.5">
          <div>
            <DropdownMenuLabel className="p-0 text-sm font-semibold">
              Notifications
            </DropdownMenuLabel>
            <p className="text-[11px] text-muted-foreground">
              {unreadCount > 0
                ? `${unreadCount} unread alert${unreadCount > 1 ? "s" : ""}`
                : "All caught up"}
            </p>
          </div>
          {unreadCount > 0 ? (
            <Button
              variant="ghost"
              size="sm"
              className="h-7 gap-1 px-2 text-xs text-primary"
              disabled={isMarkingAll}
              onClick={handleMarkAllRead}
            >
              <CheckCheck className="h-3.5 w-3.5" />
              Mark all read
            </Button>
          ) : null}
        </div>
        <DropdownMenuSeparator className="m-0" />
        <div className="max-h-80 overflow-y-auto py-1">
          {items.length === 0 ? (
            <div className="px-4 py-8 text-center text-xs text-muted-foreground">
              No notifications yet. Attendance punches, shift updates, and approvals will appear here.
            </div>
          ) : (
            items.map((item) => (
              <DropdownMenuItem
                key={item.id}
                onClick={() => void handleItemClick(item)}
                className="flex cursor-pointer items-start gap-2.5 rounded-none px-3 py-2.5 focus:bg-muted/60"
              >
                <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-muted">
                  <NotificationIcon type={item.type} />
                </div>
                <div className="min-w-0 flex-1 space-y-0.5">
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`truncate text-xs ${
                        item.isRead
                          ? "font-medium text-foreground/85"
                          : "font-semibold text-foreground"
                      }`}
                    >
                      {item.title}
                    </span>
                    {!item.isRead ? (
                      <span className="h-2 w-2 shrink-0 rounded-full bg-primary" />
                    ) : null}
                  </div>
                  <p className="line-clamp-2 text-[11px] leading-snug text-muted-foreground">
                    {item.message}
                  </p>
                  <p className="text-[10px] text-muted-foreground/75">
                    {formatDistanceToNow(new Date(item.createdAt), {
                      addSuffix: true,
                    })}
                  </p>
                </div>
              </DropdownMenuItem>
            ))
          )}
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
