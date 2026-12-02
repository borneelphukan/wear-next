import * as React from "react";
import { Modal, Pressable, ScrollView, Text, View } from "react-native";

import { cn } from "../utils";
import { Icon } from "./icon";

export type DropdownProps = {
  items: string[] | Record<string, string[]>;
  selectedItem?: string;
  onSelect: (item: string) => void;
  direction?: "up" | "down";
  label?: React.ReactNode | null;
  placeholder?: string;
  disabledItems?: string[];
  isDisabled?: boolean;
  variant?: "small" | "large";
  width?: "full" | "half" | "auto";
  isDatePicker?: boolean;
  className?: string;
  errorMessage?: string;
};

export function Dropdown({
  items,
  selectedItem,
  direction = "down",
  onSelect,
  label,
  placeholder = "Select an option",
  disabledItems = [],
  isDisabled = false,
  variant = "large",
  width = "auto",
  className,
  errorMessage,
}: DropdownProps) {
  const [open, setOpen] = React.useState(false);

  const groups = React.useMemo(() => {
    if (Array.isArray(items)) return [{ name: null, items }];
    return Object.entries(items).map(([name, values]) => ({
      name,
      items: values,
    }));
  }, [items]);

  const select = (item: string) => {
    if (disabledItems.includes(item)) return;
    onSelect(item);
    setOpen(false);
  };

  const widthClass =
    width === "full" ? "w-full" : width === "half" ? "w-1/2" : "w-auto";

  return (
    <View className={cn(widthClass, className)}>
      {!!label && (
        <Text className="mb-1 text-sm font-medium text-dark dark:text-light">
          {label}
        </Text>
      )}
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ disabled: isDisabled, expanded: open }}
        disabled={isDisabled}
        onPress={() => setOpen(true)}
        className={cn(
          "w-full flex-row items-center justify-between rounded-md border px-4 py-2",
          isDisabled
            ? "border-gray-400 bg-gray-100 opacity-60 dark:bg-gray-700"
            : errorMessage
              ? "border-red-500 bg-white dark:bg-gray-700"
              : "border-gray-400 bg-white dark:border-gray-200 dark:bg-gray-700",
          variant === "small" && "p-2.5 text-sm",
        )}
      >
        <Text className="flex-1 text-sm text-dark dark:text-light">
          {selectedItem || placeholder}
        </Text>
        <View style={{ transform: [{ rotate: open ? "180deg" : "0deg" }] }}>
          <Icon type="expand-more" size="md" />
        </View>
      </Pressable>

      {!!errorMessage && (
        <Text className="mt-1 text-xs text-red-500">{errorMessage}</Text>
      )}

      <Modal
        transparent
        visible={open && !isDisabled}
        animationType="fade"
        onRequestClose={() => setOpen(false)}
      >
        <View className="flex-1 items-center justify-center bg-black/40 p-4">
          <Pressable
            className="absolute inset-0"
            onPress={() => setOpen(false)}
          />
          <View
            className={cn(
              "max-h-80 w-full max-w-sm rounded-md border border-gray-400 bg-white p-1 shadow-xl dark:border-gray-200 dark:bg-gray-700",
              direction === "up" ? "mb-auto mt-4" : "mt-auto mb-4",
            )}
          >
            <ScrollView>
              {groups.map((group) => (
                <View key={group.name ?? "items"}>
                  {group.name && (
                    <Text className="bg-gray-50 px-4 py-1.5 text-xs font-bold uppercase tracking-wider text-gray-500 dark:bg-gray-800/50 dark:text-gray-400">
                      {group.name}
                    </Text>
                  )}
                  {group.items.map((item) => {
                    const disabled = disabledItems.includes(item);
                    const selected = selectedItem === item && !disabled;
                    return (
                      <Pressable
                        key={item}
                        accessibilityRole="menuitem"
                        accessibilityState={{ disabled, selected }}
                        disabled={disabled}
                        onPress={() => select(item)}
                        className={cn(
                          "px-4 py-2",
                          disabled
                            ? "bg-gray-50 font-semibold text-gray-400 dark:bg-gray-800 dark:text-gray-500"
                            : "text-dark active:bg-gray-100 dark:text-light dark:active:bg-gray-600",
                          selected && "bg-gray-100 dark:bg-gray-600",
                        )}
                      >
                        <Text
                          className={cn(
                            "text-sm",
                            disabled
                              ? "text-gray-400"
                              : "text-dark dark:text-light",
                          )}
                        >
                          {item}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              ))}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
}
