import * as React from "react";
import { Text, TextInput, TextInputProps, View } from "react-native";

import { cn } from "../utils";

export type TextareaProps = TextInputProps & {
  id?: string;
  label?: string;
  hideLabel?: boolean;
  hint?: string;
  error?: string;
  className?: string;
};

export const TextArea = React.forwardRef<TextInput, TextareaProps>(
  (
    {
      className,
      id,
      label,
      hideLabel,
      hint,
      error,
      multiline = true,
      ...props
    },
    ref,
  ) => {
    return (
      <View className={cn("w-full", props.editable === false && "opacity-50")}>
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
            </Text>
          )}
          <View
            className={cn(
              "rounded-lg border px-3 py-2",
              error ? "border-red-200" : "border-gray-400 dark:border-gray-600",
              className,
            )}
          >
            <TextInput
              ref={ref}
              nativeID={id}
              multiline={multiline}
              textAlignVertical="top"
              placeholderTextColor="#8b8a9f"
              className="min-h-16 w-full px-0.5 text-sm text-dark dark:text-light"
              {...props}
            />
          </View>
          {!!hint && !error && (
            <Text className="text-xs text-gray-500 dark:text-gray-400">
              {hint}
            </Text>
          )}
          {!!error && <Text className="text-xs text-red-500">{error}</Text>}
        </View>
      </View>
    );
  },
);

TextArea.displayName = "TextArea";

export { TextArea as Textarea };
