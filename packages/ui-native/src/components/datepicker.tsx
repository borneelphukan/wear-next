import * as React from "react";
import { Modal, Pressable, Text, View } from "react-native";

import { cn } from "../utils";
import { Calendar } from "./calendar";
import { Icon } from "./icon";
import { Label } from "./label";

export type DatePickerProps = {
  id?: string;
  label: string;
  value?: Date;
  defaultValue?: Date;
  onChange?: (date: Date | undefined) => void;
  onValueChange?: (date: Date | undefined) => void;
  hideLabel?: boolean;
  hint?: string;
  error?: string;
  fromYear?: number;
  toYear?: number;
  disablePast?: boolean;
  placeholder?: string;
  disabled?: boolean;
  className?: string;
};

export function DatePicker({
  id,
  label,
  value,
  defaultValue,
  onChange,
  onValueChange,
  hideLabel,
  hint,
  error,
  fromYear = new Date().getFullYear() - 100,
  toYear = new Date().getFullYear() + 10,
  disablePast = false,
  placeholder = "Select date",
  disabled = false,
  className,
}: DatePickerProps) {
  const [internal, setInternal] = React.useState<Date | undefined>(
    defaultValue,
  );
  const [open, setOpen] = React.useState(false);
  const controlled = value !== undefined;
  const date = controlled ? value : internal;

  const update = (next: Date | undefined) => {
    if (!controlled) setInternal(next);
    onChange?.(next);
    onValueChange?.(next);
  };

  return (
    <View
      className={cn("flex-col gap-1.5", disabled && "opacity-50", className)}
    >
      <Label className={hideLabel ? "sr-only" : ""}>{label}</Label>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityState={{ disabled }}
        nativeID={id}
        disabled={disabled}
        onPress={() => setOpen(true)}
        className={cn(
          "w-48 flex-row items-center justify-between rounded-md border border-gray-300 bg-white px-3 py-2 dark:border-gray-600 dark:bg-gray-800",
          error && "border-red-200",
        )}
      >
        <Text className="text-sm text-dark dark:text-light">
          {date ? date.toLocaleDateString() : placeholder}
        </Text>
        <Icon type="keyboard-arrow-down" size="sm" />
      </Pressable>

      {!!hint && !error && (
        <Text className="text-xs text-gray-500 dark:text-gray-400">{hint}</Text>
      )}
      {!!error && <Text className="text-xs text-red-500">{error}</Text>}

      <Modal
        transparent
        visible={open}
        animationType="fade"
        onRequestClose={() => setOpen(false)}
      >
        <View className="flex-1 items-center justify-center bg-black/40 p-4">
          <Pressable
            className="absolute inset-0"
            onPress={() => setOpen(false)}
          />
          <Calendar
            mode="single"
            selected={date}
            fromYear={fromYear}
            toYear={toYear}
            disablePast={disablePast}
            onSelect={(next) => {
              update(next instanceof Date ? next : undefined);
              setOpen(false);
            }}
          />
        </View>
      </Modal>
    </View>
  );
}
