"use client";

import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ErrorState } from "@/components/shared/ErrorState";
import { PageHeader } from "@/components/shared/PageHeader";
import { fetchFeedbackRequests, fetchPIPs } from "@/services/hrms.service";
import type { FeedbackRequestItem, PIPItem } from "@/types/hrms";

export default function FeedbackAndPIPsPage() {
  const [feedbacks, setFeedbacks] = useState<FeedbackRequestItem[]>([]);
  const [pips, setPips] = useState<PIPItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadData = async () => {
    setLoading(true);
    setError(null);
    const [fbRes, pipRes] = await Promise.all([
      fetchFeedbackRequests(),
      fetchPIPs(),
    ]);
    if (!fbRes.success) {
      setError(fbRes.error.message);
      setLoading(false);
      return;
    }
    setFeedbacks(fbRes.data);
    if (pipRes.success) setPips(pipRes.data);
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
        title="360 Feedback & PIPs"
        description="View 360-degree feedback requests and Performance Improvement Plans."
      />

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>360 Feedback Requests ({feedbacks.length})</CardTitle>
          </CardHeader>
          <CardContent>
            {loading ? (
              <p className="text-sm text-muted-foreground">Loading...</p>
            ) : feedbacks.length === 0 ? (
              <p className="text-sm text-muted-foreground">No feedback requests.</p>
            ) : (
              <div className="divide-y">
                {feedbacks.map((f) => (
                  <div key={f.id} className="py-2.5 text-sm">
                    <p className="font-medium">{f.title}</p>
                    <p className="text-xs text-muted-foreground">
                      Subject: {f.subject.firstName} {f.subject.lastName} ·{" "}
                      {f.responses.length} responses ·{" "}
                      {f.isAnonymous ? "Anonymous" : "Named"}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Performance Improvement Plans ({pips.length})</CardTitle>
          </CardHeader>
          <CardContent>
            {loading ? (
              <p className="text-sm text-muted-foreground">Loading...</p>
            ) : pips.length === 0 ? (
              <p className="text-sm text-muted-foreground">No active PIPs.</p>
            ) : (
              <div className="divide-y">
                {pips.map((p) => (
                  <div key={p.id} className="py-2.5 text-sm">
                    <p className="font-medium">{p.title}</p>
                    <p className="text-xs text-muted-foreground">
                      {p.employee?.firstName} {p.employee?.lastName} · {p.status} ·{" "}
                      {p.startDate.slice(0, 10)} to {p.endDate.slice(0, 10)}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
