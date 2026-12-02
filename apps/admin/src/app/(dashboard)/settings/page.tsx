"use client";

import { useState } from "react";
import { Button, Switch } from "@wear-next/ui";
import { deleteAdminAccount, updateSettings } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { errorMessage } from "@/lib/format";
import type { AdminRole } from "@/lib/types";
import { PageHeader } from "@/components/page-header";
import { ErrorNote } from "@/components/pagination";

const roles: { value: AdminRole; label: string; description: string }[] = [
  {
    value: "CEO",
    label: "CEO",
    description: "Full access to all features including deletion",
  },
  {
    value: "PROJECT_MANAGER",
    label: "Project Manager",
    description: "Manage projects and view data. Cannot delete.",
  },
  {
    value: "SALES",
    label: "Sales",
    description: "View sales data. Cannot delete.",
  },
  {
    value: "HR",
    label: "HR",
    description: "Manage HR data. Cannot delete.",
  },
];

export default function SettingsPage() {
  const { token, user, updateUser, logout } = useAuth();
  const [selectedRole, setSelectedRole] = useState<AdminRole>(
    user?.role ?? "PROJECT_MANAGER",
  );
  const [darkMode, setDarkMode] = useState(user?.darkMode ?? false);
  const [roleError, setRoleError] = useState("");
  const [roleSaved, setRoleSaved] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");

  const currentRoleLabel =
    roles.find((role) => role.value === selectedRole)?.label ?? selectedRole;

  const onToggleDarkMode = async (checked: boolean) => {
    if (!token) return;
    setDarkMode(checked);
    updateUser({ darkMode: checked });
    try {
      await updateSettings(token, { darkMode: checked });
    } catch (err) {
      setDarkMode(!checked);
      updateUser({ darkMode: !checked });
      setError(errorMessage(err, "Failed to update appearance"));
    }
  };

  const saveRole = async () => {
    if (!token) return;
    setRoleError("");
    setRoleSaved(false);
    try {
      await updateSettings(token, { role: selectedRole });
      updateUser({ role: selectedRole });
      setRoleSaved(true);
      window.setTimeout(() => setRoleSaved(false), 2000);
    } catch (err) {
      setRoleError(errorMessage(err, "Failed to update role"));
    }
  };

  const onDeleteAccount = async () => {
    if (!token) return;
    if (
      !window.confirm(
        "Are you sure you want to delete your admin account? This cannot be undone.",
      )
    ) {
      return;
    }
    if (!window.confirm("This will permanently delete your account. Continue?")) {
      return;
    }

    setDeleting(true);
    setError("");
    try {
      await deleteAdminAccount(token);
      logout();
    } catch (err) {
      setDeleting(false);
      setError(errorMessage(err, "Failed to delete account"));
    }
  };

  return (
    <div className="space-y-8">
      <PageHeader
        title="Settings"
        subtitle="Manage your admin account"
      />

      {error && <ErrorNote message={error} />}

      <section className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-sm">
        <h2 className="text-lg font-semibold text-dark dark:text-light">
          Appearance
        </h2>
        <div className="mt-4">
          <Switch
            id="dark-mode"
            label="Dark Mode"
            hint="Toggle dark mode for the admin panel"
            checked={darkMode}
            onChange={onToggleDarkMode}
          />
        </div>
      </section>

      <section className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-sm">
        <h2 className="text-lg font-semibold text-dark dark:text-light">
          Role
        </h2>
        <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
          Current role:{" "}
          <span className="font-medium text-dark dark:text-light">
            {currentRoleLabel}
          </span>
        </p>

        <div className="mt-4 space-y-3">
          {roles.map((role) => {
            const selected = selectedRole === role.value;
            return (
              <label
                key={role.value}
                className={`flex cursor-pointer items-center gap-3 rounded-lg border p-3 transition-colors ${
                  selected
                    ? "border-green-400 bg-green-50/60 dark:border-green-600 dark:bg-green-950/30"
                    : "border-[var(--border)] hover:bg-[var(--surface-muted)]"
                }`}
              >
                <input
                  type="radio"
                  name="role"
                  value={role.value}
                  checked={selected}
                  onChange={() => setSelectedRole(role.value)}
                  className="h-4 w-4 accent-green-600"
                />
                <div>
                  <p className="text-sm font-medium text-dark dark:text-light">
                    {role.label}
                  </p>
                  <p className="text-xs text-gray-500 dark:text-gray-400">
                    {role.description}
                  </p>
                </div>
              </label>
            );
          })}
        </div>

        {roleError && <p className="mt-2 text-sm text-red-500">{roleError}</p>}
        {roleSaved && (
          <p className="mt-2 text-sm text-green-600 dark:text-green-400">
            Role updated successfully
          </p>
        )}

        <Button
          variant="primary"
          className="mt-4"
          disabled={selectedRole === user?.role}
          onClick={saveRole}
          label="Save Role"
        />
      </section>

      <section className="rounded-xl border border-red-300 bg-[var(--surface)] p-6 shadow-sm dark:border-red-900">
        <h2 className="text-lg font-semibold text-red-600 dark:text-red-400">
          Danger Zone
        </h2>
        <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
          Once you delete your account, there is no going back. Please be
          certain.
        </p>
        <Button
          variant="destructive"
          className="mt-4"
          isLoading={deleting}
          disabled={deleting}
          onClick={onDeleteAccount}
          label={deleting ? "Deleting…" : "Delete Account"}
        />
      </section>
    </div>
  );
}
