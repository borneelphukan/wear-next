import * as React from "react";
import { Pressable, TextInput, View, ViewProps } from "react-native";

import { cn } from "../utils";
import { Icon } from "./icon";

export type SearchBarProps = Omit<ViewProps, "children"> & {
  value: string;
  placeholder?: string;
  mode?: "table" | "type";
  onChange: (value: string) => void;
  onChangeText?: (value: string) => void;
  className?: string;
  editable?: boolean;
};

export function SearchBar({
  value,
  placeholder = "",
  mode,
  onChange,
  onChangeText,
  className,
  editable = true,
  ...props
}: SearchBarProps) {
  if (mode === "table" && !placeholder) {
    throw new Error(
      "The 'placeholder' parameter is mandatory when 'mode' is set to 'table'.",
    );
  }

  const resolvedPlaceholder =
    mode === "type" && !placeholder ? "Search" : placeholder;

  return (
    <View className={cn("relative w-full", className)} {...props}>
      <TextInput
        value={value}
        placeholder={resolvedPlaceholder}
        placeholderTextColor="#8b8a9f"
        editable={editable}
        onChangeText={(text) => {
          onChange(text);
          onChangeText?.(text);
        }}
        className="w-full rounded-lg border border-gray-300 bg-white px-4 py-2 pr-11 text-dark shadow-sm dark:border-gray-600 dark:bg-gray-700 dark:text-light"
      />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Search"
        className="absolute inset-y-0 right-4 items-center justify-center active:opacity-70"
      >
        <Icon type="search" size="md" />
      </Pressable>
    </View>
  );
}
