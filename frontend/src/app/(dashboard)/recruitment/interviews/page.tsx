"use client";

import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ErrorState } from "@/components/shared/ErrorState";
import { PageHeader } from "@/components/shared/PageHeader";
import { fetchInterviews } from "@/services/hrms.service";
import type { InterviewItem } from "@/types/hrms";

export default function InterviewsPage() {
  const [interviews, setInterviews] = useState<InterviewItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadData = async () => {
    setLoading(true);
    setError(null);
    const res = await fetchInterviews();
    if (!res.success) {
      setError(res.error.message);
      setLoading(false);
      return;
    }
    setInterviews(res.data);
    setLoading(false);
  };

  useEffect(() => {
    void loadData();
  }, []);

  if (error) {
    return <ErrorState description={error} onRetry={() => void loadData()} />;
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Interview Schedule"
        description="Upcoming and completed candidate interviews."
      />

      <Card>
        <CardHeader>
          <CardTitle>Interviews ({interviews.length})</CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <p className="text-sm text-muted-foreground">Loading...</p>
          ) : interviews.length === 0 ? (
            <p className="text-sm text-muted-foreground">No interviews scheduled.</p>
          ) : (
            <div className="divide-y">
              {interviews.map((i) => (
                <div
                  key={i.id}
                  className="flex flex-wrap items-center justify-between gap-4 py-3 text-sm"
                >
                  <div>
                    <p className="font-medium">
                      {i.application.candidate.firstName}{" "}
                      {i.application.candidate.lastName} — {i.roundName}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {i.application.jobOpening.code} · {i.type} ·{" "}
                      {new Date(i.scheduledAt).toLocaleString()} ({i.durationMins}m)
                    </p>
                  </div>
                  <span className="rounded bg-muted px-2 py-0.5 text-xs">
                    {i.status}
                  </span>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
