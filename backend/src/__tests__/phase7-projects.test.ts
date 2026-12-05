import { describe, expect, it } from "vitest";
import { hasPermission, PERMISSIONS } from "@/lib/permissions/rbac";
import {
  assignProjectMemberSchema,
  createProjectSchema,
  createTaskSchema,
  addTaskDependencySchema,
} from "@/modules/projects/schemas/project.schema";

describe("Phase 7: Project & Task Management", () => {
  it("grants ADMIN and MANAGER project/task management permissions, and EMPLOYEE read permissions", () => {
    expect(hasPermission("ADMIN", PERMISSIONS.PROJECT_MANAGE)).toBe(true);
    expect(hasPermission("MANAGER", PERMISSIONS.PROJECT_MANAGE)).toBe(true);
    expect(hasPermission("MANAGER", PERMISSIONS.TASK_ASSIGN)).toBe(true);
    expect(hasPermission("EMPLOYEE", PERMISSIONS.PROJECT_READ)).toBe(true);
    expect(hasPermission("EMPLOYEE", PERMISSIONS.TASK_READ)).toBe(true);
    expect(hasPermission("EMPLOYEE", PERMISSIONS.PROJECT_MANAGE)).toBe(false);
    expect(hasPermission("EMPLOYEE", PERMISSIONS.WORKLOAD_READ)).toBe(false);
  });

  it("validates createProjectSchema", () => {
    const valid = createProjectSchema.safeParse({
      code: "P7-CORE",
      name: "Core Platform",
      status: "PLANNING",
      priority: "HIGH",
    });
    expect(valid.success).toBe(true);

    const invalid = createProjectSchema.safeParse({
      code: "X",
      name: "A",
    });
    expect(invalid.success).toBe(false);
  });

  it("validates assignProjectMemberSchema allocation bounds (1..100)", () => {
    const valid = assignProjectMemberSchema.safeParse({
      employeeId: "11111111-1111-4111-8111-111111111111",
      role: "Backend Engineer",
      allocationPercentage: 50,
      startDate: "2026-12-01",
    });
    expect(valid.success).toBe(true);

    const tooHigh = assignProjectMemberSchema.safeParse({
      employeeId: "11111111-1111-4111-8111-111111111111",
      role: "Backend Engineer",
      allocationPercentage: 120,
      startDate: "2026-12-01",
    });
    expect(tooHigh.success).toBe(false);
  });

  it("validates createTaskSchema and addTaskDependencySchema", () => {
    const task = createTaskSchema.safeParse({
      projectId: "11111111-1111-4111-8111-111111111111",
      title: "Implement Kanban board",
      priority: "CRITICAL",
      estimatedHours: 8,
    });
    expect(task.success).toBe(true);

    const dep = addTaskDependencySchema.safeParse({
      dependsOnTaskId: "22222222-2222-4222-8222-222222222222",
      type: "BLOCKED_BY",
    });
    expect(dep.success).toBe(true);
  });
});
