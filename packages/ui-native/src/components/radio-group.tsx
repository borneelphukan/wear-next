import * as React from "react";
import { Pressable, Text, View, ViewProps } from "react-native";

import { cn } from "../utils";

type RadioGroupContextValue = {
  value?: string;
  setValue: (value: string) => void;
  disabled?: boolean;
};

const RadioGroupContext = React.createContext<RadioGroupContextValue | null>(
  null,
);

export type RadioGroupProps = ViewProps & {
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  disabled?: boolean;
  className?: string;
};

export function RadioGroup({
  value,
  defaultValue,
  onValueChange,
  disabled,
  className,
  children,
  ...props
}: RadioGroupProps) {
  const [internal, setInternal] = React.useState(defaultValue);
  const controlled = value !== undefined;
  const current = controlled ? value : internal;

  const setValue = React.useCallback(
    (next: string) => {
      if (!controlled) setInternal(next);
      onValueChange?.(next);
    },
    [controlled, onValueChange],
  );

  return (
    <RadioGroupContext.Provider value={{ value: current, setValue, disabled }}>
      <View className={cn("gap-3", className)} {...props}>
        {children}
      </View>
    </RadioGroupContext.Provider>
  );
}

export type RadioGroupItemProps = ViewProps & {
  value: string;
  label?: React.ReactNode;
  disabled?: boolean;
  className?: string;
};

export function RadioGroupItem({
  value,
  label,
  disabled,
  className,
  ...props
}: RadioGroupItemProps) {
  const context = React.useContext(RadioGroupContext);
  if (!context) {
    throw new Error("RadioGroupItem must be used within RadioGroup");
  }
  const checked = context.value === value;
  const isDisabled = disabled || context.disabled;

  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ checked, disabled: !!isDisabled }}
      disabled={isDisabled}
      onPress={() => context.setValue(value)}
      className={cn(
        "flex-row items-center gap-2",
        isDisabled && "opacity-50",
        className,
      )}
      {...props}
    >
      <View
        className={cn(
          "h-4 w-4 items-center justify-center rounded-full border",
          checked
            ? "border-green-200 bg-green-200"
            : "border-gray-300 bg-white dark:bg-gray-800",
        )}
      >
        {checked && <View className="h-2 w-2 rounded-full bg-white" />}
      </View>
      {typeof label === "string" ? (
        <Text className="text-sm text-dark dark:text-light">{label}</Text>
      ) : (
        label
      )}
    </Pressable>
  );
}
