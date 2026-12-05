"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ErrorState } from "@/components/shared/ErrorState";
import { PageHeader } from "@/components/shared/PageHeader";
import {
  fetchPerformanceReviews,
  submitManagerReview,
  submitSelfAssessment,
} from "@/services/hrms.service";
import type { PerformanceReviewItem } from "@/types/hrms";

export default function PerformanceReviewsPage() {
  const [reviews, setReviews] = useState<PerformanceReviewItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadReviews = async () => {
    setLoading(true);
    setError(null);
    const res = await fetchPerformanceReviews();
    if (!res.success) {
      setError(res.error.message);
      setLoading(false);
      return;
    }
    setReviews(res.data);
    setLoading(false);
  };

  useEffect(() => {
    void loadReviews();
  }, []);

  const handleSelfSubmit = async (id: string) => {
    const achievements = window.prompt("Enter your key achievements:");
    if (!achievements) return;
    const res = await submitSelfAssessment(id, {
      selfRating: 4,
      selfAchievements: achievements,
      submit: true,
    });
    if (!res.success) setError(res.error.message);
    else void loadReviews();
  };

  const handleManagerSubmit = async (id: string) => {
    const feedback = window.prompt("Enter manager evaluation feedback:");
    if (!feedback) return;
    const res = await submitManagerReview(id, {
      managerRating: 4,
      managerStrengths: "Consistent delivery",
      managerFeedback: feedback,
      action: "SUBMIT",
    });
    if (!res.success) setError(res.error.message);
    else void loadReviews();
  };

  if (error) {
    return <ErrorState description={error} onRetry={() => void loadReviews()} />;
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Performance Reviews"
        description="Complete self-assessments and submit manager evaluations."
      />

      <Card>
        <CardHeader>
          <CardTitle>Reviews ({reviews.length})</CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <p className="text-sm text-muted-foreground">Loading reviews...</p>
          ) : reviews.length === 0 ? (
            <p className="text-sm text-muted-foreground">No reviews assigned yet.</p>
          ) : (
            <div className="divide-y">
              {reviews.map((r) => (
                <div
                  key={r.id}
                  className="flex flex-wrap items-center justify-between gap-4 py-3 text-sm"
                >
                  <div>
                    <p className="font-medium">
                      {r.employee?.firstName} {r.employee?.lastName} —{" "}
                      {r.cycle?.name}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Status: {r.status}
                      {r.overallScore ? ` · Score: ${r.overallScore} (${r.ratingLabel})` : ""}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    {(r.status === "NOT_STARTED" ||
                      r.status === "SELF_ASSESSMENT_DRAFT" ||
                      r.status === "RETURNED_FOR_CORRECTION") && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => void handleSelfSubmit(r.id)}
                      >
                        Submit Self-Assessment
                      </Button>
                    )}
                    {r.status === "SELF_ASSESSMENT_SUBMITTED" && (
                      <Button
                        size="sm"
                        onClick={() => void handleManagerSubmit(r.id)}
                      >
                        Evaluate
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
