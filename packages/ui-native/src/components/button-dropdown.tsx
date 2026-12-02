import * as React from "react";
import { Modal, Pressable, ScrollView, Text, View } from "react-native";

import { cn } from "../utils";
import { Button, type ButtonProps } from "./button";
import { Icon, type IconType } from "./icon";

export type DropdownItem = {
  label: string;
  value: string;
  icon?: IconType;
  disabled?: boolean;
};

export type DropdownButtonProps = Omit<ButtonProps, "children"> & {
  items: DropdownItem[];
  prefix?: string;
  label?: string;
  children?: React.ReactNode;
  onSelect?: (value: string) => void;
  variant?: ButtonProps["variant"];
};

export const dropdownVariantStyles: Record<string, string> = {
  primary: "bg-blue-500 border-blue-700",
  success: "bg-green-500 border-green-700",
  destructive: "bg-red-500 border-red-700",
  secondary: "bg-gray-500 border-gray-600",
  outline: "bg-white border-gray-300",
  ghost: "bg-transparent border-gray-300",
  link: "bg-transparent border-gray-300",
};

export const dropdownItemVariantStyles: Record<string, string> = {
  primary: "text-white",
  success: "text-white",
  destructive: "text-white",
  secondary: "text-white",
  outline: "text-dark dark:text-light",
  ghost: "text-dark dark:text-light",
  link: "text-dark dark:text-light",
};

export const DropdownButton = React.forwardRef<
  React.ElementRef<typeof Button>,
  DropdownButtonProps
>(
  (
    {
      items,
      prefix,
      label,
      children,
      onSelect,
      className,
      variant = "primary",
      disabled,
      onPress,
      ...props
    },
    ref,
  ) => {
    const [open, setOpen] = React.useState(false);
    const mainLabel = label ?? (typeof children === "string" ? children : "");

    return (
      <View className={cn("self-start", className)}>
        <Button
          ref={ref}
          variant={variant}
          label={prefix ? `${prefix} ${mainLabel}` : mainLabel || "Select"}
          disabled={disabled}
          icon={{
            left: <Icon type="keyboard-arrow-down" size="md" />,
          }}
          onPress={(event) => {
            onPress?.(event);
            setOpen(true);
          }}
          {...props}
        />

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
            <View
              className={cn(
                "max-h-80 w-full max-w-sm rounded-md border p-1 shadow-md",
                dropdownVariantStyles[variant] ?? dropdownVariantStyles.primary,
              )}
            >
              <ScrollView>
                {items.map((item) => (
                  <Pressable
                    key={item.value}
                    accessibilityRole="menuitem"
                    accessibilityState={{ disabled: item.disabled }}
                    disabled={item.disabled}
                    onPress={() => {
                      onSelect?.(item.value);
                      setOpen(false);
                    }}
                    className={cn(
                      "flex-row items-center gap-2 rounded-sm px-2 py-2",
                      item.disabled && "opacity-50",
                      dropdownItemVariantStyles[variant] ??
                        dropdownItemVariantStyles.primary,
                    )}
                  >
                    {item.icon && <Icon type={item.icon} size="sm" />}
                    <Text
                      className={cn(
                        "text-sm",
                        dropdownItemVariantStyles[variant] ??
                          dropdownItemVariantStyles.primary,
                      )}
                    >
                      {item.label}
                    </Text>
                  </Pressable>
                ))}
              </ScrollView>
            </View>
          </View>
        </Modal>
      </View>
    );
  },
);

DropdownButton.displayName = "DropdownButton";
