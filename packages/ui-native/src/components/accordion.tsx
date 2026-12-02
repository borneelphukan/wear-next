import * as React from "react";
import { Pressable, Text, View, ViewProps } from "react-native";

import { cn } from "../utils";
import { Icon } from "./icon";

type AccordionMode = "text" | "card";
type AccordionValue = string | string[];

type AccordionContextValue = {
  activeValues: string[];
  toggleItem: (value: string) => void;
  mode: AccordionMode;
};

const AccordionContext = React.createContext<AccordionContextValue | null>(
  null,
);
const AccordionItemContext = React.createContext<{ value: string } | null>(
  null,
);

export type AccordionProps = ViewProps & {
  type?: "single" | "multiple";
  collapsible?: boolean;
  defaultValue?: AccordionValue;
  value?: AccordionValue;
  onValueChange?: (value: AccordionValue) => void;
  mode?: AccordionMode;
  className?: string;
};

export function Accordion({
  type = "single",
  collapsible = false,
  defaultValue,
  value,
  onValueChange,
  mode = "text",
  className,
  children,
  ...props
}: AccordionProps) {
  const [internal, setInternal] = React.useState<string[]>(() =>
    defaultValue
      ? Array.isArray(defaultValue)
        ? defaultValue
        : [defaultValue]
      : [],
  );

  const activeValues = value
    ? Array.isArray(value)
      ? value
      : [value]
    : internal;

  const toggleItem = React.useCallback(
    (itemValue: string) => {
      let next: string[];
      if (type === "single") {
        const open = activeValues.includes(itemValue);
        next = open ? (collapsible ? [] : [itemValue]) : [itemValue];
      } else {
        next = activeValues.includes(itemValue)
          ? activeValues.filter((item) => item !== itemValue)
          : [...activeValues, itemValue];
      }
      if (value === undefined) setInternal(next);
      onValueChange?.(type === "single" ? (next[0] ?? "") : next);
    },
    [activeValues, collapsible, onValueChange, type, value],
  );

  return (
    <AccordionContext.Provider value={{ activeValues, toggleItem, mode }}>
      <View
        className={cn(mode === "card" ? "gap-4" : "", className)}
        {...props}
      >
        {children}
      </View>
    </AccordionContext.Provider>
  );
}

export type AccordionItemProps = ViewProps & {
  value: string;
  className?: string;
};

export function AccordionItem({
  value,
  className,
  children,
  ...props
}: AccordionItemProps) {
  const context = React.useContext(AccordionContext);
  if (!context) throw new Error("AccordionItem must be used within Accordion");
  const open = context.activeValues.includes(value);

  return (
    <AccordionItemContext.Provider value={{ value }}>
      <View
        accessibilityState={{ expanded: open }}
        className={cn(
          context.mode === "text"
            ? "border-b border-gray-200 dark:border-gray-700"
            : "rounded-xl border border-gray-400 bg-white shadow-sm dark:border-gray-700 dark:bg-gray-800",
          className,
        )}
        {...props}
      >
        {children}
      </View>
    </AccordionItemContext.Provider>
  );
}

export type AccordionTriggerProps = {
  children?: React.ReactNode;
  subtitle?: React.ReactNode;
  className?: string;
  onPress?: () => void;
  disabled?: boolean;
};

export function AccordionTrigger({
  children,
  subtitle,
  className,
  onPress,
  disabled,
}: AccordionTriggerProps) {
  const context = React.useContext(AccordionContext);
  const item = React.useContext(AccordionItemContext);
  if (!context || !item) {
    throw new Error("AccordionTrigger must be used within AccordionItem");
  }

  const open = context.activeValues.includes(item.value);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ expanded: open, disabled: !!disabled }}
      disabled={disabled}
      onPress={() => {
        context.toggleItem(item.value);
        onPress?.();
      }}
      className={cn(
        "w-full flex-row items-start justify-between gap-4 py-5",
        context.mode === "card" ? "px-6" : "",
        disabled && "opacity-50",
        className,
      )}
    >
      <View className="flex-1 gap-1.5">
        {typeof children === "string" ? (
          <Text className="text-base font-semibold text-dark dark:text-light">
            {children}
          </Text>
        ) : (
          children
        )}
        {!!subtitle && (
          <View>
            {typeof subtitle === "string" ? (
              <Text className="text-sm font-normal text-gray-500 dark:text-gray-400">
                {subtitle}
              </Text>
            ) : (
              subtitle
            )}
          </View>
        )}
      </View>
      <View style={{ transform: [{ rotate: open ? "180deg" : "0deg" }] }}>
        <Icon type="keyboard-arrow-down" size="md" />
      </View>
    </Pressable>
  );
}

export type AccordionContentProps = ViewProps & { className?: string };

export function AccordionContent({
  className,
  children,
  ...props
}: AccordionContentProps) {
  const context = React.useContext(AccordionContext);
  const item = React.useContext(AccordionItemContext);
  if (!context || !item) {
    throw new Error("AccordionContent must be used within AccordionItem");
  }
  if (!context.activeValues.includes(item.value)) return null;

  return (
    <View
      className={cn("pb-6", context.mode === "card" ? "px-6" : "", className)}
      {...props}
    >
      {typeof children === "string" ? (
        <Text className="text-sm leading-relaxed text-gray-600 dark:text-gray-300">
          {children}
        </Text>
      ) : (
        children
      )}
    </View>
  );
}
