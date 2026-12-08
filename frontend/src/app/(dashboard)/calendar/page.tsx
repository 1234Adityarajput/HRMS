"use client";

import { useEffect, useState } from "react";
import { CalendarPlus, Check, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { ErrorState } from "@/components/shared/ErrorState";
import { PageHeader } from "@/components/shared/PageHeader";
import { ExportButtons } from "@/components/shared/ExportButtons";
import {
  createCompanyEvent,
  fetchCalendarDashboard,
  registerForEvent,
  selectOptionalHoliday,
} from "@/services/hrms.service";
import type { CalendarDashboardData } from "@/types/hrms";

export default function CompanyCalendarPage() {
  const [data, setData] = useState<CalendarDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("Company Meetings");
  const [startAt, setStartAt] = useState("2026-12-20T10:00");
  const [endAt, setEndAt] = useState("2026-12-20T11:00");
  const [requiresReg, setRequiresReg] = useState(true);

  const [holidayName, setHolidayName] = useState("");
  const [holidayDate, setHolidayDate] = useState("2026-12-25");
  const [holidayOptional, setHolidayOptional] = useState(false);
  const [holidayError, setHolidayError] = useState<string | null>(null);

  const loadData = async () => {
    setLoading(true);
    setError(null);
    const res = await fetchCalendarDashboard();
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

  const handleCreateEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await createCompanyEvent({
      title,
      category,
      startAt,
      endAt,
      requiresRegistration: requiresReg,
    });
    if (!res.success) setError(res.error.message);
    else {
      setTitle("");
      void loadData();
    }
  };

  const handleSelectOptional = async (holidayId: string) => {
    const res = await selectOptionalHoliday(holidayId);
    if (!res.success) setError(res.error.message);
    else void loadData();
  };

  const handleRegister = async (eventId: string) => {
    const res = await registerForEvent(eventId);
    if (!res.success) setError(res.error.message);
    else void loadData();
  };

  if (error) {
    return <ErrorState description={error} onRetry={() => void loadData()} />;
  }

  const handleCreateHoliday = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!holidayName.trim()) return;
    setHolidayError(null);
    const res = await fetch("/api/attendance/holidays", {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: holidayName.trim(),
        date: holidayDate,
        isOptional: holidayOptional,
      }),
    });
    const json = await res.json();
    if (!res.ok || !json?.success) {
      setHolidayError(json?.error?.message ?? "Failed to create holiday");
      return;
    }
    setHolidayName("");
    await loadData();
  };

  const handleDeleteHoliday = async (id: string) => {
    const res = await fetch(`/api/attendance/holidays/${id}`, {
      method: "DELETE",
      credentials: "include",
    });
    if (res.ok) await loadData();
  };

  const handleDeleteEvent = async (id: string) => {
    const res = await fetch(`/api/calendar/events/${id}`, {
      method: "DELETE",
      credentials: "include",
    });
    if (res.ok) await loadData();
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Holiday & Company Calendar"
        description="View company holidays, select optional holidays, and register for events."
      />
      <ExportButtons data={data?.holidays ?? []} filename="holidays" />

      {data && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Holidays This Year
              </CardTitle>
            </CardHeader>
            <CardContent className="text-2xl font-bold">
              {data.totalHolidays}
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Optional Holidays
              </CardTitle>
            </CardHeader>
            <CardContent className="text-2xl font-bold">
              {data.optionalHolidays}
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Next Holiday
              </CardTitle>
            </CardHeader>
            <CardContent className="text-sm font-semibold">
              {data.nextHoliday
                ? `${data.nextHoliday.name} (${data.nextHoliday.date.slice(0, 10)})`
                : "None scheduled"}
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Company Events
              </CardTitle>
            </CardHeader>
            <CardContent className="text-2xl font-bold">
              {data.totalEvents}
            </CardContent>
          </Card>
        </div>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Create Company Event</CardTitle>
        </CardHeader>
        <CardContent>
          <form
            onSubmit={handleCreateEvent}
            className="grid gap-3 sm:grid-cols-4"
          >
            <Input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Event title"
              required
            />
            <Input
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              placeholder="Category"
              required
            />
            <Input
              type="datetime-local"
              value={startAt}
              onChange={(e) => setStartAt(e.target.value)}
              required
            />
            <Input
              type="datetime-local"
              value={endAt}
              onChange={(e) => setEndAt(e.target.value)}
              required
            />
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={requiresReg}
                onChange={(e) => setRequiresReg(e.target.checked)}
              />
              Requires Registration
            </label>
            <Button type="submit" className="w-fit">
              <CalendarPlus className="mr-1 h-4 w-4" />
              Create Event
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Create Holiday</CardTitle>
        </CardHeader>
        <CardContent>
          {holidayError && (
            <p className="mb-3 text-sm text-destructive">{holidayError}</p>
          )}
          <form
            onSubmit={handleCreateHoliday}
            className="grid gap-3 md:grid-cols-4"
          >
            <Input
              placeholder="Holiday name (e.g. Diwali, Christmas)"
              value={holidayName}
              onChange={(e) => setHolidayName(e.target.value)}
              required
            />
            <Input
              type="date"
              value={holidayDate}
              onChange={(e) => setHolidayDate(e.target.value)}
              required
            />
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={holidayOptional}
                onChange={(e) => setHolidayOptional(e.target.checked)}
              />
              Optional Holiday
            </label>
            <Button type="submit" className="w-fit">
              <CalendarPlus className="mr-1 h-4 w-4" />
              Create Holiday
            </Button>
          </form>
        </CardContent>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Holidays ({data?.holidays.length ?? 0})</CardTitle>
          </CardHeader>
          <CardContent className="divide-y">
            {loading ? (
              <p className="text-sm text-muted-foreground">Loading...</p>
            ) : (
              (data?.holidays ?? []).map((h) => (
                <div
                  key={h.id}
                  className="flex items-center justify-between py-2.5 text-sm"
                >
                  <div>
                    <p className="font-medium">{h.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {h.date.slice(0, 10)} ·{" "}
                      {h.isOptional ? "Optional" : "Mandatory"}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    {h.isOptional && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => void handleSelectOptional(h.id)}
                      >
                        <Check className="mr-1 h-3 w-3" />
                        Select
                      </Button>
                    )}
                    <Button
                      size="sm"
                      variant="ghost"
                      className="text-destructive hover:text-destructive"
                      onClick={() => void handleDeleteHoliday(h.id)}
                      title="Delete holiday"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Company Events ({data?.events.length ?? 0})</CardTitle>
          </CardHeader>
          <CardContent className="divide-y">
            {loading ? (
              <p className="text-sm text-muted-foreground">Loading...</p>
            ) : (
              (data?.events ?? []).map((ev) => (
                <div
                  key={ev.id}
                  className="flex items-center justify-between py-2.5 text-sm"
                >
                  <div>
                    <p className="font-medium">{ev.title}</p>
                    <p className="text-xs text-muted-foreground">
                      {ev.category} · {new Date(ev.startAt).toLocaleString()} ·{" "}
                      {ev._count?.registrations ?? 0} registered
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    {ev.requiresRegistration && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => void handleRegister(ev.id)}
                      >
                        Register
                      </Button>
                    )}
                    <Button
                      size="sm"
                      variant="ghost"
                      className="text-destructive hover:text-destructive"
                      onClick={() => void handleDeleteEvent(ev.id)}
                      title="Delete event"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
