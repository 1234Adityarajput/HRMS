"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { ArrowLeft, Building2, ShieldAlert, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { initialSetupFormSchema } from "@/lib/validators";
import { bootstrapInitialAdmin } from "@/services/setup.service";

type SetupFormValues = z.infer<typeof initialSetupFormSchema>;

export interface InitialAdminSetupFormProps {
  databaseConnected: boolean;
  setupTokenConfigured: boolean;
  hasAdminAccount: boolean;
}

export function InitialAdminSetupForm({
  databaseConnected,
  setupTokenConfigured,
  hasAdminAccount,
}: InitialAdminSetupFormProps) {
  const router = useRouter();

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<SetupFormValues>({
    resolver: zodResolver(initialSetupFormSchema),
    defaultValues: {
      setupToken: "",
      companyName: "",
      companyCode: "TECHCORP",
      adminName: "",
      adminEmail: "",
      adminPassword: "",
    },
  });

  async function onSubmit(values: SetupFormValues) {
    try {
      const data = await bootstrapInitialAdmin(values);

      if (!data.success) {
        toast.error("Bootstrap failed", {
          description: data.error.message ?? "Unable to complete initial setup.",
        });
        return;
      }

      toast.success("Administrator account created", {
        description: "You can now sign in with your new admin credentials.",
      });
      router.push("/login");
    } catch {
      toast.error("Backend API unreachable", {
        description: "Ensure the HRMS backend service is running.",
      });
    }
  }

  return (
    <Card className="w-full max-w-lg border-border/90 shadow-[var(--shadow-enterprise-lg)]">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-xl">
          <Building2 className="size-5 text-primary" />
          Initial Deployment Setup
        </CardTitle>
        <CardDescription>
          Create the primary company record, RBAC permissions, and first
          Administrator account via backend API. Automatically locks once an
          admin exists.
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-4">
        {!databaseConnected && (
          <div className="flex items-start gap-2.5 rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-800 dark:text-amber-200">
            <ShieldAlert className="mt-0.5 size-4 shrink-0" />
            <div>
              <p className="font-semibold">
                Backend or PostgreSQL Not Connected
              </p>
              <p className="mt-0.5">
                Start the backend service, configure <code>DATABASE_URL</code>{" "}
                in <code>backend/.env</code>, and run{" "}
                <code>npm run db:migrate</code> inside <code>backend/</code>.
              </p>
            </div>
          </div>
        )}

        {hasAdminAccount ? (
          <div className="flex items-start gap-2.5 rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-4 text-sm text-emerald-800 dark:text-emerald-200">
            <ShieldCheck className="mt-0.5 size-5 shrink-0" />
            <div>
              <p className="font-semibold">Setup Already Completed</p>
              <p className="mt-1 text-xs">
                An Administrator account already exists in PostgreSQL. This
                bootstrap endpoint is permanently locked for security.
              </p>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
            {!setupTokenConfigured && (
              <div className="rounded-lg border border-border bg-muted/60 p-3 text-xs text-muted-foreground">
                Note: <code>INITIAL_SETUP_TOKEN</code> is not set in{" "}
                <code>backend/.env</code> yet. Set it on the backend or run{" "}
                <code>npm run setup:admin</code> inside <code>backend/</code>.
              </div>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="setupToken">Backend Setup Token</Label>
              <Input
                id="setupToken"
                type="password"
                placeholder="Matches INITIAL_SETUP_TOKEN in backend/.env"
                aria-invalid={Boolean(errors.setupToken)}
                {...register("setupToken")}
              />
              {errors.setupToken && (
                <p className="text-xs text-destructive">
                  {errors.setupToken.message}
                </p>
              )}
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="companyName">Company Name</Label>
                <Input
                  id="companyName"
                  placeholder="Acme Technologies Pvt Ltd"
                  aria-invalid={Boolean(errors.companyName)}
                  {...register("companyName")}
                />
                {errors.companyName && (
                  <p className="text-xs text-destructive">
                    {errors.companyName.message}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="companyCode">Code</Label>
                <Input
                  id="companyCode"
                  placeholder="ACME"
                  aria-invalid={Boolean(errors.companyCode)}
                  {...register("companyCode")}
                />
                {errors.companyCode && (
                  <p className="text-xs text-destructive">
                    {errors.companyCode.message}
                  </p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="adminName">Admin Full Name</Label>
                <Input
                  id="adminName"
                  placeholder="Alex Morgan"
                  aria-invalid={Boolean(errors.adminName)}
                  {...register("adminName")}
                />
                {errors.adminName && (
                  <p className="text-xs text-destructive">
                    {errors.adminName.message}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="adminEmail">Admin Work Email</Label>
                <Input
                  id="adminEmail"
                  type="email"
                  placeholder="admin@company.com"
                  aria-invalid={Boolean(errors.adminEmail)}
                  {...register("adminEmail")}
                />
                {errors.adminEmail && (
                  <p className="text-xs text-destructive">
                    {errors.adminEmail.message}
                  </p>
                )}
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="adminPassword">Admin Password</Label>
              <Input
                id="adminPassword"
                type="password"
                autoComplete="new-password"
                placeholder="Min 10 chars, upper/lower/number/symbol"
                aria-invalid={Boolean(errors.adminPassword)}
                {...register("adminPassword")}
              />
              {errors.adminPassword && (
                <p className="text-xs text-destructive">
                  {errors.adminPassword.message}
                </p>
              )}
            </div>

            <Button
              type="submit"
              className="w-full"
              disabled={isSubmitting || !databaseConnected}
            >
              {isSubmitting ? "Bootstrapping..." : "Create Initial Administrator"}
            </Button>
          </form>
        )}
      </CardContent>

      <CardFooter className="border-t border-border/70 bg-muted/30 px-6 py-4">
        <Link
          href="/login"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-primary hover:underline"
        >
          <ArrowLeft className="size-3.5" />
          Return to sign in
        </Link>
      </CardFooter>
    </Card>
  );
}
