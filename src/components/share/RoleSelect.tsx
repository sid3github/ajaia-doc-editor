"use client";

import type { ShareRole } from "@/lib/types";

export const ROLE_OPTIONS: { value: ShareRole; label: string }[] = [
  { value: "editor", label: "Can edit" },
  { value: "viewer", label: "Can view" },
];

/** Native select for a share role; label it with a <label> or aria-label. */
export function RoleSelect({
  value,
  onChange,
  className = "",
  ...props
}: {
  value: ShareRole;
  onChange: (role: ShareRole) => void;
  id?: string;
  disabled?: boolean;
  className?: string;
  "aria-label"?: string;
}) {
  return (
    <select
      {...props}
      value={value}
      onChange={(e) => onChange(e.target.value as ShareRole)}
      className={`h-9 rounded-md border border-line-strong bg-surface px-2 text-sm text-ink disabled:cursor-not-allowed disabled:opacity-50 ${className}`}
    >
      {ROLE_OPTIONS.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  );
}
