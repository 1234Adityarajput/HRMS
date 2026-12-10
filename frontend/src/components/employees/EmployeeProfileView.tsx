"use client";
import { isFullAccessRole } from "@/types/auth";

import * as React from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Building2,
  Camera,
  Edit,
  GitFork,
  Mail,
  MapPin,
  Phone,
  Power,
  Shield,
  UserCheck,
} from "lucide-react";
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { ErrorState } from "@/components/shared/ErrorState";
import { LoadingState } from "@/components/shared/LoadingState";
import { EmployeeFormDialog } from "@/components/employees/EmployeeFormDialog";
import { PageHeader } from "@/layouts/PageHeader";
import {
  fetchBranches,
  fetchDepartments,
  fetchDesignations,
  fetchEmployeeDetail,
  fetchEmployees,
  updateEmployeeStatus,
  uploadEmployeePhoto,
} from "@/services/hrms.service";
import { resolveBackendUrl } from "@/services/http-client";
import type { AuthenticatedUser } from "@/types/auth";
import type {
  BranchItem,
  DepartmentSummary,
  DesignationSummary,
  EmployeeDetail,
  EmployeeSummary,
} from "@/types/hrms";

export function EmployeeProfileView({
  employeeId,
  user,
}: {
  employeeId: string;
  user: AuthenticatedUser;
}) {
  const isAdmin = isFullAccessRole(user.role);
  const canUploadPhoto = isAdmin || user.employeeId === employeeId;

  const [employee, setEmployee] = React.useState<EmployeeDetail | null>(null);
  const [departments, setDepartments] = React.useState<DepartmentSummary[]>([]);
  const [designations, setDesignations] = React.useState<DesignationSummary[]>([]);
  const [branches, setBranches] = React.useState<BranchItem[]>([]);
  const [managers, setManagers] = React.useState<EmployeeSummary[]>([]);

  const [isLoading, setIsLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [reloadKey, setReloadKey] = React.useState(0);
  const [editOpen, setEditOpen] = React.useState(false);
  const [statusDialogOpen, setStatusDialogOpen] = React.useState(false);
  const [statusSaving, setStatusSaving] = React.useState(false);
  const [uploadingPhoto, setUploadingPhoto] = React.useState(false);

  const fileInputRef = React.useRef<HTMLInputElement>(null);

  const loadData = React.useCallback(() => {
    setIsLoading(true);
    setError(null);
    setReloadKey((k) => k + 1);
  }, []);

  React.useEffect(() => {
    let cancelled = false;
    async function run() {
      try {
        const empRes = await fetchEmployeeDetail(employeeId);
        if (cancelled) return;
        if (!empRes.success) {
          setError(empRes.error.message);
          return;
        }
        setEmployee(empRes.data);

        if (isAdmin) {
          const [deptRes, desigRes, branchRes, mgrRes] = await Promise.all([
            fetchDepartments({ pageSize: 100 }),
            fetchDesignations({ pageSize: 100 }),
            fetchBranches(),
            fetchEmployees({ pageSize: 100, isActive: true }),
          ]);
          if (cancelled) return;
          if (deptRes.success) setDepartments(deptRes.data);
          if (desigRes.success) setDesignations(desigRes.data);
          if (branchRes.success) setBranches(branchRes.data);
          if (mgrRes.success) setManagers(mgrRes.data);
        }
      } catch {
        if (!cancelled) setError("Failed to load employee profile.");
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    }
    void run();
    return () => {
      cancelled = true;
    };
  }, [employeeId, isAdmin, reloadKey]);

  async function handlePhotoSelected(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || !employee) return;
    setUploadingPhoto(true);
    const res = await uploadEmployeePhoto(employee.id, file);
    setUploadingPhoto(false);
    e.target.value = "";

    if (!res.success || !res.data) {
      toast.error("Photo upload failed", {
        description: res.error?.message ?? "Ensure PNG/JPEG/WebP under 5 MB.",
      });
      return;
    }

    toast.success("Profile photo updated");
    setEmployee((prev) =>
      prev ? { ...prev, avatarUrl: res.data!.avatarUrl } : prev
    );
  }

  async function handleToggleStatus() {
    if (!employee) return;
    setStatusSaving(true);
    const nextActive = !employee.isActive;
    const res = await updateEmployeeStatus(employee.id, {
      employmentStatus: nextActive ? "ACTIVE" : "RESIGNED",
      isActive: nextActive,
    });
    setStatusSaving(false);

    if (!res.success) {
      toast.error("Status update failed", { description: res.error.message });
      return;
    }

    toast.success(nextActive ? "Employee activated" : "Employee deactivated");
    setEmployee(res.data);
    setStatusDialogOpen(false);
  }

  if (isLoading) return <LoadingState variant="page" />;
  if (error || !employee) {
    return (
      <ErrorState
        title="Profile unavailable"
        description={error ?? "Employee record could not be loaded."}
        onRetry={() => void loadData()}
      />
    );
  }

  const fullName = [employee.firstName, employee.middleName, employee.lastName]
    .filter(Boolean)
    .join(" ");

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2">
        <Button asChild variant="ghost" size="sm">
          <Link href={user.role === "MANAGER" ? "/team" : "/employees"}>
            <ArrowLeft className="size-4" />
            Back
          </Link>
        </Button>
      </div>

      <PageHeader
        title={fullName}
        description={`${employee.employeeCode} · ${employee.designation?.title ?? "No designation"} · ${employee.department?.name ?? "No department"}`}
        badge={
          <Badge variant={employee.isActive ? "success" : "destructive"}>
            {employee.employmentStatus.replace("_", " ")}
          </Badge>
        }
        actions={
          isAdmin && (
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setStatusDialogOpen(true)}
              >
                <Power className="size-4" />
                {employee.isActive ? "Deactivate" : "Reactivate"}
              </Button>
              <Button type="button" onClick={() => setEditOpen(true)}>
                <Edit className="size-4" />
                Edit Profile
              </Button>
            </div>
          )
        }
      />

      <Card>
        <CardContent className="flex flex-col gap-6 p-6 sm:flex-row sm:items-center">
          <div className="relative flex flex-col items-center gap-2">
            <Avatar className="size-24 border-2 border-primary/20">
              {employee.avatarUrl && (
                <AvatarImage
                  src={resolveBackendUrl(employee.avatarUrl)}
                  alt={fullName}
                />
              )}
              <AvatarFallback className="text-xl">
                {employee.firstName[0]}
                {employee.lastName[0]}
              </AvatarFallback>
            </Avatar>
            {canUploadPhoto && (
              <>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={(e) => void handlePhotoSelected(e)}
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
                  {uploadingPhoto ? "Uploading..." : "Change Photo"}
                </Button>
              </>
            )}
          </div>

          <div className="grid flex-1 grid-cols-1 gap-3 text-sm sm:grid-cols-2 lg:grid-cols-3">
            <div className="flex items-center gap-2 text-muted-foreground">
              <Mail className="size-4 text-primary" />
              <span className="truncate text-foreground font-medium">
                {employee.workEmail}
              </span>
            </div>
            <div className="flex items-center gap-2 text-muted-foreground">
              <Phone className="size-4 text-primary" />
              <span className="text-foreground">
                {employee.workPhone ?? employee.phone ?? "No phone"}
              </span>
            </div>
            <div className="flex items-center gap-2 text-muted-foreground">
              <Building2 className="size-4 text-primary" />
              <span className="text-foreground">
                {employee.branch?.name ?? "Headquarters"} ({employee.workMode})
              </span>
            </div>
            <div className="flex items-center gap-2 text-muted-foreground">
              <MapPin className="size-4 text-primary" />
              <span className="text-foreground">
                {employee.workLocation ?? employee.city ?? "Not specified"}
              </span>
            </div>
            <div className="flex items-center gap-2 text-muted-foreground">
              <UserCheck className="size-4 text-primary" />
              <span className="text-foreground">
                Joined {new Date(employee.joiningDate).toLocaleDateString()}
              </span>
            </div>
            <div className="flex items-center gap-2 text-muted-foreground">
              <Shield className="size-4 text-primary" />
              <span className="text-foreground">
                {employee.user
                  ? `${employee.user.role.code} (${employee.user.status})`
                  : "No login account"}
              </span>
            </div>
          </div>
        </CardContent>
      </Card>

      <Tabs defaultValue="professional">
        <TabsList>
          <TabsTrigger value="professional">Professional</TabsTrigger>
          <TabsTrigger value="personal">Personal &amp; Emergency</TabsTrigger>
          <TabsTrigger value="reporting">Reporting Hierarchy</TabsTrigger>
          <TabsTrigger value="additional">Qualifications &amp; Skills</TabsTrigger>
        </TabsList>

        <TabsContent value="professional">
          <Card>
            <CardHeader>
              <CardTitle>Professional Information</CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-1 gap-4 text-sm sm:grid-cols-2 lg:grid-cols-3">
              <InfoField label="Employee Code" value={employee.employeeCode} />
              <InfoField label="Official Email" value={employee.workEmail} />
              <InfoField label="Official Phone" value={employee.workPhone} />
              <InfoField
                label="Department"
                value={employee.department?.name}
              />
              <InfoField
                label="Designation"
                value={employee.designation?.title}
              />
              <InfoField label="Branch" value={employee.branch?.name} />
              <InfoField
                label="Employment Type"
                value={employee.employmentType.replace("_", " ")}
              />
              <InfoField
                label="Employment Status"
                value={employee.employmentStatus.replace("_", " ")}
              />
              <InfoField label="Work Location" value={employee.workLocation} />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="personal">
          <Card>
            <CardHeader>
              <CardTitle>Personal &amp; Emergency Contact</CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-1 gap-4 text-sm sm:grid-cols-2 lg:grid-cols-3">
              <InfoField label="Personal Email" value={employee.personalEmail} />
              <InfoField label="Personal Phone" value={employee.phone} />
              <InfoField
                label="Date of Birth"
                value={
                  employee.dateOfBirth
                    ? new Date(employee.dateOfBirth).toLocaleDateString()
                    : null
                }
              />
              <InfoField label="Gender" value={employee.gender} />
              <InfoField
                label="Address"
                value={[
                  employee.addressLine1,
                  employee.city,
                  employee.state,
                  employee.country,
                  employee.postalCode,
                ]
                  .filter(Boolean)
                  .join(", ")}
              />
              <InfoField
                label="Emergency Contact"
                value={
                  employee.emergencyContactName
                    ? `${employee.emergencyContactName} (${employee.emergencyContactRelation ?? "Contact"}) · ${employee.emergencyContactPhone ?? ""}`
                    : null
                }
              />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="reporting">
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <GitFork className="size-4 text-primary" />
                  Reports To
                </CardTitle>
                <CardDescription>Active reporting managers</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {employee.managers.length === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    No reporting manager assigned.
                  </p>
                ) : (
                  employee.managers.map((m) => (
                    <div
                      key={m.id}
                      className="flex items-center justify-between rounded-lg border border-border p-3 text-sm"
                    >
                      <div>
                        <p className="font-semibold text-foreground">
                          {m.manager.firstName} {m.manager.lastName}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {m.manager.employeeCode} · {m.manager.workEmail}
                        </p>
                      </div>
                      <Badge variant="default">{m.reportingType}</Badge>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Direct &amp; Dotted-Line Subordinates</CardTitle>
                <CardDescription>
                  Employees reporting to {employee.firstName}
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {employee.subordinates.length === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    No direct subordinates assigned.
                  </p>
                ) : (
                  employee.subordinates.map((sub) => (
                    <div
                      key={sub.id}
                      className="flex items-center justify-between rounded-lg border border-border p-3 text-sm"
                    >
                      <div>
                        <p className="font-semibold text-foreground">
                          {sub.employee.firstName} {sub.employee.lastName}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {sub.employee.designation?.title ?? "No designation"}
                        </p>
                      </div>
                      <Badge variant="secondary">{sub.reportingType}</Badge>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="additional">
          <Card>
            <CardHeader>
              <CardTitle>Additional Information</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 text-sm">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <InfoField
                  label="Highest Qualification"
                  value={employee.highestQualification}
                />
                <InfoField
                  label="Total Experience"
                  value={
                    employee.experienceYears !== null &&
                    employee.experienceYears !== undefined
                      ? `${employee.experienceYears} year(s)`
                      : null
                  }
                />
              </div>

              <div className="space-y-1.5">
                <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                  Skills
                </p>
                {employee.skills.length === 0 ? (
                  <p className="text-muted-foreground">No skills listed</p>
                ) : (
                  <div className="flex flex-wrap gap-1.5">
                    {employee.skills.map((skill) => (
                      <Badge key={skill} variant="secondary">
                        {skill}
                      </Badge>
                    ))}
                  </div>
                )}
              </div>

              {employee.notes && (
                <div className="space-y-1">
                  <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                    Notes
                  </p>
                  <p className="whitespace-pre-wrap rounded-lg border border-border bg-muted/30 p-3 text-foreground">
                    {employee.notes}
                  </p>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {isAdmin && (
        <EmployeeFormDialog
          open={editOpen}
          onOpenChange={setEditOpen}
          mode="edit"
          initialEmployee={employee}
          departments={departments}
          designations={designations}
          branches={branches}
          managers={managers}
          currentUserRole={user.role}
          onSaved={(updated) => setEmployee(updated)}
        />
      )}

      <ConfirmDialog
        open={statusDialogOpen}
        onOpenChange={setStatusDialogOpen}
        title={
          employee.isActive
            ? "Deactivate Employee Account"
            : "Reactivate Employee Account"
        }
        description={
          employee.isActive
            ? `Are you sure you want to deactivate ${fullName}? Their login session will be blocked immediately.`
            : `Restore active employment and login access for ${fullName}?`
        }
        confirmLabel={employee.isActive ? "Deactivate" : "Reactivate"}
        variant={employee.isActive ? "destructive" : "default"}
        isLoading={statusSaving}
        onConfirm={handleToggleStatus}
      />
    </div>
  );
}

function InfoField({
  label,
  value,
}: {
  label: string;
  value?: string | null;
}) {
  return (
    <div className="space-y-1">
      <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
        {label}
      </p>
      <p className="font-medium text-foreground">{value || "—"}</p>
    </div>
  );
}
