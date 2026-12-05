"use client";

import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ErrorState } from "@/components/shared/ErrorState";
import { PageHeader } from "@/components/shared/PageHeader";
import {
  fetchApplications,
  updateApplicationStage,
} from "@/services/hrms.service";
import type { ApplicationStage, CandidateApplicationItem } from "@/types/hrms";

const STAGES: ApplicationStage[] = [
  "APPLIED",
  "SCREENING",
  "SHORTLISTED",
  "INTERVIEW",
  "ASSESSMENT",
  "SELECTED",
  "OFFER_RELEASED",
  "OFFER_ACCEPTED",
  "HIRED",
  "REJECTED",
];

export default function RecruitmentPipelinePage() {
  const [applications, setApplications] = useState<CandidateApplicationItem[]>(
    []
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadData = async () => {
    setLoading(true);
    setError(null);
    const res = await fetchApplications();
    if (!res.success) {
      setError(res.error.message);
      setLoading(false);
      return;
    }
    setApplications(res.data);
    setLoading(false);
  };

  useEffect(() => {
    void loadData();
  }, []);

  const handleStageChange = async (id: string, stage: ApplicationStage) => {
    const res = await updateApplicationStage(id, stage);
    if (!res.success) {
      setError(res.error.message);
      return;
    }
    void loadData();
  };

  if (error) {
    return <ErrorState description={error} onRetry={() => void loadData()} />;
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Hiring Pipeline"
        description="Track and advance candidate applications across recruitment stages."
      />

      <Card>
        <CardHeader>
          <CardTitle>Applications ({applications.length})</CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <p className="text-sm text-muted-foreground">Loading...</p>
          ) : applications.length === 0 ? (
            <p className="text-sm text-muted-foreground">No applications yet.</p>
          ) : (
            <div className="divide-y">
              {applications.map((app) => (
                <div
                  key={app.id}
                  className="flex flex-wrap items-center justify-between gap-4 py-3 text-sm"
                >
                  <div>
                    <p className="font-medium">
                      {app.candidate.firstName} {app.candidate.lastName}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {app.jobOpening.code} — {app.jobOpening.title} ·{" "}
                      {app.candidate.email}
                    </p>
                  </div>
                  <select
                    className="h-9 rounded-md border bg-background px-2 text-sm"
                    value={app.stage}
                    onChange={(e) =>
                      void handleStageChange(
                        app.id,
                        e.target.value as ApplicationStage
                      )
                    }
                  >
                    {STAGES.map((s) => (
                      <option key={s} value={s}>
                        {s.replace("_", " ")}
                      </option>
                    ))}
                  </select>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
