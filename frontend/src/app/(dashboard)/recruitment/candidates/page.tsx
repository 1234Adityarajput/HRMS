"use client";

import { useEffect, useState } from "react";
import { Plus, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { ErrorState } from "@/components/shared/ErrorState";
import { PageHeader } from "@/components/shared/PageHeader";
import { createCandidate, fetchCandidates } from "@/services/hrms.service";
import type { CandidateItem } from "@/types/hrms";

export default function CandidatesPage() {
  const [candidates, setCandidates] = useState<CandidateItem[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showCreate, setShowCreate] = useState(false);

  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");

  const loadData = async () => {
    setLoading(true);
    setError(null);
    const res = await fetchCandidates(search || undefined);
    if (!res.success) {
      setError(res.error.message);
      setLoading(false);
      return;
    }
    setCandidates(res.data);
    setLoading(false);
  };

  useEffect(() => {
    void loadData();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await createCandidate({
      firstName,
      lastName,
      email,
      phone: phone || null,
      source: "DIRECT_APPLICATION",
    });
    if (!res.success) {
      setError(res.error.message);
      return;
    }
    setFirstName("");
    setLastName("");
    setEmail("");
    setPhone("");
    setShowCreate(false);
    void loadData();
  };

  if (error) {
    return <ErrorState description={error} onRetry={() => void loadData()} />;
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Candidate Database"
        description="Search and manage candidate profiles."
        actions={
          <Button size="sm" onClick={() => setShowCreate((v) => !v)}>
            <Plus className="mr-2 h-4 w-4" />
            Add Candidate
          </Button>
        }
      />

      {showCreate && (
        <Card>
          <CardHeader>
            <CardTitle>Add Candidate</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleCreate} className="grid gap-3 sm:grid-cols-4">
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
              <Input
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="Phone"
              />
              <Button type="submit" className="w-fit">
                Save Candidate
              </Button>
            </form>
          </CardContent>
        </Card>
      )}

      <div className="flex gap-2">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            className="pl-9"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search candidates..."
            onKeyDown={(e) => {
              if (e.key === "Enter") void loadData();
            }}
          />
        </div>
        <Button variant="outline" onClick={() => void loadData()}>
          Search
        </Button>
      </div>

      <Card>
        <CardContent className="pt-6">
          {loading ? (
            <p className="text-sm text-muted-foreground">Loading...</p>
          ) : candidates.length === 0 ? (
            <p className="text-sm text-muted-foreground">No candidates found.</p>
          ) : (
            <div className="divide-y">
              {candidates.map((c) => (
                <div
                  key={c.id}
                  className="flex items-center justify-between py-3 text-sm"
                >
                  <div>
                    <p className="font-medium">
                      {c.firstName} {c.lastName}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {c.email} · {c.source} · {c._count?.applications ?? 0}{" "}
                      applications
                    </p>
                  </div>
                  {c.hiredEmployeeId && (
                    <span className="rounded bg-green-100 px-2 py-0.5 text-xs text-green-800">
                      Hired
                    </span>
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
