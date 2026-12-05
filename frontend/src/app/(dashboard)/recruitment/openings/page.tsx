"use client";

import { useEffect, useState } from "react";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { ErrorState } from "@/components/shared/ErrorState";
import { PageHeader } from "@/components/shared/PageHeader";
import { createJobOpening, fetchJobOpenings } from "@/services/hrms.service";
import type { JobOpeningItem } from "@/types/hrms";

export default function JobOpeningsPage() {
  const [openings, setOpenings] = useState<JobOpeningItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showCreate, setShowCreate] = useState(false);

  const [title, setTitle] = useState("");
  const [location, setLocation] = useState("Remote");
  const [vacancies, setVacancies] = useState(1);
  const [status, setStatus] = useState("OPEN");

  const loadData = async () => {
    setLoading(true);
    setError(null);
    const res = await fetchJobOpenings();
    if (!res.success) {
      setError(res.error.message);
      setLoading(false);
      return;
    }
    setOpenings(res.data);
    setLoading(false);
  };

  useEffect(() => {
    void loadData();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await createJobOpening({
      title,
      location,
      vacancies: Number(vacancies),
      status,
    });
    if (!res.success) {
      setError(res.error.message);
      return;
    }
    setTitle("");
    setShowCreate(false);
    void loadData();
  };

  if (error) {
    return <ErrorState description={error} onRetry={() => void loadData()} />;
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Job Openings"
        description="Create, publish, and manage active job openings."
        actions={
          <Button size="sm" onClick={() => setShowCreate((v) => !v)}>
            <Plus className="mr-2 h-4 w-4" />
            New Opening
          </Button>
        }
      />

      {showCreate && (
        <Card>
          <CardHeader>
            <CardTitle>Create Job Opening</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleCreate} className="grid gap-3 sm:grid-cols-4">
              <Input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Job title..."
                required
              />
              <Input
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="Location"
              />
              <Input
                type="number"
                min={1}
                value={vacancies}
                onChange={(e) => setVacancies(Number(e.target.value))}
                placeholder="Vacancies"
              />
              <select
                className="h-9 rounded-md border bg-background px-2 text-sm"
                value={status}
                onChange={(e) => setStatus(e.target.value)}
              >
                <option value="OPEN">Open (Published)</option>
                <option value="DRAFT">Draft</option>
              </select>
              <Button type="submit" className="w-fit">
                Save Opening
              </Button>
            </form>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardContent className="pt-6">
          {loading ? (
            <p className="text-sm text-muted-foreground">Loading...</p>
          ) : openings.length === 0 ? (
            <p className="text-sm text-muted-foreground">No job openings yet.</p>
          ) : (
            <div className="divide-y">
              {openings.map((o) => (
                <div
                  key={o.id}
                  className="flex flex-wrap items-center justify-between gap-4 py-3 text-sm"
                >
                  <div>
                    <p className="font-medium">
                      <span className="mr-2 font-mono text-xs text-muted-foreground">
                        {o.code}
                      </span>
                      {o.title}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {o.location || "Unspecified"} · {o.vacancies} vacancies ·{" "}
                      {o._count?.applications ?? 0} applications
                    </p>
                  </div>
                  <span className="rounded bg-muted px-2 py-0.5 text-xs">
                    {o.status}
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
