"use client";

import { useEffect, useState } from "react";
import { UserCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ErrorState } from "@/components/shared/ErrorState";
import { PageHeader } from "@/components/shared/PageHeader";
import { fetchOffers, hireFromOffer } from "@/services/hrms.service";
import type { JobOfferItem } from "@/types/hrms";

export default function OffersPage() {
  const [offers, setOffers] = useState<JobOfferItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadData = async () => {
    setLoading(true);
    setError(null);
    const res = await fetchOffers();
    if (!res.success) {
      setError(res.error.message);
      setLoading(false);
      return;
    }
    setOffers(res.data);
    setLoading(false);
  };

  useEffect(() => {
    void loadData();
  }, []);

  const handleHire = async (offerId: string) => {
    const res = await hireFromOffer(offerId);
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
        title="Offers & Hiring"
        description="Manage job offers and convert accepted candidates into employees."
      />

      <Card>
        <CardHeader>
          <CardTitle>Job Offers ({offers.length})</CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <p className="text-sm text-muted-foreground">Loading...</p>
          ) : offers.length === 0 ? (
            <p className="text-sm text-muted-foreground">No offers created yet.</p>
          ) : (
            <div className="divide-y">
              {offers.map((o) => (
                <div
                  key={o.id}
                  className="flex flex-wrap items-center justify-between gap-4 py-3 text-sm"
                >
                  <div>
                    <p className="font-medium">
                      {o.candidate.firstName} {o.candidate.lastName} —{" "}
                      {o.designation} (v{o.version})
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {o.jobOpening.code} · Joining:{" "}
                      {o.joiningDate.slice(0, 10)} · Status: {o.status}
                    </p>
                  </div>
                  {o.status === "ACCEPTED" && !o.candidate.hiredEmployeeId && (
                    <Button size="sm" onClick={() => void handleHire(o.id)}>
                      <UserCheck className="mr-1 h-4 w-4" />
                      Convert to Employee
                    </Button>
                  )}
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
