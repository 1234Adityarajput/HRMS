"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Briefcase, Calendar, FileText, Globe, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ErrorState } from "@/components/shared/ErrorState";
import { PageHeader } from "@/components/shared/PageHeader";
import { fetchRecruitmentDashboard } from "@/services/hrms.service";
import type { RecruitmentDashboardData } from "@/types/hrms";

export default function RecruitmentDashboardPage() {
  const [data, setData] = useState<RecruitmentDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadData = async () => {
    setLoading(true);
    setError(null);
    const res = await fetchRecruitmentDashboard();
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
        title="Recruitment Management"
        description="Manage job openings, candidates, interviews, offers, and hiring."
        actions={
          <div className="flex flex-wrap gap-2">
            <Link href="/careers" target="_blank">
              <Button variant="outline" size="sm">
                <Globe className="mr-2 h-4 w-4" />
                Public Careers
              </Button>
            </Link>
            <Link href="/recruitment/openings">
              <Button size="sm">
                <Briefcase className="mr-2 h-4 w-4" />
                Job Openings
              </Button>
            </Link>
          </div>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Active Openings
            </CardTitle>
          </CardHeader>
          <CardContent className="text-2xl font-bold">
            {loading ? "—" : (data?.activeOpenings ?? 0)}
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Total Candidates
            </CardTitle>
          </CardHeader>
          <CardContent className="text-2xl font-bold">
            {loading ? "—" : (data?.totalCandidates ?? 0)}
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Interviews Scheduled
            </CardTitle>
          </CardHeader>
          <CardContent className="text-2xl font-bold">
            {loading ? "—" : (data?.interviewsScheduled ?? 0)}
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Hired Candidates
            </CardTitle>
          </CardHeader>
          <CardContent className="text-2xl font-bold">
            {loading ? "—" : (data?.hired ?? 0)}
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Link href="/recruitment/openings" className="block">
          <Card className="transition-colors hover:border-primary/50">
            <CardContent className="flex items-center gap-3 pt-6">
              <Briefcase className="h-5 w-5 text-primary" />
              <div>
                <p className="font-medium">Job Openings</p>
                <p className="text-xs text-muted-foreground">
                  {data?.totalOpenings ?? 0} total openings
                </p>
              </div>
            </CardContent>
          </Card>
        </Link>
        <Link href="/recruitment/candidates" className="block">
          <Card className="transition-colors hover:border-primary/50">
            <CardContent className="flex items-center gap-3 pt-6">
              <Users className="h-5 w-5 text-primary" />
              <div>
                <p className="font-medium">Candidates</p>
                <p className="text-xs text-muted-foreground">Talent database</p>
              </div>
            </CardContent>
          </Card>
        </Link>
        <Link href="/recruitment/pipeline" className="block">
          <Card className="transition-colors hover:border-primary/50">
            <CardContent className="flex items-center gap-3 pt-6">
              <FileText className="h-5 w-5 text-primary" />
              <div>
                <p className="font-medium">Hiring Pipeline</p>
                <p className="text-xs text-muted-foreground">
                  {data?.totalApplications ?? 0} applications
                </p>
              </div>
            </CardContent>
          </Card>
        </Link>
        <Link href="/recruitment/offers" className="block">
          <Card className="transition-colors hover:border-primary/50">
            <CardContent className="flex items-center gap-3 pt-6">
              <Calendar className="h-5 w-5 text-primary" />
              <div>
                <p className="font-medium">Offers &amp; Hiring</p>
                <p className="text-xs text-muted-foreground">
                  {data?.offersAccepted ?? 0} accepted
                </p>
              </div>
            </CardContent>
          </Card>
        </Link>
      </div>
    </div>
  );
}
