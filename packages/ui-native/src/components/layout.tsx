import * as React from "react";
import { View, ViewProps } from "react-native";

import { cn } from "../utils";

export type LayoutProps = ViewProps & {
  variant?: "vertical" | "horizontal";
  size?: "md" | "lg";
  className?: string;
};

/** Flex layout helper matching the web `Layout` component. */
export function Layout({
  variant = "vertical",
  size = "md",
  className,
  ...props
}: LayoutProps) {
  return (
    <View
      className={cn(
        "flex self-stretch",
        variant === "vertical" ? "flex-col" : "flex-row",
        size === "lg" ? "gap-5" : "gap-3",
        className,
      )}
      {...props}
    />
  );
}
