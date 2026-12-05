import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { CheckCircle2 } from "lucide-react";
import { LoginForm } from "@/components/auth/LoginForm";
import { getServerSessionUser } from "@/lib/server-session";

export const metadata: Metadata = {
  title: "Sign In",
};

export const dynamic = "force-dynamic";

export default async function LoginPage() {
  const user = await getServerSessionUser();
  if (user && user.status === "ACTIVE") {
    redirect("/dashboard");
  }

  return (
    <div className="grid min-h-screen w-full lg:grid-cols-2">
      {/* Left Half: Editorial Split-Screen Showcase */}
      <div className="relative hidden overflow-hidden bg-[#111111] lg:flex lg:flex-col lg:justify-between">
        <img
          src="/images/hrms-login-hero-hr.jpg"
          alt="Enterprise HRMS Executive Workspace"
          className="absolute inset-0 h-full w-full object-cover opacity-55"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-[#111111]/70 via-[#111111]/55 to-[#111111]/90" />

        {/* Top Badges */}
        <div className="relative z-10 flex items-center justify-between px-10 pt-9">
          <div className="inline-flex items-center gap-2 rounded-full border border-[#38342D] bg-[#171717]/85 px-4 py-1.5 backdrop-blur-sm">
            <span className="h-2 w-2 rounded-full bg-[#C5A45D]" />
            <span className="text-[11px] font-semibold tracking-wider text-[#F5F0E6] uppercase">
              Black Grapes Softtech
            </span>
          </div>
          <div className="inline-flex items-center gap-1.5 rounded-full border border-[#38342D] bg-[#171717]/85 px-4 py-1.5 backdrop-blur-sm">
            <CheckCircle2 className="h-3.5 w-3.5 text-[#C5A45D]" />
            <span className="text-[11px] font-medium text-[#F5F0E6]">
              Enterprise Grade HRMS
            </span>
          </div>
        </div>

        {/* Center Editorial Headline */}
        <div className="relative z-10 px-10">
          <div className="mb-3 inline-flex items-center gap-2">
            <span className="h-3.5 w-1 rounded-full bg-[#C5A45D]" />
            <span className="text-[11px] font-semibold tracking-[0.16em] text-[#D6B66F] uppercase">
              Next-Gen Workforce Suite
            </span>
          </div>
          <h1 className="max-w-lg font-serif text-4xl leading-tight font-bold tracking-tight text-[#F5F0E6] xl:text-[42px]">
            Smart Enterprise HRMS &amp; Workforce Operations
          </h1>
          <p className="mt-4 max-w-md text-sm leading-relaxed text-[#A8A29E]">
            Real-time employee directory, biometric attendance, automated payroll
            engine, leave &amp; performance workflows, and unified HR governance
            console.
          </p>
        </div>

        {/* Bottom 2-Column Stats */}
        <div className="relative z-10 px-10 pb-10">
          <div className="grid grid-cols-2 gap-8 border-t border-[#38342D] pt-6">
            <div>
              <p className="font-serif text-2xl font-bold text-[#F5F0E6]">
                18+ Modules
              </p>
              <p className="mt-0.5 text-xs text-[#A8A29E]">
                Active Across Organization
              </p>
            </div>
            <div>
              <p className="font-serif text-2xl font-bold text-[#F5F0E6]">
                Role-Based
              </p>
              <p className="mt-0.5 text-xs text-[#A8A29E]">
                Secure RBAC &amp; Audit Logs
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Right Half: Login Form */}
      <div className="flex min-h-screen items-center justify-center bg-background px-4 py-8 sm:px-8">
        <div className="w-full max-w-md">
          <LoginForm />
        </div>
      </div>
    </div>
  );
}
