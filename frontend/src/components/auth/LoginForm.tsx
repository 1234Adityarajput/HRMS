"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { ArrowRight, Eye, EyeOff, Lock, Mail, ShieldCheck } from "lucide-react";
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
import { loginFormSchema } from "@/lib/validators";
import { signInWithCredentials } from "@/services/auth.service";

type LoginFormValues = z.input<typeof loginFormSchema>;

export function LoginForm() {
  const router = useRouter();
  const [authError, setAuthError] = React.useState<string | null>(null);
  const [showPassword, setShowPassword] = React.useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginFormSchema),
    defaultValues: { email: "", password: "", rememberMe: false },
  });

  async function onSubmit(values: LoginFormValues) {
    setAuthError(null);
    const result = await signInWithCredentials({
      email: values.email,
      password: values.password,
      rememberMe: Boolean(values.rememberMe),
    });

    if (!result.ok) {
      const msg =
        result.error ??
        "Invalid credentials, inactive account, or backend API unavailable.";
      setAuthError(msg);
      toast.error("Sign in failed", { description: msg });
      return;
    }

    toast.success("Signed in successfully");
    router.push("/dashboard");
    router.refresh();
  }

  return (
    <Card className="w-full max-w-md border-border/90 shadow-[var(--shadow-enterprise-lg)]">
      <CardHeader className="space-y-2 pb-4">
        <div className="flex items-center gap-2.5">
          <img
            src="/images/company-logo.jpg"
            alt="Black Grapes Softtech"
            className="size-10 shrink-0 rounded-full object-cover shadow-xs"
          />
          <div>
            <CardTitle className="text-xl">Enterprise HRMS</CardTitle>
            <CardDescription>
              Sign in to your corporate workspace
            </CardDescription>
          </div>
        </div>
      </CardHeader>

      <form onSubmit={handleSubmit(onSubmit)} noValidate>
        <CardContent className="space-y-4">
          {authError && (
            <div
              role="alert"
              className="rounded-lg border border-destructive/30 bg-destructive/10 px-3.5 py-2.5 text-xs font-medium text-destructive"
            >
              {authError}
            </div>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="email">Work Email</Label>
            <div className="relative">
              <Mail className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                id="email"
                type="email"
                autoComplete="email"
                placeholder="name@company.com"
                className="pl-9"
                aria-invalid={Boolean(errors.email)}
                {...register("email")}
              />
            </div>
            {errors.email && (
              <p className="text-xs text-destructive">{errors.email.message}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label htmlFor="password">Password</Label>
              <Link
                href="/change-password"
                className="text-xs font-medium text-primary hover:underline"
              >
                Change password?
              </Link>
            </div>
            <div className="relative">
              <Lock className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                id="password"
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                placeholder="Enter your password"
                className="pl-9 pr-10"
                aria-invalid={Boolean(errors.password)}
                {...register("password")}
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded p-1 text-muted-foreground hover:bg-secondary hover:text-foreground cursor-pointer"
                aria-label={showPassword ? "Hide password" : "Show password"}
              >
                {showPassword ? (
                  <EyeOff className="size-4" />
                ) : (
                  <Eye className="size-4" />
                )}
              </button>
            </div>
            {errors.password && (
              <p className="text-xs text-destructive">
                {errors.password.message}
              </p>
            )}
          </div>

          <div className="flex items-center gap-2">
            <input
              id="rememberMe"
              type="checkbox"
              className="size-4 rounded border-input accent-primary cursor-pointer"
              {...register("rememberMe")}
            />
            <Label
              htmlFor="rememberMe"
              className="text-xs font-normal text-muted-foreground cursor-pointer"
            >
              Keep me signed in for 30 days on this trusted device
            </Label>
          </div>

          <Button
            type="submit"
            className="w-full"
            size="lg"
            disabled={isSubmitting}
          >
            {isSubmitting ? "Signing in..." : "Sign in"}
            <ArrowRight className="size-4" />
          </Button>
        </CardContent>

        <CardFooter className="flex flex-col gap-3 border-t border-border/70 bg-muted/30 px-6 py-4 text-xs text-muted-foreground">
          <div className="flex items-center gap-2 text-center">
            <ShieldCheck className="size-4 shrink-0 text-primary" />
            <span>
              Authenticated against backend Auth.js RBAC &amp; audit APIs.
            </span>
          </div>
          <p className="text-center">
            Deploying for the first time?{" "}
            <Link
              href="/setup"
              className="font-semibold text-primary hover:underline"
            >
              Initialize Administrator
            </Link>
          </p>
        </CardFooter>
      </form>
    </Card>
  );
}
