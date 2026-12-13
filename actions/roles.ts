"use server";

import { revalidatePath } from "next/cache";
import { RoleFormData, UpdateUserRoleResponse } from "@/types/types";
import {
  ALL_PERMISSIONS,
  isValidPermission,
} from "@/config/permissions";
import { db } from "@/prisma/db";
import { createRoleName } from "@/lib/createRoleName";
import { assertPermission, ForbiddenError } from "@/lib/auth/guards.server";

// ─── Helper ──────────────────────────────────────────────────────────

function validatePermissionList(perms: string[]): string[] {
  return perms.filter((p) => !isValidPermission(p));
}

// ─── Mutations ───────────────────────────────────────────────────────

export async function createRole(data: RoleFormData) {
  try {
    await assertPermission("roles.create");

    const invalid = validatePermissionList(data.permissions);
    if (invalid.length > 0) {
      throw new Error(`Unknown permissions: ${invalid.join(", ")}`);
    }

    const existing = await db.role.findFirst({
      where: { displayName: data.displayName },
    });
    if (existing) throw new Error("A role with this name already exists");

    const role = await db.role.create({
      data: {
        displayName: data.displayName,
        roleName: createRoleName(data.displayName),
        description: data.description,
        permissions: data.permissions,
      },
    });

    revalidatePath("/dashboard/users/roles");
    return { success: true, data: role };
  } catch (error) {
    if (error instanceof ForbiddenError) {
      return { success: false, error: "You don't have permission to create roles." };
    }
    console.error("Error creating role:", error);
    return {
      success: false,
      error: error instanceof Error ? error.message : "Failed to create role",
    };
  }
}

export async function updateRole(id: string, data: Partial<RoleFormData>) {
  try {
    await assertPermission("roles.update");

    if (data.permissions) {
      const invalid = validatePermissionList(data.permissions);
      if (invalid.length > 0) {
        throw new Error(`Unknown permissions: ${invalid.join(", ")}`);
      }
    }

    if (data.displayName) {
      const existing = await db.role.findFirst({
        where: { displayName: data.displayName, NOT: { id } },
      });
      if (existing) throw new Error("A role with this name already exists");
    }

    const role = await db.role.update({
      where: { id },
      data: {
        ...(data.displayName && {
          displayName: data.displayName,
          roleName: createRoleName(data.displayName),
        }),
        ...(data.description !== undefined && { description: data.description }),
        ...(data.permissions && { permissions: data.permissions }),
      },
    });

    revalidatePath("/dashboard/users/roles");
    return { success: true, data: role };
  } catch (error) {
    if (error instanceof ForbiddenError) {
      return { success: false, error: "You don't have permission to update roles." };
    }
    console.error("Error updating role:", error);
    return {
      success: false,
      error: error instanceof Error ? error.message : "Failed to update role",
    };
  }
}

export async function deleteRole(id: string) {
  try {
    await assertPermission("roles.delete");

    // Prevent deleting a role that's still assigned.
    const usersWithRole = await db.user.findMany({
      where: { roles: { some: { id } } },
      select: { id: true },
    });
    if (usersWithRole.length > 0) {
      throw new Error("Cannot delete role as it is assigned to users");
    }

    // Prevent admins from deleting system-seeded roles.
    const role = await db.role.findUnique({ where: { id } });
    if (role?.isSystem) {
      throw new Error("System roles cannot be deleted");
    }

    await db.role.delete({ where: { id } });
    revalidatePath("/dashboard/users/roles");
    return { success: true };
  } catch (error) {
    if (error instanceof ForbiddenError) {
      return { success: false, error: "You don't have permission to delete roles." };
    }
    console.error("Error deleting role:", error);
    return {
      success: false,
      error: error instanceof Error ? error.message : "Failed to delete role",
    };
  }
}

export async function updateUserRole(userId: string, roleId: string): Promise<UpdateUserRoleResponse> {
  try {
    await assertPermission("users.update");

    const existingUser = await db.user.findUnique({
      where: { id: userId },
      include: { roles: true },
    });
    if (!existingUser) {
      return { error: "User not found", status: 404, data: null };
    }

    const role = await db.role.findUnique({ where: { id: roleId } });
    if (!role) {
      return { error: "Role not found", status: 404, data: null };
    }

    // Prevent privilege escalation: a manager shouldn't be able to
    // assign the admin role to someone (even if they could read it).
    if (role.permissions?.includes("*")) {
      await assertPermission("roles.assign.admin");
    }

    const updatedUser = await db.user.update({
      where: { id: userId },
      data: {
        roles: { set: [], connect: { id: roleId } },
      },
      include: { roles: true },
    });

    revalidatePath("/dashboard/users");
    revalidatePath(`/dashboard/users/${userId}`);
    return { error: null, status: 200, data: updatedUser };
  } catch (error) {
    if (error instanceof ForbiddenError) {
      return { error: "You don't have permission to update user roles.", status: 403, data: null };
    }
    console.error("Error updating user role:", error);
    return { error: "Failed to update user role", status: 500, data: null };
  }
}

export async function getRoles() {
  try {
    await assertPermission("roles.read");
    const roles = await db.role.findMany({ orderBy: { createdAt: "desc" } });
    return { success: true, data: roles };
  } catch (error) {
    if (error instanceof ForbiddenError) {
      return { success: false, error: "Forbidden" };
    }
    console.error("Error fetching roles:", error);
    return { success: false, error: "Failed to fetch roles" };
  }
}

export async function getOrgRoles(orgId: string) {
  try {
    await assertPermission("roles.read");
    const roles = await db.role.findMany({
      where: { orgId },
      orderBy: { createdAt: "desc" },
    });
    return { success: true, data: roles };
  } catch (error) {
    if (error instanceof ForbiddenError) {
      return { success: false, error: "Forbidden" };
    }
    console.error("Error fetching roles:", error);
    return { success: false, error: "Failed to fetch roles" };
  }
}

export async function getRoleById(id: string) {
  try {
    await assertPermission("roles.read");

    const role = await db.role.findUnique({ where: { id } });
    if (!role) {
      return { success: false, error: "Role not found", data: null };
    }

    return { success: true, data: role };
  } catch (error) {
    if (error instanceof ForbiddenError) {
      return { success: false, error: "Forbidden", data: null };
    }
    console.error("Error fetching role:", error);
    return { success: false, error: "Failed to fetch role", data: null };
  }
}