"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronRight, Menu } from "lucide-react";
import { Button } from "@/components/ui/button";
import { NotificationDropdown } from "@/layouts/NotificationDropdown";
import { ThemeToggle } from "@/layouts/ThemeToggle";
import { UserProfileDropdown } from "@/layouts/UserProfileDropdown";
import type { AuthenticatedUser } from "@/types/auth";

export interface AppHeaderProps {
  user: AuthenticatedUser;
  onOpenMobileMenu: () => void;
}

function formatSegment(segment: string): string {
  return segment
    .split("-")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

export function AppHeader({ user, onOpenMobileMenu }: AppHeaderProps) {
  const pathname = usePathname();
  const segments = pathname.split("/").filter(Boolean);

  return (
    <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center justify-between gap-4 border-b border-border bg-card/85 px-4 backdrop-blur-md sm:px-6">
      <div className="flex items-center gap-3 min-w-0">
        <Button
          type="button"
          variant="ghost"
          size="icon"
          onClick={onOpenMobileMenu}
          className="lg:hidden"
          aria-label="Open navigation menu"
        >
          <Menu className="size-5" />
        </Button>

        <nav
          aria-label="Breadcrumb"
          className="flex items-center gap-1.5 text-sm min-w-0"
        >
          <Link
            href="/dashboard"
            className="hidden text-muted-foreground transition-colors hover:text-foreground sm:inline"
          >
            Workspace
          </Link>
          {segments.map((segment, index) => {
            const href = "/" + segments.slice(0, index + 1).join("/");
            const isLast = index === segments.length - 1;
            return (
              <React.Fragment key={href}>
                <ChevronRight className="hidden size-3.5 text-muted-foreground/70 sm:inline" />
                {isLast ? (
                  <span className="truncate font-semibold text-foreground">
                    {formatSegment(segment)}
                  </span>
                ) : (
                  <Link
                    href={href}
                    className="truncate text-muted-foreground transition-colors hover:text-foreground"
                  >
                    {formatSegment(segment)}
                  </Link>
                )}
              </React.Fragment>
            );
          })}
        </nav>
      </div>

      <div className="flex items-center gap-1.5 sm:gap-2">
        <ThemeToggle />
        <NotificationDropdown />
        <div className="mx-1 hidden h-5 w-px bg-border sm:block" />
        <UserProfileDropdown user={user} />
      </div>
    </header>
  );
}
