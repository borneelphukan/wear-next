import * as React from "react";
import { Pressable, Text, View, ViewProps } from "react-native";

import { cn } from "../utils";
import { Icon } from "./icon";

export type CheckboxProps = Omit<ViewProps, "children"> & {
  id?: string;
  label?: string;
  checked?: boolean;
  defaultChecked?: boolean;
  onCheckedChange?: (checked: boolean) => void;
  onChange?: (checked: boolean) => void;
  disabled?: boolean;
  className?: string;
};

export function Checkbox({
  id,
  label,
  checked,
  defaultChecked = false,
  onCheckedChange,
  onChange,
  disabled = false,
  className,
  ...props
}: CheckboxProps) {
  const [internal, setInternal] = React.useState(defaultChecked);
  const isControlled = checked !== undefined;
  const value = isControlled ? checked : internal;

  const toggle = () => {
    if (disabled) return;
    const next = !value;
    if (!isControlled) setInternal(next);
    onCheckedChange?.(next);
    onChange?.(next);
  };

  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked: value, disabled }}
      accessibilityLabel={label}
      nativeID={id}
      disabled={disabled}
      onPress={toggle}
      className={cn(
        "flex-row items-center",
        disabled && "opacity-50",
        className,
      )}
      {...props}
    >
      <View
        className={cn(
          "mr-2 h-4 w-4 items-center justify-center rounded-sm border",
          value
            ? "border-green-200 bg-green-200"
            : "border-gray-300 bg-white dark:bg-gray-800",
        )}
      >
        {value && <Icon type="check" size="xs" color="default" />}
      </View>
      {!!label && (
        <Text className="text-sm text-dark dark:text-light">{label}</Text>
      )}
    </Pressable>
  );
}
