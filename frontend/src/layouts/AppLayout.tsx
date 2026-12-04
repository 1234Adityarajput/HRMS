"use client";

import * as React from "react";
import Link from "next/link";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { AppHeader } from "@/layouts/AppHeader";
import { AppSidebar, SidebarNavList } from "@/layouts/AppSidebar";
import type { AuthenticatedUser } from "@/types/auth";

export interface AppLayoutProps {
  user: AuthenticatedUser;
  children: React.ReactNode;
}

export function AppLayout({ user, children }: AppLayoutProps) {
  const [sidebarCollapsed, setSidebarCollapsed] = React.useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = React.useState(false);

  return (
    <div className="flex min-h-screen w-full bg-background text-foreground">
      <AppSidebar
        role={user.role}
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((prev) => !prev)}
      />

      <Sheet open={mobileMenuOpen} onOpenChange={setMobileMenuOpen}>
        <SheetContent side="left" className="p-0">
          <SheetHeader className="border-b border-sidebar-border px-4 py-3.5 text-left">
            <Link
              href="/dashboard"
              onClick={() => setMobileMenuOpen(false)}
              className="flex items-center gap-2.5"
            >
              <div className="flex size-8 items-center justify-center rounded-lg bg-primary text-xs font-bold text-primary-foreground">
                HR
              </div>
              <div>
                <SheetTitle className="text-sm font-bold">
                  Enterprise HRMS
                </SheetTitle>
                <SheetDescription className="text-[11px]">
                  {user.role} Workspace
                </SheetDescription>
              </div>
            </Link>
          </SheetHeader>
          <ScrollArea className="flex-1">
            <SidebarNavList
              role={user.role}
              onNavigate={() => setMobileMenuOpen(false)}
            />
          </ScrollArea>
        </SheetContent>
      </Sheet>

      <div className="flex min-w-0 flex-1 flex-col">
        <AppHeader
          user={user}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
        />

        <main className="flex-1 p-4 sm:p-6 lg:p-8">
          <div className="mx-auto w-full max-w-7xl space-y-6">{children}</div>
        </main>
      </div>
    </div>
  );
}
