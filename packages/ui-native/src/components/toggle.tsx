import * as React from "react";
import { Pressable, Text, View, ViewProps } from "react-native";

import { cn, toNativeIconName } from "../utils";
import { Icon, type IconType } from "./icon";

export type ToggleVariant = "default" | "outline";
export type ToggleSize = "default" | "sm" | "lg";

export function toggleVariants({
  variant = "default",
  size = "default",
}: {
  variant?: ToggleVariant;
  size?: ToggleSize;
} = {}) {
  return cn(
    "items-center justify-center gap-2 rounded-md text-sm font-medium",
    variant === "outline"
      ? "border border-gray-300 bg-transparent"
      : "border border-gray-400 bg-gray-100",
    size === "sm" ? "h-8 px-2" : size === "lg" ? "h-10 px-3" : "h-9 px-2",
  );
}

export type ToggleProps = Omit<ViewProps, "children"> & {
  label: string;
  description?: string;
  icon?: IconType | string;
  isActive?: boolean;
  onClick?: () => void;
  onPressedChange?: (pressed: boolean) => void;
  variant?: ToggleVariant;
  size?: ToggleSize;
  disabled?: boolean;
  className?: string;
  children?: React.ReactNode;
};

export function Toggle({
  label,
  description,
  icon,
  isActive = false,
  onClick,
  onPressedChange,
  variant = "default",
  size = "default",
  disabled,
  className,
  children,
  ...props
}: ToggleProps) {
  const press = () => {
    if (disabled) return;
    onClick?.();
    onPressedChange?.(!isActive);
  };

  if (description) {
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ selected: isActive, disabled: !!disabled }}
        disabled={disabled}
        onPress={press}
        className={cn(
          "w-full flex-row items-center gap-4 rounded-xl border p-3",
          isActive
            ? "border-gray-400 bg-gray-100 dark:border-gray-600 dark:bg-gray-700"
            : "border-gray-300 bg-white dark:border-gray-600 dark:bg-gray-800",
          disabled && "opacity-50",
          className,
        )}
        {...props}
      >
        {!!icon && (
          <View className="rounded-md bg-gray-200 p-2 dark:bg-gray-700">
            <Icon
              type={
                (typeof icon === "string"
                  ? toNativeIconName(icon)
                  : icon) as IconType
              }
              size="md"
            />
          </View>
        )}
        <View className="flex-1 text-left">
          <Text className="text-base text-dark dark:text-light">{label}</Text>
          <Text className="text-sm text-gray-500 dark:text-gray-400">
            {description}
          </Text>
        </View>
      </Pressable>
    );
  }

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: isActive, disabled: !!disabled }}
      disabled={disabled}
      onPress={press}
      className={cn(
        toggleVariants({ variant, size }),
        isActive ? "bg-gray-100 dark:bg-gray-700" : "",
        disabled && "opacity-50",
        className,
      )}
      {...props}
    >
      {children ?? (
        <Text className="text-sm text-dark dark:text-light">{label}</Text>
      )}
    </Pressable>
  );
}
