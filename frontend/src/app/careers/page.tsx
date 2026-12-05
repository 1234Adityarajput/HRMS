"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { applyPublicJob, fetchPublicJobs } from "@/services/hrms.service";
import type { JobOpeningItem } from "@/types/hrms";

export default function PublicCareersPage() {
  const [jobs, setJobs] = useState<JobOpeningItem[]>([]);
  const [selectedJob, setSelectedJob] = useState<JobOpeningItem | null>(null);
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    void fetchPublicJobs().then((res) => {
      if (res.success) setJobs(res.data);
    });
  }, []);

  const handleApply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedJob) return;
    const res = await applyPublicJob({
      jobOpeningId: selectedJob.id,
      firstName,
      lastName,
      email,
    });
    if (!res.success) {
      setMessage(res.error.message);
      return;
    }
    setMessage(`Application submitted! Reference: ${res.data.applicationId}`);
    setSelectedJob(null);
    setFirstName("");
    setLastName("");
    setEmail("");
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6 p-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Careers</h1>
        <p className="text-muted-foreground">
          Explore open positions and apply directly.
        </p>
      </div>

      {message && (
        <div className="rounded-md border bg-muted p-3 text-sm">{message}</div>
      )}

      {selectedJob && (
        <Card>
          <CardHeader>
            <CardTitle>Apply for {selectedJob.title}</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleApply} className="grid gap-3 sm:grid-cols-3">
              <Input
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                placeholder="First name"
                required
              />
              <Input
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
                placeholder="Last name"
                required
              />
              <Input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Email"
                required
              />
              <div className="flex gap-2 sm:col-span-3">
                <Button type="submit">Submit Application</Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setSelectedJob(null)}
                >
                  Cancel
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      <div className="grid gap-4">
        {jobs.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            No open positions at the moment.
          </p>
        ) : (
          jobs.map((job) => (
            <Card key={job.id}>
              <CardHeader className="flex flex-row items-center justify-between">
                <div>
                  <CardTitle className="text-lg">{job.title}</CardTitle>
                  <p className="text-xs text-muted-foreground">
                    {job.location || "Remote"} · {job.employmentType} ·{" "}
                    {job.vacancies} openings
                  </p>
                </div>
                <Button size="sm" onClick={() => setSelectedJob(job)}>
                  Apply Now
                </Button>
              </CardHeader>
            </Card>
          ))
        )}
      </div>
    </div>
  );
}
