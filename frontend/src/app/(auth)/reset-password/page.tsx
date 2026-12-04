import * as React from "react";
import type { Metadata } from "next";
import { ResetPasswordForm } from "@/components/auth/ResetPasswordForm";
import { Skeleton } from "@/components/ui/skeleton";

export const metadata: Metadata = {
  title: "Reset Password",
};

export default function ResetPasswordPage() {
  return (
    <React.Suspense
      fallback={<Skeleton className="h-96 w-full max-w-md rounded-xl" />}
    >
      <ResetPasswordForm />
    </React.Suspense>
  );
}
