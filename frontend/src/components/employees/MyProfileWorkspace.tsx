"use client";

import * as React from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Camera, Save, UserCircle } from "lucide-react";
import { toast } from "sonner";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { EmptyState } from "@/components/shared/EmptyState";
import { ErrorState } from "@/components/shared/ErrorState";
import { LoadingState } from "@/components/shared/LoadingState";
import { PageHeader } from "@/layouts/PageHeader";
import { selfProfileFormSchema } from "@/lib/validators";
import {
  fetchOwnProfile,
  updateOwnProfile,
  uploadEmployeePhoto,
} from "@/services/hrms.service";
import { resolveBackendUrl } from "@/services/http-client";
import type { EmployeeDetail } from "@/types/hrms";

type SelfProfileValues = z.infer<typeof selfProfileFormSchema>;

export function MyProfileWorkspace() {
  const [profile, setProfile] = React.useState<EmployeeDetail | null>(null);
  const [isLoading, setIsLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [reloadKey, setReloadKey] = React.useState(0);
  const [uploadingPhoto, setUploadingPhoto] = React.useState(false);
  const fileInputRef = React.useRef<HTMLInputElement>(null);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<SelfProfileValues>({
    resolver: zodResolver(selfProfileFormSchema),
  });

  const loadProfile = React.useCallback(() => {
    setIsLoading(true);
    setError(null);
    setReloadKey((k) => k + 1);
  }, []);

  React.useEffect(() => {
    let cancelled = false;
    async function run() {
      try {
        const res = await fetchOwnProfile();
        if (cancelled) return;
        if (!res.success) {
          setError(res.error.message);
        } else {
          setProfile(res.data);
          reset({
            personalEmail: res.data.personalEmail ?? "",
            phone: res.data.phone ?? "",
            addressLine1: res.data.addressLine1 ?? "",
            addressLine2: res.data.addressLine2 ?? "",
            city: res.data.city ?? "",
            state: res.data.state ?? "",
            country: res.data.country ?? "",
            postalCode: res.data.postalCode ?? "",
            emergencyContactName: res.data.emergencyContactName ?? "",
            emergencyContactRelation: res.data.emergencyContactRelation ?? "",
            emergencyContactPhone: res.data.emergencyContactPhone ?? "",
            highestQualification: res.data.highestQualification ?? "",
            skillsText: res.data.skills.join(", "),
          });
        }
      } catch {
        if (!cancelled) setError("Failed to fetch your employee profile.");
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    }
    void run();
    return () => {
      cancelled = true;
    };
  }, [reset, reloadKey]);

  async function onSubmit(values: SelfProfileValues) {
    const skills = (values.skillsText ?? "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

    const res = await updateOwnProfile({
      personalEmail: values.personalEmail || undefined,
      phone: values.phone || undefined,
      addressLine1: values.addressLine1 || undefined,
      addressLine2: values.addressLine2 || undefined,
      city: values.city || undefined,
      state: values.state || undefined,
      country: values.country || undefined,
      postalCode: values.postalCode || undefined,
      emergencyContactName: values.emergencyContactName || undefined,
      emergencyContactRelation: values.emergencyContactRelation || undefined,
      emergencyContactPhone: values.emergencyContactPhone || undefined,
      highestQualification: values.highestQualification || undefined,
      skills,
    });

    if (!res.success) {
      toast.error("Update failed", { description: res.error.message });
      return;
    }

    setProfile(res.data);
    toast.success("Personal details saved");
  }

  async function handlePhotoUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || !profile) return;
    setUploadingPhoto(true);
    const res = await uploadEmployeePhoto(profile.id, file);
    setUploadingPhoto(false);
    e.target.value = "";

    if (!res.success || !res.data) {
      toast.error("Photo upload failed", {
        description: res.error?.message ?? "Use PNG, JPEG, or WebP under 5 MB.",
      });
      return;
    }

    setProfile((prev) =>
      prev ? { ...prev, avatarUrl: res.data!.avatarUrl } : prev
    );
    toast.success("Profile photo updated");
  }

  if (isLoading) return <LoadingState variant="page" />;
  if (error && !profile) {
    return (
      <EmptyState
        icon={UserCircle}
        title="Profile unavailable"
        description={error}
      />
    );
  }
  if (!profile) {
    return (
      <ErrorState
        title="Profile not found"
        onRetry={() => void loadProfile()}
      />
    );
  }

  const fullName = `${profile.firstName} ${profile.lastName}`;
  const primaryManager =
    profile.managers.find((m) => m.reportingType === "PRIMARY")?.manager ??
    profile.managers[0]?.manager;

  return (
    <div className="space-y-6">
      <PageHeader
        title="My Profile"
        description="View your official employment records and update permitted personal contact details"
        badge={<Badge variant="default">{profile.employeeCode}</Badge>}
      />

      <Card>
        <CardContent className="flex flex-col gap-6 p-6 sm:flex-row sm:items-center">
          <div className="flex flex-col items-center gap-2">
            <Avatar className="size-20 border-2 border-primary/20">
              {profile.avatarUrl && (
                <AvatarImage
                  src={resolveBackendUrl(profile.avatarUrl)}
                  alt={fullName}
                />
              )}
              <AvatarFallback className="text-lg">
                {profile.firstName[0]}
                {profile.lastName[0]}
              </AvatarFallback>
            </Avatar>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={(e) => void handlePhotoUpload(e)}
              className="hidden"
            />
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={uploadingPhoto}
              onClick={() => fileInputRef.current?.click()}
            >
              <Camera className="size-3.5" />
              {uploadingPhoto ? "Uploading..." : "Update Photo"}
            </Button>
          </div>

          <div className="grid flex-1 grid-cols-1 gap-3 text-sm sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <p className="text-xs text-muted-foreground">Official Name</p>
              <p className="font-semibold text-foreground">{fullName}</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Official Email</p>
              <p className="font-medium text-foreground">{profile.workEmail}</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Department</p>
              <p className="font-medium text-foreground">
                {profile.department?.name ?? "Unassigned"}
              </p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Designation</p>
              <p className="font-medium text-foreground">
                {profile.designation?.title ?? "Unassigned"}
              </p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Reporting Manager</p>
              <p className="font-medium text-foreground">
                {primaryManager
                  ? `${primaryManager.firstName} ${primaryManager.lastName}`
                  : "Not assigned"}
              </p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Joining Date</p>
              <p className="font-medium text-foreground">
                {new Date(profile.joiningDate).toLocaleDateString()}
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Editable Personal Information</CardTitle>
          <CardDescription>
            Official department, designation, and employee code changes require
            an HR Administrator.
          </CardDescription>
        </CardHeader>
        <form onSubmit={handleSubmit(onSubmit)} noValidate>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="personalEmail">Personal Email</Label>
                <Input
                  id="personalEmail"
                  type="email"
                  {...register("personalEmail")}
                />
                {errors.personalEmail && (
                  <p className="text-xs text-destructive">
                    {errors.personalEmail.message}
                  </p>
                )}
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="phone">Personal Phone</Label>
                <Input id="phone" {...register("phone")} />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="addressLine1">Address Line 1</Label>
                <Input id="addressLine1" {...register("addressLine1")} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="addressLine2">Address Line 2</Label>
                <Input id="addressLine2" {...register("addressLine2")} />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <Input placeholder="City" {...register("city")} />
              <Input placeholder="State" {...register("state")} />
              <Input placeholder="Country" {...register("country")} />
              <Input placeholder="Postal Code" {...register("postalCode")} />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label htmlFor="emergencyContactName">
                  Emergency Contact Name
                </Label>
                <Input
                  id="emergencyContactName"
                  {...register("emergencyContactName")}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="emergencyContactRelation">Relationship</Label>
                <Input
                  id="emergencyContactRelation"
                  {...register("emergencyContactRelation")}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="emergencyContactPhone">Emergency Phone</Label>
                <Input
                  id="emergencyContactPhone"
                  {...register("emergencyContactPhone")}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="highestQualification">
                  Highest Qualification
                </Label>
                <Input
                  id="highestQualification"
                  {...register("highestQualification")}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="skillsText">Skills (comma-separated)</Label>
                <Input id="skillsText" {...register("skillsText")} />
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <Button type="submit" disabled={isSubmitting}>
                <Save className="size-4" />
                {isSubmitting ? "Saving..." : "Save Personal Details"}
              </Button>
            </div>
          </CardContent>
        </form>
      </Card>
    </div>
  );
}
