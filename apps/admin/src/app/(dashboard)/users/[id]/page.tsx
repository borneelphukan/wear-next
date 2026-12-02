"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { Icon } from "@wear-next/ui";
import { getUserDetail } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { errorMessage, formatLongDate, fullName } from "@/lib/format";
import type { UserDetail } from "@/lib/types";
import { ErrorNote } from "@/components/pagination";

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <span className="text-gray-500 dark:text-gray-400">{label}:</span>{" "}
      <span className="font-medium text-dark dark:text-light">{value}</span>
    </div>
  );
}

export default function UserDetailPage() {
  const params = useParams<{ id: string }>();
  const idParam = Array.isArray(params.id) ? params.id[0] : params.id;
  const { token } = useAuth();
  const [user, setUser] = useState<UserDetail | null>(null);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    if (!token || !idParam) return;
    try {
      setError("");
      setUser(await getUserDetail(token, Number(idParam)));
    } catch (err) {
      setError(errorMessage(err, "Failed to load user"));
    }
  }, [token, idParam]);

  useEffect(() => {
    load();
  }, [load]);

  if (error) {
    return (
      <div className="space-y-4">
        <Link
          href="/users"
          className="text-sm text-green-700 hover:text-green-800 dark:text-green-300"
        >
          ← Back to users
        </Link>
        <ErrorNote message={error} />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="flex items-center justify-center gap-2 py-20 text-gray-400">
        <Icon type="progress_activity" className="animate-spin" />
        <span className="text-sm">Loading user…</span>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <Link
        href="/users"
        className="inline-flex items-center gap-1 text-sm text-green-700 hover:text-green-800 dark:text-green-300"
      >
        <Icon type="arrow_back" size="sm" /> Back to users
      </Link>

      <section className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-sm">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-dark dark:text-light">
              {fullName(user)}
            </h1>
            <p className="text-sm text-gray-500 dark:text-gray-400">
              {user.email}
            </p>
          </div>
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-green-100 text-lg font-semibold text-green-800 dark:bg-green-900/50 dark:text-green-200">
            {(user.firstName?.[0] ?? "") + (user.lastName?.[0] ?? "")}
          </div>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-3 text-sm sm:grid-cols-2 lg:grid-cols-3">
          <InfoRow label="Phone" value={user.phone || "—"} />
          <InfoRow label="Celsius" value={user.useCelsius ? "Yes" : "No"} />
          <InfoRow label="Dark Mode" value={user.darkMode ? "Yes" : "No"} />
          <InfoRow label="Joined" value={formatLongDate(user.createdAt)} />
          <InfoRow
            label="Wardrobe"
            value={`${user.wardrobes.length} items`}
          />
          <InfoRow
            label="Events"
            value={`${user.calendarEvents.length} events`}
          />
        </div>
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-sm">
          <h2 className="mb-4 text-sm font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">
            Wardrobe ({user.wardrobes.length})
          </h2>
          <div className="space-y-2">
            {user.wardrobes.length === 0 && (
              <p className="text-sm text-gray-400">No wardrobe items.</p>
            )}
            {user.wardrobes.slice(0, 10).map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between gap-3 rounded-lg bg-[var(--surface-muted)] px-3 py-2 text-sm"
              >
                <span className="truncate font-medium text-dark dark:text-light">
                  {item.apparel_name}
                </span>
                <span className="shrink-0 text-xs text-gray-500 dark:text-gray-400">
                  {item.type} · {item.color}
                </span>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-sm">
          <h2 className="mb-4 text-sm font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">
            Events ({user.calendarEvents.length})
          </h2>
          <div className="space-y-2">
            {user.calendarEvents.length === 0 && (
              <p className="text-sm text-gray-400">No calendar events.</p>
            )}
            {user.calendarEvents.slice(0, 10).map((event) => (
              <div
                key={event.id}
                className="flex items-center justify-between gap-3 rounded-lg bg-[var(--surface-muted)] px-3 py-2 text-sm"
              >
                <span className="truncate font-medium text-dark dark:text-light">
                  {event.title}
                </span>
                <span className="shrink-0 text-xs text-gray-500 dark:text-gray-400">
                  {event.type} · {event.dateKey}
                </span>
              </div>
            ))}
          </div>
        </section>
      </div>

      {user.devices.length > 0 && (
        <section className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-sm">
          <h2 className="mb-4 text-sm font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">
            Devices ({user.devices.length})
          </h2>
          <div className="space-y-2">
            {user.devices.map((device) => (
              <div
                key={device.id}
                className="flex items-center justify-between gap-3 rounded-lg bg-[var(--surface-muted)] px-3 py-2 text-sm"
              >
                <span className="font-medium text-dark dark:text-light">
                  {device.name}
                </span>
                <span className="text-xs text-gray-500 dark:text-gray-400">
                  {device.macAddress} · Battery{" "}
                  {device.batteryLevel === null
                    ? "—"
                    : `${device.batteryLevel}%`}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
