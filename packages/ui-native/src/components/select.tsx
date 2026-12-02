import * as React from "react";
import { Modal, Pressable, ScrollView, Text, View } from "react-native";

import { cn } from "../utils";
import { Icon, type IconType } from "./icon";
import { Switch } from "./switch";

export type SelectValue = {
  label: string;
  value: string;
  icon?: IconType;
};

export type SelectSwitchValue = {
  label: string;
  id: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  icon?: IconType;
};

export type SelectActionButton = {
  label: string;
  icon?: IconType;
  onClick: () => void;
};

export type SelectGroupValue = {
  groupName: string | null;
  values: SelectValue[];
};

type BaseSelectProps = {
  id?: string;
  label: string;
  iconLeft?: IconType;
  hideLabel?: boolean;
  triggerPlaceholder?: string;
  values: SelectValue[] | SelectGroupValue[];
  hint?: React.ReactNode;
  error?: React.ReactNode;
  switchItems?: SelectSwitchValue[];
  actionButton?: SelectActionButton;
  disabled?: boolean;
  className?: string;
};

export type SelectProps = BaseSelectProps &
  (
    | {
        multiple?: false;
        value?: string;
        onValueChange?: (value: string) => void;
        multiDisplayFormatter?: never;
      }
    | {
        multiple: true;
        value?: string[];
        onValueChange?: (value: string[]) => void;
        multiDisplayFormatter?: (
          selectedValues: string[],
          allValues: SelectValue[],
        ) => React.ReactNode;
      }
  );

const MAX_DISPLAY_ITEMS = 2;

function defaultMultiDisplayFormatter(
  selectedValues: string[],
  allValues: SelectValue[],
) {
  const labels = selectedValues.map(
    (value) => allValues.find((item) => item.value === value)?.label ?? value,
  );
  if (labels.length <= MAX_DISPLAY_ITEMS) return labels.join(", ");
  return `${labels.slice(0, MAX_DISPLAY_ITEMS).join(", ")}, +${
    labels.length - MAX_DISPLAY_ITEMS
  } more`;
}

export function Select(props: SelectProps) {
  const {
    id,
    label,
    iconLeft,
    hideLabel,
    triggerPlaceholder = "Select an option",
    values,
    hint,
    error,
    switchItems,
    actionButton,
    disabled = false,
    className,
  } = props;

  const [open, setOpen] = React.useState(false);
  const multiple = props.multiple === true;
  const selectedValues =
    multiple && Array.isArray(props.value) ? props.value : [];

  const flatValues = React.useMemo(
    () =>
      values.flatMap((item) =>
        "groupName" in item ? item.values : (item as SelectValue),
      ),
    [values],
  );

  const displayValue = React.useMemo(() => {
    if (multiple && selectedValues.length > 0) {
      const formatter =
        props.multiDisplayFormatter ?? defaultMultiDisplayFormatter;
      return formatter(selectedValues, flatValues);
    }
    if (!multiple && props.value !== undefined) {
      return (
        flatValues.find((item) => item.value === props.value)?.label ??
        props.value
      );
    }
    return triggerPlaceholder;
  }, [flatValues, multiple, props, selectedValues, triggerPlaceholder]);

  const handleValueChange = (value: string) => {
    if (multiple) {
      const next = selectedValues.includes(value)
        ? selectedValues.filter((item) => item !== value)
        : [...selectedValues, value];
      (props.onValueChange as ((values: string[]) => void) | undefined)?.(next);
      return;
    }
    (props.onValueChange as ((value: string) => void) | undefined)?.(value);
    setOpen(false);
  };

  return (
    <View className={cn("w-full gap-1.5", disabled && "opacity-50", className)}>
      {!!label && (
        <Text
          nativeID={id}
          className={cn(
            hideLabel
              ? "sr-only"
              : "mb-1 text-left text-sm font-medium text-gray-500 dark:text-gray-300",
          )}
        >
          {label}
        </Text>
      )}

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityState={{ disabled, expanded: open }}
        disabled={disabled}
        onPress={() => setOpen(true)}
        className={cn(
          "flex-row items-center justify-between rounded-lg border px-3 py-2",
          error ? "border-red-500" : "border-gray-400 dark:border-gray-600",
        )}
      >
        <View className="flex-row flex-1 items-center gap-2 pr-2">
          {iconLeft && <Icon type={iconLeft} size="md" />}
          <Text
            className={cn(
              "flex-1 text-sm",
              displayValue === triggerPlaceholder
                ? "text-gray-500"
                : "text-dark dark:text-light",
            )}
            numberOfLines={1}
          >
            {displayValue}
          </Text>
        </View>
        <Icon type="arrow-drop-down" size="md" />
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
          <View className="max-h-[75%] w-full max-w-sm rounded-lg border border-gray-300 bg-white p-1 shadow-md dark:border-gray-600 dark:bg-gray-800">
            <ScrollView>
              {values.map((item, index) => {
                if ("groupName" in item) {
                  return (
                    <View key={`group-${index}`}>
                      {item.groupName && (
                        <Text className="px-2 py-1.5 text-xs text-gray-400">
                          {item.groupName}
                        </Text>
                      )}
                      {item.values.map((option) => (
                        <SelectOption
                          key={option.value}
                          option={option}
                          selected={
                            multiple
                              ? selectedValues.includes(option.value)
                              : props.value === option.value
                          }
                          onPress={() => handleValueChange(option.value)}
                        />
                      ))}
                    </View>
                  );
                }
                const option = item as SelectValue;
                return (
                  <SelectOption
                    key={`${option.value}-${index}`}
                    option={option}
                    selected={
                      multiple
                        ? selectedValues.includes(option.value)
                        : props.value === option.value
                    }
                    onPress={() => handleValueChange(option.value)}
                  />
                );
              })}

              {switchItems?.map((item) => (
                <View key={item.id} className="px-2 py-1">
                  <Switch
                    label={item.label}
                    checked={item.checked}
                    onChange={item.onChange}
                  />
                </View>
              ))}

              {actionButton && (
                <Pressable
                  accessibilityRole="button"
                  onPress={() => {
                    actionButton.onClick();
                    setOpen(false);
                  }}
                  className="mt-1 flex-row items-center justify-center gap-2 rounded-sm border border-dashed border-gray-300 px-2 py-2 active:bg-gray-100 dark:border-gray-600 dark:active:bg-gray-700"
                >
                  {actionButton.icon && (
                    <Icon type={actionButton.icon} size="md" />
                  )}
                  <Text className="text-sm text-dark dark:text-light">
                    {actionButton.label}
                  </Text>
                </Pressable>
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
}

function SelectOption({
  option,
  selected,
  onPress,
}: {
  option: SelectValue;
  selected: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="menuitem"
      accessibilityState={{ selected }}
      onPress={onPress}
      className="relative flex-row items-center gap-2 rounded-sm px-2 py-2 active:bg-gray-100 dark:active:bg-gray-700"
    >
      {option.icon && <Icon type={option.icon} size="md" />}
      <Text className="flex-1 text-sm text-dark dark:text-light">
        {option.label}
      </Text>
      {selected && <Icon type="check" size="sm" />}
    </Pressable>
  );
}
