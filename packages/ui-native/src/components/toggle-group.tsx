import * as React from "react";
import { Pressable, Text, View, ViewProps } from "react-native";

import { cn, toNativeIconName } from "../utils";
import { Icon, type IconType } from "./icon";
import { toggleVariants, type ToggleSize, type ToggleVariant } from "./toggle";

type ToggleGroupContextValue = {
  value: string[];
  toggle: (value: string) => void;
  variant?: ToggleVariant;
  size?: ToggleSize;
};

const ToggleGroupContext = React.createContext<ToggleGroupContextValue | null>(
  null,
);

export type ToggleGroupProps = ViewProps & {
  type?: "single" | "multiple";
  value?: string | string[];
  defaultValue?: string | string[];
  onValueChange?: (value: string | string[]) => void;
  variant?: ToggleVariant;
  size?: ToggleSize;
  className?: string;
};

export function ToggleGroup({
  type = "single",
  value,
  defaultValue,
  onValueChange,
  variant,
  size,
  className,
  children,
  ...props
}: ToggleGroupProps) {
  const toArray = (input?: string | string[]) =>
    input === undefined ? [] : Array.isArray(input) ? input : [input];

  const [internal, setInternal] = React.useState<string[]>(() =>
    toArray(defaultValue),
  );
  const controlled = value !== undefined;
  const values = controlled ? toArray(value) : internal;

  const toggle = React.useCallback(
    (itemValue: string) => {
      let next: string[];
      if (type === "single") {
        next = values.includes(itemValue) ? [] : [itemValue];
      } else {
        next = values.includes(itemValue)
          ? values.filter((item) => item !== itemValue)
          : [...values, itemValue];
      }
      if (!controlled) setInternal(next);
      onValueChange?.(type === "single" ? (next[0] ?? "") : next);
    },
    [controlled, onValueChange, type, values],
  );

  return (
    <ToggleGroupContext.Provider
      value={{ value: values, toggle, variant, size }}
    >
      <View
        className={cn(
          "flex-row items-center rounded-md border border-gray-300 dark:border-gray-600",
          className,
        )}
        {...props}
      >
        {children}
      </View>
    </ToggleGroupContext.Provider>
  );
}

export type ToggleGroupItemProps = Omit<ViewProps, "children"> & {
  value: string;
  label?: string;
  description?: string;
  icon?: IconType | string;
  disabled?: boolean;
  className?: string;
  children?: React.ReactNode;
};

export function ToggleGroupItem({
  value,
  label,
  description,
  icon,
  disabled,
  className,
  children,
  ...props
}: ToggleGroupItemProps) {
  const context = React.useContext(ToggleGroupContext);
  if (!context) {
    throw new Error("ToggleGroupItem must be used within ToggleGroup");
  }

  const active = context.value.includes(value);

  if (description || label) {
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ selected: active, disabled: !!disabled }}
        disabled={disabled}
        onPress={() => context.toggle(value)}
        className={cn(
          "flex-1 flex-row items-center gap-4 border-l border-gray-300 p-3 first:border-l-0 dark:border-gray-600",
          active ? "bg-gray-100 dark:bg-gray-700" : "bg-white dark:bg-gray-800",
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
        <View className="flex-1">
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
      accessibilityState={{ selected: active, disabled: !!disabled }}
      disabled={disabled}
      onPress={() => context.toggle(value)}
      className={cn(
        toggleVariants({ variant: context.variant, size: context.size }),
        "min-w-0 flex-1 rounded-none border-0 border-l border-gray-300 shadow-none first:border-l-0 dark:border-gray-600",
        active ? "bg-gray-100 dark:bg-gray-700" : "",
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
