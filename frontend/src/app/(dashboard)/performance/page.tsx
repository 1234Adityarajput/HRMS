"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Award, Calendar, MessageSquare, Target, TrendingUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ErrorState } from "@/components/shared/ErrorState";
import { PageHeader } from "@/components/shared/PageHeader";
import { fetchPerformanceDashboard } from "@/services/hrms.service";
import type { PerformanceDashboardData } from "@/types/hrms";

export default function PerformanceDashboardPage() {
  const [data, setData] = useState<PerformanceDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadData = async () => {
    setLoading(true);
    setError(null);
    const res = await fetchPerformanceDashboard();
    if (!res.success) {
      setError(res.error.message);
      setLoading(false);
      return;
    }
    setData(res.data);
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
        title="Performance Management"
        description="Review cycles, SMART goals, KPIs, 360 feedback, and improvement plans."
        actions={
          <div className="flex flex-wrap gap-2">
            <Link href="/performance/goals">
              <Button variant="outline" size="sm">
                <Target className="mr-2 h-4 w-4" />
                Goals
              </Button>
            </Link>
            <Link href="/performance/reviews">
              <Button size="sm">
                <Award className="mr-2 h-4 w-4" />
                Reviews
              </Button>
            </Link>
          </div>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Active Cycles
            </CardTitle>
          </CardHeader>
          <CardContent className="text-2xl font-bold">
            {loading ? "—" : (data?.activeCycles ?? 0)}
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Pending Self-Assessments
            </CardTitle>
          </CardHeader>
          <CardContent className="text-2xl font-bold">
            {loading ? "—" : (data?.pendingSelfAssessments ?? 0)}
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Pending Manager Reviews
            </CardTitle>
          </CardHeader>
          <CardContent className="text-2xl font-bold">
            {loading ? "—" : (data?.pendingManagerReviews ?? 0)}
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Average Score
            </CardTitle>
          </CardHeader>
          <CardContent className="text-2xl font-bold">
            {loading ? "—" : `${data?.averageScore ?? 0} / 5`}
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Link href="/performance/cycles" className="block">
          <Card className="transition-colors hover:border-primary/50">
            <CardContent className="flex items-center gap-3 pt-6">
              <Calendar className="h-5 w-5 text-primary" />
              <div>
                <p className="font-medium">Review Cycles</p>
                <p className="text-xs text-muted-foreground">Configure &amp; launch</p>
              </div>
            </CardContent>
          </Card>
        </Link>
        <Link href="/performance/goals" className="block">
          <Card className="transition-colors hover:border-primary/50">
            <CardContent className="flex items-center gap-3 pt-6">
              <Target className="h-5 w-5 text-primary" />
              <div>
                <p className="font-medium">Goals &amp; OKRs</p>
                <p className="text-xs text-muted-foreground">
                  {data?.completedGoals ?? 0} / {data?.totalGoals ?? 0} completed
                </p>
              </div>
            </CardContent>
          </Card>
        </Link>
        <Link href="/performance/kpis" className="block">
          <Card className="transition-colors hover:border-primary/50">
            <CardContent className="flex items-center gap-3 pt-6">
              <TrendingUp className="h-5 w-5 text-primary" />
              <div>
                <p className="font-medium">KPI Management</p>
                <p className="text-xs text-muted-foreground">Metrics &amp; targets</p>
              </div>
            </CardContent>
          </Card>
        </Link>
        <Link href="/performance/feedback" className="block">
          <Card className="transition-colors hover:border-primary/50">
            <CardContent className="flex items-center gap-3 pt-6">
              <MessageSquare className="h-5 w-5 text-primary" />
              <div>
                <p className="font-medium">360 Feedback &amp; PIPs</p>
                <p className="text-xs text-muted-foreground">Peer feedback &amp; plans</p>
              </div>
            </CardContent>
          </Card>
        </Link>
      </div>
    </div>
  );
}
