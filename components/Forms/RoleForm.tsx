
"use client";

import { Card, CardContent } from "@/components/ui/card";
import FormHeader from "./FormHeader";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { RoleFormData } from "@/types/types";
import toast from "react-hot-toast";
import { Role } from "@prisma/client";
import {
  PERMISSION_MODULES_UI,
  PermissionOption,
} from "@/config/permissions";
import FormFooter from "./FormFooter";
import TextInput from "../FormInputs/TextInput";
import { CustomCheckbox } from "../FormInputs/CustomCheckbox";
import { createRole, updateRole } from "@/actions/roles";

type RoleFormProps = {
  editingId?: string;
  initialData?: Role | null;
};

export default function RoleForm({ editingId, initialData }: RoleFormProps) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const {
    register,
    handleSubmit,
    formState: { errors },
    watch,
    setValue,
  } = useForm<RoleFormData>({
    defaultValues: {
      displayName: initialData?.displayName || "",
      description: initialData?.description || "",
      permissions: initialData?.permissions || [],
    },
  });

  const selectedPermissions = watch("permissions") || [];

  // ── Helpers ────────────────────────────────────────────────────────

  function togglePermission(permission: string, checked: boolean) {
    const current = new Set(selectedPermissions);
    if (checked) current.add(permission);
    else current.delete(permission);
    setValue("permissions", Array.from(current), { shouldDirty: true });
  }

  function toggleModule(moduleName: string, checked: boolean) {
    const current = new Set(selectedPermissions);
    const options = PERMISSION_MODULES_UI.find(
      (m) => m.name === moduleName,
    )?.permissionOptions;
    if (!options) return;

    options.forEach(({ permission }) => {
      if (checked) current.add(permission);
      else current.delete(permission);
    });

    setValue("permissions", Array.from(current), { shouldDirty: true });
  }

  function isModuleFullyChecked(moduleName: string): boolean {
    const options = PERMISSION_MODULES_UI.find(
      (m) => m.name === moduleName,
    )?.permissionOptions;
    if (!options || options.length === 0) return false;
    return options.every(({ permission }) =>
      selectedPermissions.includes(permission),
    );
  }

  function isModulePartiallyChecked(moduleName: string): boolean {
    const options = PERMISSION_MODULES_UI.find(
      (m) => m.name === moduleName,
    )?.permissionOptions;
    if (!options || options.length === 0) return false;
    const has = options.some(({ permission }) =>
      selectedPermissions.includes(permission),
    );
    return has && !isModuleFullyChecked(moduleName);
  }

  // ── Submit ─────────────────────────────────────────────────────────

  async function saveRole(data: RoleFormData) {
    try {
      setLoading(true);
      const result = editingId
        ? await updateRole(editingId, data)
        : await createRole(data);

      if (!result.success) {
        toast.error(result.error || "Failed to save role");
        return;
      }

      toast.success(
        editingId ? "Role updated successfully!" : "Role created successfully!",
      );
      router.push("/dashboard/users/roles");
      router.refresh();
    } catch (error) {
      toast.error("Something went wrong!");
      console.error(error);
    } finally {
      setLoading(false);
    }
  }

  // ── Render ─────────────────────────────────────────────────────────

  return (
    <form onSubmit={handleSubmit(saveRole)} className="h-full">
      <FormHeader
        href="/roles"
        title="Role"
        parent="users"
        editingId={editingId}
        loading={loading}
      />

      <div className="max-w-4xl mx-auto space-y-6 py-8">
        {/* Basic Role Information */}
        <Card>
          <CardContent>
            <div className="grid gap-6">
              <div className="grid gap-3 pt-4 grid-cols-1 md:grid-cols-2">
                <TextInput
                  register={register}
                  errors={errors}
                  label="Role Name"
                  name="displayName"
                />
                <TextInput
                  register={register}
                  errors={errors}
                  label="Role Description"
                  name="description"
                />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Permissions Section */}
        <Card>
          <CardContent>
            <h2 className="text-xl font-medium mt-6 mb-6">
              Select permissions for this role
            </h2>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              {PERMISSION_MODULES_UI.map((module) => {
                const fullyChecked = isModuleFullyChecked(module.name);
                const partiallyChecked = isModulePartiallyChecked(module.name);

                return (
                  <div
                    key={module.name}
                    className="border rounded-lg text-zinc-900 bg-white shadow-sm hover:shadow-md transition-shadow"
                  >
                    <div className="p-4 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-base font-medium">
                          {module.display}
                        </span>
                        <input
                          type="checkbox"
                          checked={fullyChecked}
                          ref={(el) => {
                            if (el) el.indeterminate = partiallyChecked;
                          }}
                          onChange={(e) =>
                            toggleModule(module.name, e.target.checked)
                          }
                        />
                      </div>

                      <div className="ml-2 space-y-1">
                        {module.permissionOptions.map((opt) => (
                          <PermissionCheckbox
                            key={opt.permission}
                            option={opt}
                            checked={selectedPermissions.includes(
                              opt.permission,
                            )}
                            onChange={(checked) =>
                              togglePermission(opt.permission, checked)
                            }
                          />
                        ))}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      </div>

      <FormFooter
        href="/roles"
        editingId={editingId}
        loading={loading}
        title="Role"
        parent="users"
      />
    </form>
  );
}

// ── Sub-component for each permission checkbox ───────────────────────

function PermissionCheckbox({
  option,
  checked,
  onChange,
}: {
  option: PermissionOption;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <div className="flex items-center gap-2">
      <input
        type="checkbox"
        id={option.permission}
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="h-4 w-4 rounded border-gray-300"
      />
      <label
        htmlFor={option.permission}
        className="text-sm text-gray-700 cursor-pointer"
      >
        {option.label}
      </label>
    </div>
  );
}