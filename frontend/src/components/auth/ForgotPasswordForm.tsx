"use client";

import * as React from "react";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { ArrowLeft, Mail } from "lucide-react";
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
import { forgotPasswordFormSchema } from "@/lib/validators";
import { requestPasswordReset } from "@/services/auth.service";

type FormValues = z.infer<typeof forgotPasswordFormSchema>;

export function ForgotPasswordForm() {
  const [submitted, setSubmitted] = React.useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(forgotPasswordFormSchema),
    defaultValues: { email: "" },
  });

  async function onSubmit(values: FormValues) {
    try {
      const data = await requestPasswordReset(values.email);

      if (!data.success) {
        toast.error("Unable to process request", {
          description: data.error.message ?? "Please try again later.",
        });
        return;
      }

      setSubmitted(true);
      toast.success("Password reset request submitted");
    } catch {
      toast.error("Backend API unreachable", {
        description: "Ensure the HRMS backend service is running.",
      });
    }
  }

  return (
    <Card className="w-full max-w-md border-border/90 shadow-[var(--shadow-enterprise-lg)]">
      <CardHeader>
        <CardTitle className="text-xl">Reset your password</CardTitle>
        <CardDescription>
          Enter your corporate email to receive a secure password reset token.
        </CardDescription>
      </CardHeader>

      <form onSubmit={handleSubmit(onSubmit)} noValidate>
        <CardContent className="space-y-4">
          {submitted ? (
            <div className="rounded-lg border border-emerald-500/25 bg-emerald-500/10 p-4 text-sm text-emerald-800 dark:text-emerald-200">
              If an active account exists for that email address, reset
              instructions have been generated and logged securely.
            </div>
          ) : (
            <>
              <div className="space-y-1.5">
                <Label htmlFor="reset-email">Work Email</Label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    id="reset-email"
                    type="email"
                    placeholder="name@company.com"
                    className="pl-9"
                    aria-invalid={Boolean(errors.email)}
                    {...register("email")}
                  />
                </div>
                {errors.email && (
                  <p className="text-xs text-destructive">
                    {errors.email.message}
                  </p>
                )}
              </div>

              <Button
                type="submit"
                className="w-full"
                disabled={isSubmitting}
              >
                {isSubmitting ? "Submitting..." : "Send reset instructions"}
              </Button>
            </>
          )}
        </CardContent>

        <CardFooter className="border-t border-border/70 bg-muted/30 px-6 py-4">
          <Link
            href="/login"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-primary hover:underline"
          >
            <ArrowLeft className="size-3.5" />
            Back to sign in
          </Link>
        </CardFooter>
      </form>
    </Card>
  );
}
