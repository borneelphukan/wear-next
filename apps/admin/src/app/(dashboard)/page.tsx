"use client";

import { useCallback, useEffect, useState } from "react";
import { Icon } from "@wear-next/ui";
import { getDashboardStats } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { errorMessage, formatDate, fullName } from "@/lib/format";
import type { DashboardStats } from "@/lib/types";
import { PageHeader } from "@/components/page-header";
import { StatsCard } from "@/components/stats-card";
import { ErrorNote } from "@/components/pagination";

export default function DashboardPage() {
  const { token, user } = useAuth();
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    if (!token) return;
    try {
      setError("");
      setStats(await getDashboardStats(token));
    } catch (err) {
      setError(errorMessage(err, "Failed to load dashboard"));
    }
  }, [token]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <div className="space-y-8">
      <PageHeader
        title="Dashboard"
        subtitle="Overview of your platform"
        actions={
          <div className="text-left sm:text-right">
            <p className="text-sm font-medium text-dark dark:text-light">
              {user ? `${user.firstName} ${user.lastName}` : ""}
            </p>
            <p className="text-xs text-gray-500 dark:text-gray-400">
              {user?.email ?? ""}
            </p>
          </div>
        }
      />

      {error && <ErrorNote message={error} />}

      {!stats ? (
        <div className="flex items-center justify-center gap-2 py-20 text-gray-400">
          <Icon type="progress_activity" className="animate-spin" />
          <span className="text-sm">Loading dashboard…</span>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-3">
            <StatsCard
              label="Total Users"
              value={stats.totalUsers}
              icon="people"
              colorClass="bg-blue-50 text-blue-600 dark:bg-blue-950/50 dark:text-blue-300"
            />
            <StatsCard
              label="Wardrobe Items"
              value={stats.totalWardrobeItems}
              icon="checkroom"
              colorClass="bg-emerald-50 text-emerald-600 dark:bg-emerald-950/50 dark:text-emerald-300"
            />
            <StatsCard
              label="Calendar Events"
              value={stats.totalEvents}
              icon="calendar_today"
              colorClass="bg-amber-50 text-amber-600 dark:bg-amber-950/50 dark:text-amber-300"
            />
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            <section className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-sm">
              <h2 className="mb-4 text-sm font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">
                Recent Users
              </h2>
              <div className="space-y-3">
                {stats.recentUsers.length === 0 && (
                  <p className="text-sm text-gray-400">No users yet.</p>
                )}
                {stats.recentUsers.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-dark dark:text-light">
                        {fullName(item)}
                      </p>
                      <p className="truncate text-xs text-gray-500 dark:text-gray-400">
                        {item.email}
                      </p>
                    </div>
                    <span className="shrink-0 text-xs text-gray-400">
                      {formatDate(item.createdAt)}
                    </span>
                  </div>
                ))}
              </div>
            </section>

            <section className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-sm">
              <h2 className="mb-4 text-sm font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">
                Recent Items
              </h2>
              <div className="space-y-3">
                {stats.recentItems.length === 0 && (
                  <p className="text-sm text-gray-400">
                    No wardrobe items yet.
                  </p>
                )}
                {stats.recentItems.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-dark dark:text-light">
                        {item.apparel_name}
                      </p>
                      <p className="truncate text-xs text-gray-500 dark:text-gray-400">
                        {fullName(item.user)}
                      </p>
                    </div>
                    <span className="shrink-0 rounded-full bg-gray-100 px-2 py-0.5 text-xs text-gray-600 dark:bg-gray-700 dark:text-gray-300">
                      {item.type}
                    </span>
                  </div>
                ))}
              </div>
            </section>

            <section className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-sm">
              <h2 className="mb-4 text-sm font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">
                Recent Events
              </h2>
              <div className="space-y-3">
                {stats.recentEvents.length === 0 && (
                  <p className="text-sm text-gray-400">No events yet.</p>
                )}
                {stats.recentEvents.map((event) => (
                  <div
                    key={event.id}
                    className="flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-dark dark:text-light">
                        {event.title}
                      </p>
                      <p className="truncate text-xs text-gray-500 dark:text-gray-400">
                        {fullName(event.user)}
                      </p>
                    </div>
                    <span className="shrink-0 rounded-full bg-gray-100 px-2 py-0.5 text-xs text-gray-600 dark:bg-gray-700 dark:text-gray-300">
                      {event.type}
                    </span>
                  </div>
                ))}
              </div>
            </section>
          </div>
        </>
      )}
    </div>
  );
}
