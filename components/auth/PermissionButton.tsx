
"use client";

import { Button, type ButtonProps } from "@/components/ui/button";
import { useHasPermission } from "./useHasPermission";

type Props = ButtonProps & {
  permission: string;
  /** show grayed-out vs hide entirely */
  mode?: "disable" | "hide";
};

export function PermissionButton({
  permission,
  mode = "disable",
  disabled,
  children,
  ...rest
}: Props) {
  const allowed = useHasPermission(permission);
  if (!allowed && mode === "hide") return null;
  return (
    <Button {...rest} disabled={disabled || !allowed}>
      {children}
    </Button>
  );
}