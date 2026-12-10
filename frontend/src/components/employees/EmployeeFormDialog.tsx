"use client";

import * as React from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { employeeFormSchema, passwordPolicySchema } from "@/lib/validators";
import { createEmployee, updateEmployee } from "@/services/hrms.service";
import type { SystemRole } from "@/types/auth";
import type {
  BranchItem,
  DepartmentSummary,
  DesignationSummary,
  EmployeeDetail,
  EmployeeSummary,
} from "@/types/hrms";

type EmployeeFormValues = z.input<typeof employeeFormSchema>;

export interface EmployeeFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  mode: "create" | "edit";
  initialEmployee?: EmployeeDetail | null;
  departments: DepartmentSummary[];
  designations: DesignationSummary[];
  branches: BranchItem[];
  managers: EmployeeSummary[];
  currentUserRole?: SystemRole;
  onSaved: (employee: EmployeeDetail) => void;
}

const SELECT_CLASS =
  "flex h-9 w-full rounded-lg border border-input bg-card px-3 py-1.5 text-sm text-foreground shadow-xs outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/20";

export function EmployeeFormDialog({
  open,
  onOpenChange,
  mode,
  initialEmployee,
  departments,
  designations,
  branches,
  managers,
  currentUserRole,
  onSaved,
}: EmployeeFormDialogProps) {
  const canCreateAdmin = currentUserRole === "SUPER_ADMIN";
  const canCreateHr =
    currentUserRole === "SUPER_ADMIN" || currentUserRole === "ADMIN";
  const primaryManagerId =
    initialEmployee?.managers.find((m) => m.reportingType === "PRIMARY")
      ?.manager.id ?? "";

  const {
    register,
    handleSubmit,
    control,
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<EmployeeFormValues>({
    resolver: zodResolver(employeeFormSchema),
    defaultValues: {
      employeeCode: "",
      firstName: "",
      middleName: "",
      lastName: "",
      workEmail: "",
      personalEmail: "",
      phone: "",
      workPhone: "",
      dateOfBirth: "",
      gender: "",
      addressLine1: "",
      city: "",
      state: "",
      country: "",
      postalCode: "",
      emergencyContactName: "",
      emergencyContactRelation: "",
      emergencyContactPhone: "",
      branchId: "",
      departmentId: "",
      designationId: "",
      reportingManagerId: "",
      joiningDate: new Date().toISOString().slice(0, 10),
      employmentType: "FULL_TIME",
      employmentStatus: "ACTIVE",
      workMode: "ONSITE",
      workLocation: "",
      highestQualification: "",
      experienceYears: "",
      skillsText: "",
      notes: "",
      createUserAccount: false,
      accountRole: "EMPLOYEE",
      accountPassword: "",
    },
  });

  React.useEffect(() => {
    if (!open) return;
    if (mode === "edit" && initialEmployee) {
      reset({
        employeeCode: initialEmployee.employeeCode,
        firstName: initialEmployee.firstName,
        middleName: initialEmployee.middleName ?? "",
        lastName: initialEmployee.lastName,
        workEmail: initialEmployee.workEmail,
        personalEmail: initialEmployee.personalEmail ?? "",
        phone: initialEmployee.phone ?? "",
        workPhone: initialEmployee.workPhone ?? "",
        dateOfBirth: initialEmployee.dateOfBirth
          ? initialEmployee.dateOfBirth.slice(0, 10)
          : "",
        gender: initialEmployee.gender ?? "",
        addressLine1: initialEmployee.addressLine1 ?? "",
        city: initialEmployee.city ?? "",
        state: initialEmployee.state ?? "",
        country: initialEmployee.country ?? "",
        postalCode: initialEmployee.postalCode ?? "",
        emergencyContactName: initialEmployee.emergencyContactName ?? "",
        emergencyContactRelation:
          initialEmployee.emergencyContactRelation ?? "",
        emergencyContactPhone: initialEmployee.emergencyContactPhone ?? "",
        branchId: initialEmployee.branch?.id ?? "",
        departmentId: initialEmployee.department?.id ?? "",
        designationId: initialEmployee.designation?.id ?? "",
        reportingManagerId: primaryManagerId,
        joiningDate: initialEmployee.joiningDate.slice(0, 10),
        employmentType: initialEmployee.employmentType,
        employmentStatus: initialEmployee.employmentStatus,
        workMode: initialEmployee.workMode,
        workLocation: initialEmployee.workLocation ?? "",
        highestQualification: initialEmployee.highestQualification ?? "",
        experienceYears:
          initialEmployee.experienceYears !== null &&
          initialEmployee.experienceYears !== undefined
            ? String(initialEmployee.experienceYears)
            : "",
        skillsText: initialEmployee.skills.join(", "),
        notes: initialEmployee.notes ?? "",
        createUserAccount: false,
        accountRole: initialEmployee.user?.role.code ?? "EMPLOYEE",
        accountPassword: "",
      });
    } else if (mode === "create") {
      reset({
        employeeCode: "",
        firstName: "",
        middleName: "",
        lastName: "",
        workEmail: "",
        personalEmail: "",
        phone: "",
        workPhone: "",
        dateOfBirth: "",
        gender: "",
        addressLine1: "",
        city: "",
        state: "",
        country: "",
        postalCode: "",
        emergencyContactName: "",
        emergencyContactRelation: "",
        emergencyContactPhone: "",
        branchId: branches.find((b) => b.isHeadquarters)?.id ?? "",
        departmentId: "",
        designationId: "",
        reportingManagerId: "",
        joiningDate: new Date().toISOString().slice(0, 10),
        employmentType: "FULL_TIME",
        employmentStatus: "ACTIVE",
        workMode: "ONSITE",
        workLocation: "",
        highestQualification: "",
        experienceYears: "",
        skillsText: "",
        notes: "",
        createUserAccount: true,
        accountRole: "EMPLOYEE",
        accountPassword: "",
      });
    }
  }, [open, mode, initialEmployee, primaryManagerId, branches, reset]);

  const createAccountEnabled = useWatch({
    control,
    name: "createUserAccount",
  });

  async function onSubmit(values: EmployeeFormValues) {
    if (mode === "create" && values.createUserAccount) {
      const pwCheck = passwordPolicySchema.safeParse(values.accountPassword ?? "");
      if (!pwCheck.success) {
        setError("accountPassword", {
          message: pwCheck.error.issues[0]?.message ?? "Invalid password",
        });
        return;
      }
    }

    const skills = (values.skillsText ?? "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

    const payload: Record<string, unknown> = {
      employeeCode: values.employeeCode,
      firstName: values.firstName,
      middleName: values.middleName || undefined,
      lastName: values.lastName,
      workEmail: values.workEmail,
      personalEmail: values.personalEmail || undefined,
      phone: values.phone || undefined,
      workPhone: values.workPhone || undefined,
      dateOfBirth: values.dateOfBirth || undefined,
      gender: values.gender || undefined,
      addressLine1: values.addressLine1 || undefined,
      city: values.city || undefined,
      state: values.state || undefined,
      country: values.country || undefined,
      postalCode: values.postalCode || undefined,
      emergencyContactName: values.emergencyContactName || undefined,
      emergencyContactRelation: values.emergencyContactRelation || undefined,
      emergencyContactPhone: values.emergencyContactPhone || undefined,
      branchId: values.branchId || null,
      departmentId: values.departmentId || null,
      designationId: values.designationId || null,
      reportingManagerId: values.reportingManagerId || null,
      joiningDate: values.joiningDate,
      employmentType: values.employmentType,
      employmentStatus: values.employmentStatus,
      workMode: values.workMode,
      workLocation: values.workLocation || undefined,
      highestQualification: values.highestQualification || undefined,
      experienceYears: values.experienceYears
        ? Number(values.experienceYears)
        : null,
      skills,
      notes: values.notes || undefined,
      accountRole: values.accountRole,
    };

    if (mode === "create") {
      payload.createUserAccount = Boolean(values.createUserAccount);
      if (values.createUserAccount) {
        payload.accountPassword = values.accountPassword;
      }
    }

    const res =
      mode === "create"
        ? await createEmployee(payload)
        : await updateEmployee(initialEmployee!.id, payload);

    if (!res.success) {
      toast.error(
        mode === "create" ? "Failed to create employee" : "Failed to update employee",
        { description: res.error.message }
      );
      return;
    }

    toast.success(
      mode === "create"
        ? "Employee created successfully"
        : "Employee updated successfully"
    );
    onSaved(res.data);
    onOpenChange(false);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>
            {mode === "create" ? "Add New Employee" : "Edit Employee Profile"}
          </DialogTitle>
          <DialogDescription>
            {mode === "create"
              ? "Register an employee record and optionally provision their HRMS login credentials."
              : `Update records for ${initialEmployee?.employeeCode ?? ""}`}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <Tabs defaultValue="professional">
            <TabsList className="w-full justify-start">
              <TabsTrigger value="professional">Professional</TabsTrigger>
              <TabsTrigger value="personal">Personal &amp; Contact</TabsTrigger>
              <TabsTrigger value="additional">Additional &amp; Account</TabsTrigger>
            </TabsList>

            <TabsContent value="professional" className="space-y-4 pt-2">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="space-y-1.5">
                  <Label htmlFor="employeeCode">Employee Code *</Label>
                  <Input
                    id="employeeCode"
                    placeholder="EMP-1002"
                    {...register("employeeCode")}
                  />
                  {errors.employeeCode && (
                    <p className="text-xs text-destructive">
                      {errors.employeeCode.message}
                    </p>
                  )}
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="firstName">First Name *</Label>
                  <Input id="firstName" {...register("firstName")} />
                  {errors.firstName && (
                    <p className="text-xs text-destructive">
                      {errors.firstName.message}
                    </p>
                  )}
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="lastName">Last Name *</Label>
                  <Input id="lastName" {...register("lastName")} />
                  {errors.lastName && (
                    <p className="text-xs text-destructive">
                      {errors.lastName.message}
                    </p>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="workEmail">Official Email *</Label>
                  <Input
                    id="workEmail"
                    type="email"
                    placeholder="employee@company.com"
                    {...register("workEmail")}
                  />
                  {errors.workEmail && (
                    <p className="text-xs text-destructive">
                      {errors.workEmail.message}
                    </p>
                  )}
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="workPhone">Official Phone</Label>
                  <Input id="workPhone" {...register("workPhone")} />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="space-y-1.5">
                  <Label htmlFor="departmentId">Department</Label>
                  <select
                    id="departmentId"
                    className={SELECT_CLASS}
                    {...register("departmentId")}
                  >
                    <option value="">Unassigned</option>
                    {departments
                      .filter((d) => d.isActive)
                      .map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.name} ({d.code})
                        </option>
                      ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="designationId">Designation</Label>
                  <select
                    id="designationId"
                    className={SELECT_CLASS}
                    {...register("designationId")}
                  >
                    <option value="">Unassigned</option>
                    {designations
                      .filter((d) => d.isActive)
                      .map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.title} (L{d.level})
                        </option>
                      ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="reportingManagerId">Reporting Manager</Label>
                  <select
                    id="reportingManagerId"
                    className={SELECT_CLASS}
                    {...register("reportingManagerId")}
                  >
                    <option value="">None assigned</option>
                    {managers
                      .filter((m) => m.id !== initialEmployee?.id && m.isActive)
                      .map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.firstName} {m.lastName} ({m.employeeCode})
                        </option>
                      ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
                <div className="space-y-1.5">
                  <Label htmlFor="joiningDate">Joining Date *</Label>
                  <Input
                    id="joiningDate"
                    type="date"
                    {...register("joiningDate")}
                  />
                  {errors.joiningDate && (
                    <p className="text-xs text-destructive">
                      {errors.joiningDate.message}
                    </p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="employmentType">Employment Type</Label>
                  <select
                    id="employmentType"
                    className={SELECT_CLASS}
                    {...register("employmentType")}
                  >
                    <option value="FULL_TIME">Full Time</option>
                    <option value="PART_TIME">Part Time</option>
                    <option value="CONTRACT">Contract</option>
                    <option value="INTERN">Intern</option>
                    <option value="CONSULTANT">Consultant</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="employmentStatus">Status</Label>
                  <select
                    id="employmentStatus"
                    className={SELECT_CLASS}
                    {...register("employmentStatus")}
                  >
                    <option value="ACTIVE">Active</option>
                    <option value="PROBATION">Probation</option>
                    <option value="ON_LEAVE">On Leave</option>
                    <option value="NOTICE_PERIOD">Notice Period</option>
                    <option value="RESIGNED">Resigned</option>
                    <option value="TERMINATED">Terminated</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="workMode">Work Mode</Label>
                  <select
                    id="workMode"
                    className={SELECT_CLASS}
                    {...register("workMode")}
                  >
                    <option value="ONSITE">On-site</option>
                    <option value="HYBRID">Hybrid</option>
                    <option value="REMOTE">Remote</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="branchId">Branch</Label>
                  <select
                    id="branchId"
                    className={SELECT_CLASS}
                    {...register("branchId")}
                  >
                    <option value="">None</option>
                    {branches.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name} ({b.code})
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="workLocation">Work Location</Label>
                  <Input
                    id="workLocation"
                    placeholder="e.g. Bengaluru Tower B"
                    {...register("workLocation")}
                  />
                </div>
              </div>
            </TabsContent>

            <TabsContent value="personal" className="space-y-4 pt-2">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="space-y-1.5">
                  <Label htmlFor="middleName">Middle Name</Label>
                  <Input id="middleName" {...register("middleName")} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="dateOfBirth">Date of Birth</Label>
                  <Input
                    id="dateOfBirth"
                    type="date"
                    {...register("dateOfBirth")}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="gender">Gender</Label>
                  <select
                    id="gender"
                    className={SELECT_CLASS}
                    {...register("gender")}
                  >
                    <option value="">Unspecified</option>
                    <option value="MALE">Male</option>
                    <option value="FEMALE">Female</option>
                    <option value="NON_BINARY">Non-binary</option>
                    <option value="PREFER_NOT_TO_SAY">Prefer not to say</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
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

              <div className="space-y-1.5">
                <Label htmlFor="addressLine1">Address</Label>
                <Input
                  id="addressLine1"
                  placeholder="Street address"
                  {...register("addressLine1")}
                />
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <Input placeholder="City" {...register("city")} />
                <Input placeholder="State" {...register("state")} />
                <Input placeholder="Country" {...register("country")} />
                <Input placeholder="Postal Code" {...register("postalCode")} />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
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
                    placeholder="Spouse / Parent"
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
            </TabsContent>

            <TabsContent value="additional" className="space-y-4 pt-2">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="highestQualification">
                    Highest Qualification
                  </Label>
                  <Input
                    id="highestQualification"
                    placeholder="B.Tech Computer Science"
                    {...register("highestQualification")}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="experienceYears">Experience (Years)</Label>
                  <Input
                    id="experienceYears"
                    type="number"
                    step="0.5"
                    min="0"
                    placeholder="4.5"
                    {...register("experienceYears")}
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="skillsText">Skills (comma-separated)</Label>
                <Input
                  id="skillsText"
                  placeholder="TypeScript, Next.js, PostgreSQL, AWS"
                  {...register("skillsText")}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="notes">HR Notes</Label>
                <textarea
                  id="notes"
                  rows={3}
                  className="flex w-full rounded-lg border border-input bg-card px-3 py-2 text-sm text-foreground shadow-xs outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/20"
                  {...register("notes")}
                />
              </div>

              {mode === "create" ? (
                <div className="space-y-3 rounded-xl border border-border bg-muted/30 p-4">
                  <div className="flex items-center gap-2">
                    <input
                      id="createUserAccount"
                      type="checkbox"
                      className="size-4 rounded border-input accent-primary cursor-pointer"
                      {...register("createUserAccount")}
                    />
                    <Label
                      htmlFor="createUserAccount"
                      className="cursor-pointer"
                    >
                      Provision HRMS Login Account
                    </Label>
                  </div>

                  {createAccountEnabled && (
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div className="space-y-1.5">
                        <Label htmlFor="accountRole">System Role</Label>
                        <select
                          id="accountRole"
                          className={SELECT_CLASS}
                          {...register("accountRole")}
                        >
                          <option value="EMPLOYEE">EMPLOYEE</option>
                          <option value="MANAGER">MANAGER</option>
                          {canCreateHr && <option value="HR">HR</option>}
                          {canCreateAdmin && (
                            <>
                              <option value="ADMIN">ADMIN</option>
                              <option value="SUPER_ADMIN">SUPER_ADMIN</option>
                            </>
                          )}
                        </select>
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="accountPassword">
                          Initial Password *
                        </Label>
                        <Input
                          id="accountPassword"
                          type="password"
                          placeholder="Min 10 chars, upper/lower/num/symbol"
                          {...register("accountPassword")}
                        />
                        {errors.accountPassword && (
                          <p className="text-xs text-destructive">
                            {errors.accountPassword.message}
                          </p>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                initialEmployee?.user && (
                  <div className="space-y-1.5 rounded-xl border border-border bg-muted/30 p-4">
                    <Label htmlFor="accountRole">System Login Role</Label>
                    <select
                      id="accountRole"
                      className={SELECT_CLASS}
                      {...register("accountRole")}
                    >
                      <option value="EMPLOYEE">EMPLOYEE</option>
                      <option value="MANAGER">MANAGER</option>
                      {canCreateHr && <option value="HR">HR</option>}
                      {canCreateAdmin && (
                        <>
                          <option value="ADMIN">ADMIN</option>
                          <option value="SUPER_ADMIN">SUPER_ADMIN</option>
                        </>
                      )}
                    </select>
                  </div>
                )
              )}
            </TabsContent>
          </Tabs>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={isSubmitting}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting
                ? "Saving..."
                : mode === "create"
                  ? "Create Employee"
                  : "Save Changes"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
