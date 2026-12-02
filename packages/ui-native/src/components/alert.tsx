import * as React from "react";
import { Text, View, Pressable, ViewProps } from "react-native";

import { cn } from "../utils";
import { Icon, type IconType } from "./icon";

type AlertVariant = "default" | "error" | "success" | "warning" | "neutral";

const variantClasses: Record<AlertVariant, string> = {
  default: "bg-gray-100 dark:bg-gray-800",
  error: "bg-red-100",
  success: "bg-green-100",
  warning: "bg-yellow-100",
  neutral: "bg-gray-100",
};

const textClasses: Record<AlertVariant, string> = {
  default: "text-dark dark:text-light",
  error: "text-red-700",
  success: "text-green-700",
  warning: "text-yellow-800",
  neutral: "text-gray-700",
};

const iconMap: Record<AlertVariant, IconType> = {
  default: "info",
  warning: "warning",
  error: "error",
  success: "check",
  neutral: "info",
};

export type AlertProps = ViewProps & {
  variant?: AlertVariant;
  title?: React.ReactNode;
  description?: React.ReactNode;
  onClose?: () => void;
  className?: string;
};

/** A native inline alert / banner. */
export function Alert({
  variant = "default",
  title,
  description,
  onClose,
  children,
  className,
  ...props
}: AlertProps) {
  return (
    <View
      accessibilityRole="alert"
      className={cn(
        "w-full flex-row items-center gap-3 rounded-lg px-4 py-3",
        variantClasses[variant],
        className,
      )}
      {...props}
    >
      <Icon type={iconMap[variant]} size="sm" />
      <View className="flex-1">
        {!!title && (
          <Text
            className={cn(
              "mb-1 text-sm font-semibold leading-none",
              textClasses[variant],
            )}
          >
            {title}
          </Text>
        )}
        {!!description && (
          <Text className={cn("text-sm opacity-90", textClasses[variant])}>
            {description}
          </Text>
        )}
        {children}
      </View>
      {onClose && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Dismiss"
          hitSlop={8}
          onPress={onClose}
          className="rounded-md p-1 active:bg-black/5 dark:active:bg-white/5"
        >
          <Icon type="close" size="sm" />
        </Pressable>
      )}
    </View>
  );
}
