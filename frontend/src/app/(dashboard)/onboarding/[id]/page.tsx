"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, CheckCircle2, UserCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ErrorState } from "@/components/shared/ErrorState";
import { PageHeader } from "@/components/shared/PageHeader";
import {
  acknowledgeOnboardingPolicy,
  activateOnboarding,
  fetchOnboardingById,
  toggleOnboardingTask,
  verifyOnboardingDocument,
} from "@/services/hrms.service";
import type { EmployeeOnboardingItem } from "@/types/hrms";

export default function OnboardingDetailPage() {
  const params = useParams<{ id: string }>();
  const id = params.id;

  const [ob, setOb] = useState<EmployeeOnboardingItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadData = async () => {
    setLoading(true);
    setError(null);
    const res = await fetchOnboardingById(id);
    if (!res.success) {
      setError(res.error.message);
      setLoading(false);
      return;
    }
    setOb(res.data);
    setLoading(false);
  };

  useEffect(() => {
    void loadData();
  }, [id]);

  const handleToggleTask = async (taskId: string, current: boolean) => {
    const res = await toggleOnboardingTask(taskId, !current);
    if (!res.success) setError(res.error.message);
    else void loadData();
  };

  const handleVerifyDoc = async (docId: string) => {
    const res = await verifyOnboardingDocument(docId, "VERIFIED");
    if (!res.success) setError(res.error.message);
    else void loadData();
  };

  const handleAckPolicy = async (policyId: string) => {
    const res = await acknowledgeOnboardingPolicy(policyId);
    if (!res.success) setError(res.error.message);
    else void loadData();
  };

  const handleActivate = async () => {
    const res = await activateOnboarding(id);
    if (!res.success) setError(res.error.message);
    else void loadData();
  };

  if (error) {
    return <ErrorState description={error} onRetry={() => void loadData()} />;
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={
          ob
            ? `${ob.employee.firstName} ${ob.employee.lastName} — Onboarding`
            : "Onboarding Details"
        }
        description={
          ob
            ? `Status: ${ob.status} · Progress: ${ob.progressPercent}%`
            : "Loading..."
        }
        actions={
          <div className="flex gap-2">
            <Link href="/onboarding">
              <Button variant="outline" size="sm">
                <ArrowLeft className="mr-2 h-4 w-4" />
                Back
              </Button>
            </Link>
            {ob && ob.status !== "COMPLETED" && (
              <Button size="sm" onClick={() => void handleActivate()}>
                <UserCheck className="mr-2 h-4 w-4" />
                Activate Employee
              </Button>
            )}
          </div>
        }
      />

      {loading ? (
        <p className="text-sm text-muted-foreground">Loading...</p>
      ) : (
        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Onboarding Checklist</CardTitle>
            </CardHeader>
            <CardContent className="divide-y">
              {(ob?.tasks ?? []).map((t) => (
                <div
                  key={t.id}
                  className="flex items-center justify-between py-2.5 text-sm"
                >
                  <label className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={t.isCompleted}
                      onChange={() =>
                        void handleToggleTask(t.id, t.isCompleted)
                      }
                    />
                    <span className={t.isCompleted ? "line-through text-muted-foreground" : ""}>
                      {t.title}
                    </span>
                  </label>
                  <span className="rounded bg-muted px-2 py-0.5 text-xs">
                    {t.ownerRole}
                  </span>
                </div>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Documents &amp; Policies</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="divide-y">
                {(ob?.documents ?? []).map((d) => (
                  <div
                    key={d.id}
                    className="flex items-center justify-between py-2 text-sm"
                  >
                    <span>{d.category}</span>
                    <div className="flex items-center gap-2">
                      <span className="rounded bg-muted px-2 py-0.5 text-xs">
                        {d.status}
                      </span>
                      {d.status !== "VERIFIED" && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => void handleVerifyDoc(d.id)}
                        >
                          <CheckCircle2 className="mr-1 h-3 w-3" />
                          Verify
                        </Button>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              <div className="divide-y border-t pt-2">
                {(ob?.policies ?? []).map((p) => (
                  <div
                    key={p.id}
                    className="flex items-center justify-between py-2 text-sm"
                  >
                    <span>
                      {p.policyName} (v{p.version})
                    </span>
                    {p.acknowledged ? (
                      <span className="text-xs text-green-600">Acknowledged</span>
                    ) : (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => void handleAckPolicy(p.id)}
                      >
                        Acknowledge
                      </Button>
                    )}
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
