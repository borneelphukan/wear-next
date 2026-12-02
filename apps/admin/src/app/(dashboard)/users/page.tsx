"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Button, Input } from "@wear-next/ui";
import { deleteUser, getUsers } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { errorMessage, formatLongDate, fullName } from "@/lib/format";
import type { User } from "@/lib/types";
import { PageHeader } from "@/components/page-header";
import {
  EmptyState,
  ErrorNote,
  Pagination,
  TableLoader,
} from "@/components/pagination";

export default function UsersPage() {
  const { token, isCEO } = useAuth();
  const [users, setUsers] = useState<User[]>([]);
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

  const load = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError("");
    try {
      const response = await getUsers(token, search || undefined, page);
      setUsers(response.users);
      setTotal(response.total);
      setTotalPages(Math.max(1, response.totalPages));
    } catch (err) {
      setError(errorMessage(err, "Failed to load users"));
    } finally {
      setLoading(false);
    }
  }, [token, search, page]);

  useEffect(() => {
    load();
  }, [load]);

  const onDelete = async (user: User) => {
    if (!token) return;
    if (
      !window.confirm(
        `Delete user "${fullName(user)}"? This cannot be undone.`,
      )
    ) {
      return;
    }
    try {
      await deleteUser(token, user.id);
      await load();
    } catch (err) {
      setError(errorMessage(err, "Failed to delete user"));
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader title="Users" subtitle="Manage registered users" />

      <div className="max-w-sm">
        <Input
          id="user-search"
          label="Search"
          hideLabel
          icon={{ left: "search" }}
          placeholder="Search by name or email…"
          value={searchInput}
          onChange={(event) => setSearchInput(event.target.value)}
        />
      </div>

      {error && <ErrorNote message={error} />}

      <div className="overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--surface)] shadow-sm">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-[var(--border)]">
            <thead className="bg-[var(--surface-muted)]">
              <tr>
                {["Name", "Email", "Items", "Events", "Joined", "Actions"].map(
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
                users.map((user) => (
                  <tr
                    key={user.id}
                    className="transition-colors hover:bg-[var(--surface-hover)]"
                  >
                    <td className="whitespace-nowrap px-4 py-3">
                      <Link
                        href={`/users/${user.id}`}
                        className="text-sm font-medium text-green-700 hover:text-green-800 dark:text-green-300 dark:hover:text-green-200"
                      >
                        {fullName(user)}
                      </Link>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-sm text-gray-600 dark:text-gray-300">
                      {user.email}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-sm text-gray-600 dark:text-gray-300">
                      {user._count?.wardrobes ?? 0}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-sm text-gray-600 dark:text-gray-300">
                      {user._count?.calendarEvents ?? 0}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-sm text-gray-500 dark:text-gray-400">
                      {formatLongDate(user.createdAt)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right">
                      {isCEO && (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => onDelete(user)}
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
        {!loading && users.length === 0 && (
          <EmptyState message="No users match your search." />
        )}
      </div>

      {!loading && totalPages > 1 && (
        <Pagination
          page={page}
          totalPages={totalPages}
          total={total}
          noun="users"
          onPage={setPage}
        />
      )}
    </div>
  );
}
