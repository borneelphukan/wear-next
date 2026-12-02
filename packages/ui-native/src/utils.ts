import type * as React from "react";

export type ClassValue = string | false | null | undefined;

/** Join class names, dropping empty values. */
export function cn(...inputs: ClassValue[]) {
  return inputs.filter(Boolean).join(" ").replace(/\s+/g, " ").trim();
}

/** Human-readable file size used by Upload. */
export function formatFileSize(bytes: number) {
  if (bytes === 0) return "0 B";
  const k = 1024;
  const sizes = ["B", "KB", "MB", "GB", "TB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(2))} ${sizes[i]}`;
}

/** Convert a web Material Symbol name (`arrow_drop_down`) to a native one. */
export function toNativeIconName(name: string) {
  return name.replace(/_/g, "-");
}

/** Resolve Pressable's render-prop children to plain React nodes. */
export function resolveChildren<T>(children: T): React.ReactNode {
  if (typeof children === "function") {
    return (children as (state: { pressed: boolean }) => React.ReactNode)({
      pressed: false,
    });
  }
  return children as React.ReactNode;
}
