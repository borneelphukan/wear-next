"use client";

import { useCallback, useEffect, useState } from "react";
import { Button, Input } from "@wear-next/ui";
import {
  deleteWardrobeItem,
  getWardrobeItems,
  getWardrobeStats,
} from "@/lib/api";
import { useAuth } from "@/lib/auth";
import {
  countOf,
  errorMessage,
  formatDate,
  fullName,
} from "@/lib/format";
import type { WardrobeItem, WardrobeStats } from "@/lib/types";
import { PageHeader } from "@/components/page-header";
import {
  EmptyState,
  ErrorNote,
  Pagination,
  TableLoader,
} from "@/components/pagination";

export default function WardrobePage() {
  const { token, isCEO } = useAuth();
  const [items, setItems] = useState<WardrobeItem[]>([]);
  const [stats, setStats] = useState<WardrobeStats | null>(null);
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
    getWardrobeStats(token)
      .then(setStats)
      .catch((err) => setError(errorMessage(err, "Failed to load stats")));
  }, [token]);

  const load = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError("");
    try {
      const response = await getWardrobeItems(
        token,
        search || undefined,
        page,
      );
      setItems(response.items);
      setTotal(response.total);
      setTotalPages(Math.max(1, response.totalPages));
    } catch (err) {
      setError(errorMessage(err, "Failed to load wardrobe items"));
    } finally {
      setLoading(false);
    }
  }, [token, search, page]);

  useEffect(() => {
    load();
  }, [load]);

  const onDelete = async (item: WardrobeItem) => {
    if (!token) return;
    if (!window.confirm(`Delete "${item.apparel_name}"?`)) return;
    try {
      await deleteWardrobeItem(token, item.id);
      await load();
    } catch (err) {
      setError(errorMessage(err, "Failed to delete item"));
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Wardrobe"
        subtitle="All wardrobe items across users"
      />

      {error && <ErrorNote message={error} />}

      {stats && (
        <>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            {[
              { label: "Total Items", value: stats.totalItems },
              { label: "Types", value: stats.byType.length },
              { label: "Materials", value: stats.byMaterial.length },
              { label: "Seasons", value: stats.bySeason.length },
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

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              {
                title: "By Type",
                rows: stats.byType
                  .slice(0, 6)
                  .map((entry) => [entry.type, countOf(entry._count)]),
              },
              {
                title: "By Material",
                rows: stats.byMaterial
                  .slice(0, 6)
                  .map((entry) => [entry.material, countOf(entry._count)]),
              },
              {
                title: "By Color",
                rows: stats.byColor
                  .slice(0, 6)
                  .map((entry) => [entry.color, countOf(entry._count)]),
              },
              {
                title: "By Season",
                rows: stats.bySeason
                  .slice(0, 6)
                  .map((entry) => [entry.season, countOf(entry._count)]),
              },
            ].map((group) => (
              <section
                key={group.title}
                className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-sm"
              >
                <h2 className="mb-2 text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">
                  {group.title}
                </h2>
                <div className="space-y-1">
                  {group.rows.length === 0 && (
                    <p className="text-xs text-gray-400">No data.</p>
                  )}
                  {group.rows.map(([label, value], index) => (
                    <div
                      key={`${label}-${index}`}
                      className="flex items-center justify-between gap-3 text-sm"
                    >
                      <span className="truncate text-gray-700 dark:text-gray-300">
                        {label || "—"}
                      </span>
                      <span className="font-medium text-dark dark:text-light">
                        {value}
                      </span>
                    </div>
                  ))}
                </div>
              </section>
            ))}
          </div>
        </>
      )}

      <div className="max-w-sm">
        <Input
          id="wardrobe-search"
          label="Search"
          hideLabel
          icon={{ left: "search" }}
          placeholder="Search items…"
          value={searchInput}
          onChange={(event) => setSearchInput(event.target.value)}
        />
      </div>

      <div className="overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--surface)] shadow-sm">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-[var(--border)]">
            <thead className="bg-[var(--surface-muted)]">
              <tr>
                {[
                  "Item",
                  "User",
                  "Type",
                  "Material",
                  "Color",
                  "Season",
                  "Added",
                  "Actions",
                ].map((heading) => (
                  <th
                    key={heading}
                    className={`px-4 py-3 text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400 ${
                      heading === "Actions" ? "text-right" : "text-left"
                    }`}
                  >
                    {heading}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)]">
              {loading && (
                <tr>
                  <td colSpan={8}>
                    <TableLoader columns={8} />
                  </td>
                </tr>
              )}
              {!loading &&
                items.map((item) => (
                  <tr
                    key={item.id}
                    className="transition-colors hover:bg-[var(--surface-hover)]"
                  >
                    <td className="whitespace-nowrap px-4 py-3 text-sm font-medium text-dark dark:text-light">
                      {item.apparel_name}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-sm text-gray-600 dark:text-gray-300">
                      {fullName(item.user)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-sm text-gray-600 dark:text-gray-300">
                      {item.type}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-sm text-gray-600 dark:text-gray-300">
                      {item.material}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-sm text-gray-600 dark:text-gray-300">
                      {item.color}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-sm text-gray-600 dark:text-gray-300">
                      {item.season}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-sm text-gray-500 dark:text-gray-400">
                      {formatDate(item.date_added)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right">
                      {isCEO && (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => onDelete(item)}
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
        {!loading && items.length === 0 && (
          <EmptyState message="No wardrobe items match your search." />
        )}
      </div>

      {!loading && totalPages > 1 && (
        <Pagination
          page={page}
          totalPages={totalPages}
          total={total}
          noun="items"
          onPage={setPage}
        />
      )}
    </div>
  );
}
