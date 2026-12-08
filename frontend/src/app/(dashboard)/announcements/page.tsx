"use client";

import { useEffect, useState } from "react";
import { Check, Eye, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { ErrorState } from "@/components/shared/ErrorState";
import { PageHeader } from "@/components/shared/PageHeader";
import { ExportButtons } from "@/components/shared/ExportButtons";
import {
  acknowledgeAnnouncement,
  createAnnouncement,
  fetchAnnouncementDashboard,
  fetchAnnouncements,
  markAnnouncementRead,
} from "@/services/hrms.service";
import type { AnnouncementDashboardData, AnnouncementItem } from "@/types/hrms";

export default function AnnouncementsPage() {
  const [dashboard, setDashboard] = useState<AnnouncementDashboardData | null>(
    null
  );
  const [items, setItems] = useState<AnnouncementItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [priority, setPriority] = useState("NORMAL");
  const [requiresAck, setRequiresAck] = useState(false);

  const loadData = async () => {
    setLoading(true);
    setError(null);
    const [dashRes, listRes] = await Promise.all([
      fetchAnnouncementDashboard(),
      fetchAnnouncements(),
    ]);
    if (!listRes.success) {
      setError(listRes.error.message);
      setLoading(false);
      return;
    }
    setItems(listRes.data);
    if (dashRes.success) setDashboard(dashRes.data);
    setLoading(false);
  };

  useEffect(() => {
    void loadData();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await createAnnouncement({
      title,
      content,
      priority,
      status: "PUBLISHED",
      requiresAck,
    });
    if (!res.success) setError(res.error.message);
    else {
      setTitle("");
      setContent("");
      setRequiresAck(false);
      void loadData();
    }
  };

  const handleRead = async (id: string) => {
    const res = await markAnnouncementRead(id);
    if (!res.success) setError(res.error.message);
    else void loadData();
  };

  const handleAck = async (id: string) => {
    const res = await acknowledgeAnnouncement(id);
    if (!res.success) setError(res.error.message);
    else void loadData();
  };

  if (error) {
    return <ErrorState description={error} onRetry={() => void loadData()} />;
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Announcements"
        description="Company-wide announcements, read tracking, and acknowledgements."
      />
      <ExportButtons data={items} filename="announcements" />

      {dashboard && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Total Announcements
              </CardTitle>
            </CardHeader>
            <CardContent className="text-2xl font-bold">
              {dashboard.total}
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Published
              </CardTitle>
            </CardHeader>
            <CardContent className="text-2xl font-bold">
              {dashboard.published}
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Total Reads
              </CardTitle>
            </CardHeader>
            <CardContent className="text-2xl font-bold">
              {dashboard.totalReads}
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Acknowledgements
              </CardTitle>
            </CardHeader>
            <CardContent className="text-2xl font-bold">
              {dashboard.totalAcks}
            </CardContent>
          </Card>
        </div>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Publish Announcement</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleCreate} className="grid gap-3 sm:grid-cols-2">
            <Input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Announcement title"
              required
            />
            <select
              className="h-9 rounded-md border bg-background px-2 text-sm"
              value={priority}
              onChange={(e) => setPriority(e.target.value)}
            >
              <option value="LOW">Low</option>
              <option value="NORMAL">Normal</option>
              <option value="HIGH">High</option>
              <option value="URGENT">Urgent</option>
            </select>
            <textarea
              className="min-h-[80px] rounded-md border bg-background p-2 text-sm sm:col-span-2"
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="Announcement content..."
              required
            />
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={requiresAck}
                onChange={(e) => setRequiresAck(e.target.checked)}
              />
              Require Acknowledgement
            </label>
            <Button type="submit" className="w-fit">
              <Plus className="mr-1 h-4 w-4" />
              Publish
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Announcement Feed ({items.length})</CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <p className="text-sm text-muted-foreground">Loading...</p>
          ) : items.length === 0 ? (
            <p className="text-sm text-muted-foreground">No announcements yet.</p>
          ) : (
            <div className="divide-y">
              {items.map((a) => (
                <div key={a.id} className="space-y-2 py-3 text-sm">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-medium">
                      {a.title}{" "}
                      <span className="ml-2 rounded bg-muted px-2 py-0.5 text-xs">
                        {a.priority}
                      </span>
                    </p>
                    <div className="flex gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => void handleRead(a.id)}
                      >
                        <Eye className="mr-1 h-3 w-3" />
                        Mark Read ({a._count?.reads ?? 0})
                      </Button>
                      {a.requiresAck && (
                        <Button size="sm" onClick={() => void handleAck(a.id)}>
                          <Check className="mr-1 h-3 w-3" />
                          Acknowledge ({a._count?.acknowledgements ?? 0})
                        </Button>
                      )}
                      <Button
                        size="sm"
                        variant="ghost"
                        className="text-destructive hover:text-destructive"
                        onClick={async () => {
                          const res = await fetch(`/api/announcements/${a.id}`, {
                            method: "DELETE",
                            credentials: "include",
                          });
                          if (res.ok) await loadData();
                        }}
                        title="Delete announcement"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                  <p className="text-muted-foreground">{a.content}</p>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
