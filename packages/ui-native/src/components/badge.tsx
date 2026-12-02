import * as React from "react";
import { Text, View, ViewProps } from "react-native";

import { cn } from "../utils";
import { Icon, type IconType } from "./icon";

export type BadgeType =
  "default" | "success" | "error" | "warning" | "blue" | "outline" | "dotted";

export type BadgeSize = "sm" | "md" | "lg";

const typeClasses: Record<BadgeType, string> = {
  default: "bg-gray-300 text-dark border-transparent",
  success: "bg-green-200 text-white border-transparent",
  error: "bg-red-200 text-white border-transparent",
  warning: "bg-yellow-200 text-yellow-900 border-transparent",
  blue: "bg-blue-200 text-white border-transparent",
  outline: "bg-transparent text-dark border-gray-300",
  dotted: "bg-transparent text-dark border-gray-300 border-dashed",
};

const sizeClasses: Record<BadgeSize, string> = {
  sm: "px-1.5 py-0.5 gap-0.5",
  md: "px-2 py-0.5 gap-1",
  lg: "px-3 py-1 gap-1.5",
};

const textSizeClasses: Record<BadgeSize, string> = {
  sm: "text-xs",
  md: "text-sm",
  lg: "text-base",
};

const iconSize: Record<BadgeSize, "md" | "base" | "xs"> = {
  lg: "md",
  md: "base",
  sm: "xs",
};

export type BadgeProps = ViewProps & {
  label: string;
  type?: BadgeType;
  size?: BadgeSize;
  iconLeft?: IconType;
  iconRight?: IconType;
  className?: string;
};

export function Badge({
  className,
  type = "default",
  size = "md",
  label,
  iconLeft,
  iconRight,
  ...props
}: BadgeProps) {
  return (
    <View
      className={cn(
        "relative shrink-0 flex-row items-center justify-center rounded-sm border",
        typeClasses[type],
        sizeClasses[size],
        className,
      )}
      {...props}
    >
      {iconLeft && <Icon type={iconLeft} size={iconSize[size]} />}
      <Text
        className={cn(
          "text-center font-medium",
          textSizeClasses[size],
          type === "warning" ? "text-yellow-900" : "",
        )}
      >
        {label}
      </Text>
      {iconRight && <Icon type={iconRight} size={iconSize[size]} />}
    </View>
  );
}
