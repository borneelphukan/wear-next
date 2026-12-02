"use client";

import { useCallback, useEffect, useState } from "react";
import { Button, Input } from "@wear-next/ui";
import { deleteEvent, getEvents, getEventStats } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { countOf, errorMessage, fullName } from "@/lib/format";
import type { CalendarEvent, EventStats } from "@/lib/types";
import { PageHeader } from "@/components/page-header";
import {
  EmptyState,
  ErrorNote,
  Pagination,
  TableLoader,
} from "@/components/pagination";

export default function EventsPage() {
  const { token, isCEO } = useAuth();
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [stats, setStats] = useState<EventStats | null>(null);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const timer = setTimeout(() => {
      setSearch(searchInput);
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    if (!token) return;
    getEventStats(token)
      .then(setStats)
      .catch((err) => setError(errorMessage(err, "Failed to load stats")));
  }, [token]);

  const load = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError("");
    try {
      const response = await getEvents(token, search || undefined, page);
      setEvents(response.events);
      setTotal(response.total);
      setTotalPages(Math.max(1, response.totalPages));
    } catch (err) {
      setError(errorMessage(err, "Failed to load events"));
    } finally {
      setLoading(false);
    }
  }, [token, search, page]);

  useEffect(() => {
    load();
  }, [load]);

  const onDelete = async (event: CalendarEvent) => {
    if (!token) return;
    if (!window.confirm(`Delete event "${event.title}"?`)) return;
    try {
      await deleteEvent(token, event.id);
      await load();
    } catch (err) {
      setError(errorMessage(err, "Failed to delete event"));
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Events"
        subtitle="All calendar events across users"
      />

      {error && <ErrorNote message={error} />}

      {stats && (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            {[
              { label: "Total Events", value: stats.totalEvents },
              { label: "Active Users", value: stats.uniqueUsers },
              { label: "Event Types", value: stats.byType.length },
            ].map((stat) => (
              <div
                key={stat.label}
                className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-sm"
              >
                <p className="text-xs text-gray-500 dark:text-gray-400">
                  {stat.label}
                </p>
                <p className="text-xl font-bold text-dark dark:text-light">
                  {stat.value}
                </p>
              </div>
            ))}
          </div>

          {stats.byType.length > 0 && (
            <section className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-sm">
              <h2 className="mb-2 text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">
                By Type
              </h2>
              <div className="flex flex-wrap gap-2">
                {stats.byType.map((entry) => (
                  <span
                    key={entry.type}
                    className="rounded-full bg-[var(--surface-muted)] px-3 py-1 text-sm text-gray-700 dark:text-gray-300"
                  >
                    {entry.type} ({countOf(entry._count)})
                  </span>
                ))}
              </div>
            </section>
          )}
        </>
      )}

      <div className="max-w-sm">
        <Input
          id="event-search"
          label="Search"
          hideLabel
          icon={{ left: "search" }}
          placeholder="Search events…"
          value={searchInput}
          onChange={(event) => setSearchInput(event.target.value)}
        />
      </div>

      <div className="overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--surface)] shadow-sm">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-[var(--border)]">
            <thead className="bg-[var(--surface-muted)]">
              <tr>
                {["Title", "User", "Type", "Date", "Time", "Actions"].map(
                  (heading) => (
                    <th
                      key={heading}
                      className={`px-4 py-3 text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400 ${
                        heading === "Actions" ? "text-right" : "text-left"
                      }`}
                    >
                      {heading}
                    </th>
                  ),
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)]">
              {loading && (
                <tr>
                  <td colSpan={6}>
                    <TableLoader columns={6} />
                  </td>
                </tr>
              )}
              {!loading &&
                events.map((event) => (
                  <tr
                    key={event.id}
                    className="transition-colors hover:bg-[var(--surface-hover)]"
                  >
                    <td className="whitespace-nowrap px-4 py-3 text-sm font-medium text-dark dark:text-light">
                      {event.title}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-sm text-gray-600 dark:text-gray-300">
                      {fullName(event.user)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">
                      <span className="rounded-full bg-[var(--surface-muted)] px-2 py-0.5 text-xs text-gray-600 dark:text-gray-300">
                        {event.type}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-sm text-gray-600 dark:text-gray-300">
                      {event.dateKey}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-sm text-gray-500 dark:text-gray-400">
                      {event.time || event.from || "—"}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right">
                      {isCEO && (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => onDelete(event)}
                          label="Delete"
                          className="text-red-600 hover:text-red-700 dark:text-red-400"
                        />
                      )}
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
        {!loading && events.length === 0 && (
          <EmptyState message="No events match your search." />
        )}
      </div>

      {!loading && totalPages > 1 && (
        <Pagination
          page={page}
          totalPages={totalPages}
          total={total}
          noun="events"
          onPage={setPage}
        />
      )}
    </div>
  );
}
