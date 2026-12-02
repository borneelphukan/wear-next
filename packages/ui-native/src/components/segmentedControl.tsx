import * as React from "react";
import { Pressable, Text, View, ViewProps } from "react-native";

import { cn } from "../utils";
import { Icon, type IconType } from "./icon";

export type SegmentedControlItem = {
  value?: string;
  label: string;
  icon?: IconType;
  disabled?: boolean;
  className?: string;
  onPress?: () => void;
};

export type SegmentedControlProps = Omit<ViewProps, "children"> & {
  options: { first: SegmentedControlItem; second: SegmentedControlItem };
  defaultValue?: "first" | "second";
  value?: "first" | "second";
  onValueChange?: (value: "first" | "second") => void;
  className?: string;
};

export function SegmentedControl({
  options,
  defaultValue = "first",
  value,
  onValueChange,
  className,
  ...props
}: SegmentedControlProps) {
  const [internal, setInternal] = React.useState<"first" | "second">(
    defaultValue,
  );
  const controlled = value !== undefined;
  const selected = controlled ? value : internal;

  const select = (next: "first" | "second") => {
    if (!controlled) setInternal(next);
    onValueChange?.(next);
  };

  return (
    <View
      accessibilityRole="tablist"
      className={cn(
        "h-[42px] flex-row items-center rounded-md border border-gray-400 bg-white p-1 dark:border-gray-700 dark:bg-gray-800",
        className,
      )}
      {...props}
    >
      {(["first", "second"] as const).map((key) => {
        const item = options[key];
        const isSelected = selected === key;
        return (
          <Pressable
            key={key}
            accessibilityRole="tab"
            accessibilityState={{
              selected: isSelected,
              disabled: item.disabled,
            }}
            disabled={item.disabled}
            onPress={() => {
              select(key);
              item.onPress?.();
            }}
            className={cn(
              "h-full flex-1 flex-row items-center justify-center gap-1 px-3 py-2",
              isSelected
                ? "rounded-sm border border-gray-400 dark:border-gray-600"
                : "opacity-70",
              item.disabled && "opacity-40",
              item.className,
            )}
          >
            {item.icon && <Icon type={item.icon} size="sm" />}
            <Text
              className={cn(
                "text-sm font-medium",
                isSelected
                  ? "text-dark dark:text-light"
                  : "text-gray-500 dark:text-gray-400",
              )}
            >
              {item.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
