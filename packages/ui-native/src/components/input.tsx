import * as React from "react";
import {
  Modal,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  TextInputProps,
  View,
} from "react-native";

import { cn } from "../utils";
import type { CountryCode } from "../types";
import { Button } from "./button";
import { Icon, type IconType } from "./icon";

export type InputDropdownConfig = {
  value: React.ReactNode;
  options: Array<{ label: string; value: string }>;
  onSelect: (value: string) => void;
};

export type InputProps = Omit<TextInputProps, "onChange" | "value"> & {
  id?: string;
  label?: React.ReactNode;
  icon?: { left?: IconType; right?: IconType };
  dropdown?: { left?: InputDropdownConfig; right?: InputDropdownConfig };
  inputButton?: { label: string; onPress?: () => void; disabled?: boolean };
  hideLabel?: boolean;
  hint?: string;
  error?: string;
  required?: boolean;
  options?: string[];
  selectedOption?: string;
  onOptionChange?: (option: string) => void;
  countryCode?: {
    selected: CountryCode;
    options: CountryCode[];
    onSelect: (country: CountryCode) => void;
  };
  value?: string;
  onChangeText?: (value: string) => void;
  onChange?: (value: string) => void;
  type?: string;
  disabled?: boolean;
  className?: string;
};

type OpenMenu = "left" | "right" | "country" | "options" | null;

export const Input = React.forwardRef<TextInput, InputProps>(
  (
    {
      id,
      label,
      icon,
      dropdown,
      inputButton,
      hideLabel,
      hint,
      error,
      required,
      options,
      selectedOption,
      onOptionChange,
      countryCode,
      value,
      onChangeText,
      onChange,
      type,
      disabled,
      className,
      secureTextEntry,
      ...props
    },
    ref,
  ) => {
    const [showPassword, setShowPassword] = React.useState(false);
    const [menu, setMenu] = React.useState<OpenMenu>(null);
    const isPassword = type === "password" || secureTextEntry;

    return (
      <View className={cn("w-full", disabled && "opacity-50", className)}>
        <View className="flex-col gap-1.5">
          {!!label && (
            <Text
              className={cn(
                hideLabel
                  ? "sr-only"
                  : "text-sm font-medium text-dark dark:text-light",
              )}
            >
              {label}
              {required && <Text className="text-red-500"> *</Text>}
            </Text>
          )}

          <View
            className={cn(
              "flex-row items-center gap-2 rounded-lg border px-3 py-2",
              error ? "border-red-200" : "border-gray-400 dark:border-gray-600",
              disabled && "bg-gray-100 dark:bg-gray-800",
            )}
          >
            {dropdown?.left && (
              <Pressable
                onPress={() => setMenu("left")}
                disabled={disabled}
                className="flex-row items-center gap-1"
              >
                {typeof dropdown.left.value === "string" ? (
                  <Text className="text-sm font-medium text-dark dark:text-light">
                    {dropdown.left.value}
                  </Text>
                ) : (
                  dropdown.left.value
                )}
                <Icon type="arrow-drop-down" size="sm" />
              </Pressable>
            )}

            {countryCode && (
              <Pressable
                onPress={() => setMenu("country")}
                disabled={disabled}
                className="mr-2 flex-row items-center gap-1 border-r border-gray-300 pr-2 dark:border-gray-600"
              >
                <Text className="text-sm font-medium text-dark dark:text-light">
                  {countryCode.selected.flag} {countryCode.selected.code}
                </Text>
                <Icon type="arrow-drop-down" size="sm" />
              </Pressable>
            )}

            {icon?.left && <Icon type={icon.left} size="md" />}

            <TextInput
              ref={ref}
              nativeID={id}
              className="min-w-0 flex-1 px-0.5 text-sm text-dark dark:text-light"
              placeholderTextColor="#8b8a9f"
              value={value}
              editable={!disabled}
              secureTextEntry={isPassword && !showPassword}
              onChangeText={(text) => {
                onChangeText?.(text);
                onChange?.(text);
              }}
              {...props}
            />

            {isPassword && (
              <Pressable
                hitSlop={8}
                onPress={() => setShowPassword((current) => !current)}
              >
                <Icon
                  type={showPassword ? "visibility-off" : "visibility"}
                  size="sm"
                />
              </Pressable>
            )}

            {icon?.right && !isPassword && <Icon type={icon.right} size="md" />}

            {options && (
              <Pressable
                onPress={() => setMenu("options")}
                disabled={disabled}
                className="flex-row items-center gap-1"
              >
                <Text className="text-sm text-dark dark:text-light">
                  {selectedOption ?? ""}
                </Text>
                <Icon type="unfold-more" size="sm" />
              </Pressable>
            )}

            {dropdown?.right && (
              <Pressable
                onPress={() => setMenu("right")}
                disabled={disabled}
                className="flex-row items-center gap-1"
              >
                {typeof dropdown.right.value === "string" ? (
                  <Text className="text-sm text-dark dark:text-light">
                    {dropdown.right.value}
                  </Text>
                ) : (
                  dropdown.right.value
                )}
                <Icon type="arrow-drop-down" size="sm" />
              </Pressable>
            )}

            {inputButton && (
              <Button
                size="sm"
                label={inputButton.label}
                disabled={inputButton.disabled}
                onPress={inputButton.onPress}
              />
            )}
          </View>

          {!!hint && !error && (
            <Text className="text-xs text-gray-500 dark:text-gray-400">
              {hint}
            </Text>
          )}
          {!!error && <Text className="text-xs text-red-500">{error}</Text>}
        </View>

        <OptionModal
          open={menu !== null}
          title={
            menu === "country"
              ? "Country code"
              : menu === "options"
                ? "Select option"
                : menu === "right"
                  ? "Select"
                  : "Select"
          }
          options={
            menu === "country" && countryCode
              ? countryCode.options.map((country) => ({
                  key: country.code,
                  label: `${country.flag} ${country.label}`,
                  onPress: () => {
                    countryCode.onSelect(country);
                    setMenu(null);
                  },
                }))
              : menu === "options" && options
                ? options.map((option) => ({
                    key: option,
                    label: option,
                    onPress: () => {
                      onOptionChange?.(option);
                      setMenu(null);
                    },
                  }))
                : menu === "left" && dropdown?.left
                  ? dropdown.left.options.map((option) => ({
                      key: option.value,
                      label: option.label,
                      onPress: () => {
                        dropdown.left?.onSelect(option.value);
                        setMenu(null);
                      },
                    }))
                  : menu === "right" && dropdown?.right
                    ? dropdown.right.options.map((option) => ({
                        key: option.value,
                        label: option.label,
                        onPress: () => {
                          dropdown.right?.onSelect(option.value);
                          setMenu(null);
                        },
                      }))
                    : []
          }
          onClose={() => setMenu(null)}
        />
      </View>
    );
  },
);

Input.displayName = "Input";

type OptionModalProps = {
  open: boolean;
  title: string;
  options: Array<{ key: string; label: string; onPress: () => void }>;
  onClose: () => void;
};

function OptionModal({ open, title, options, onClose }: OptionModalProps) {
  return (
    <Modal
      transparent
      visible={open}
      animationType="fade"
      onRequestClose={onClose}
    >
      <View className="flex-1 items-center justify-center bg-black/40 p-4">
        <Pressable className="absolute inset-0" onPress={onClose} />
        <View className="max-h-80 w-full max-w-sm rounded-xl border border-gray-300 bg-white p-2 dark:border-gray-600 dark:bg-gray-800">
          <Text className="px-2 py-1 text-xs font-semibold uppercase text-gray-500">
            {title}
          </Text>
          <ScrollView>
            {options.map((option) => (
              <Pressable
                key={option.key}
                onPress={option.onPress}
                className="rounded-md px-3 py-2 active:bg-gray-100 dark:active:bg-gray-700"
              >
                <Text className="text-sm text-dark dark:text-light">
                  {option.label}
                </Text>
              </Pressable>
            ))}
            {options.length === 0 && (
              <Text className="px-3 py-2 text-sm text-gray-500">
                No options available
              </Text>
            )}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}
