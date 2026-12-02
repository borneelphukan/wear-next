import type { Count } from "./types";

export function countOf(value: Count | undefined | null): number {
  if (typeof value === "number") return value;
  if (value && typeof value === "object" && "_all" in value) {
    return value._all ?? 0;
  }
  return 0;
}

export function formatDate(
  value: string | null | undefined,
  options: Intl.DateTimeFormatOptions = { month: "short", day: "numeric" },
) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("en-US", options).format(date);
}

export function formatLongDate(value: string | null | undefined) {
  return formatDate(value, { month: "short", day: "numeric", year: "numeric" });
}

export function fullName(
  person:
    { firstName?: string | null; lastName?: string | null } | null | undefined,
) {
  if (!person) return "—";
  return `${person.firstName ?? ""} ${person.lastName ?? ""}`.trim() || "—";
}

export function errorMessage(error: unknown, fallback: string) {
  return error instanceof Error && error.message ? error.message : fallback;
}
