import * as React from "react";
import { ThemeToggle } from "@/layouts/ThemeToggle";

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center bg-gradient-to-br from-slate-50 via-background to-indigo-50/60 px-4 py-10 dark:from-slate-950 dark:via-background dark:to-indigo-950/30">
      <div className="absolute top-4 right-4">
        <ThemeToggle />
      </div>
      {children}
    </div>
  );
}
