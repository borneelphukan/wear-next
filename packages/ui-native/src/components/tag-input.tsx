import * as React from "react";
import {
  NativeSyntheticEvent,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  TextInputKeyPressEventData,
  TextInputProps,
  View,
} from "react-native";

import { cn } from "../utils";
import { Icon } from "./icon";

export type TagInputProps = Omit<TextInputProps, "value" | "onChangeText"> & {
  id?: string;
  label: string;
  value: string[];
  onChange: (tags: string[]) => void;
  validate?: (tag: string) => boolean;
  hideLabel?: boolean;
  hint?: string;
  error?: string;
  options?: string[];
  disabled?: boolean;
  className?: string;
};

export const TagInput = React.forwardRef<TextInput, TagInputProps>(
  (
    {
      id,
      label,
      value = [],
      onChange,
      validate,
      hideLabel,
      hint,
      error,
      options,
      disabled,
      className,
      placeholder,
      onBlur,
      ...props
    },
    ref,
  ) => {
    const [inputValue, setInputValue] = React.useState("");
    const [inputError, setInputError] = React.useState<string>();
    const [focused, setFocused] = React.useState(false);

    const addTag = () => {
      const tag = inputValue.trim();
      if (!tag) return;
      if (value.includes(tag)) {
        setInputError("Tag already exists");
        return;
      }
      if (validate && !validate(tag)) {
        setInputError("Invalid tag format");
        return;
      }
      onChange([...value, tag]);
      setInputValue("");
      setInputError(undefined);
    };

    const removeTag = (index: number) => {
      onChange(value.filter((_, itemIndex) => itemIndex !== index));
    };

    const selectOption = (option: string) => {
      if (value.includes(option)) return;
      onChange([...value, option]);
      setInputValue("");
    };

    const availableOptions = options
      ? options.filter(
          (option) =>
            !value.includes(option) &&
            option.toLowerCase().includes(inputValue.toLowerCase()),
        )
      : [];

    const handleKeyPress = (
      event: NativeSyntheticEvent<TextInputKeyPressEventData>,
    ) => {
      if (event.nativeEvent.key === "Backspace" && inputValue === "") {
        const next = [...value];
        next.pop();
        onChange(next);
      }
    };

    return (
      <View className={cn("w-full", disabled && "opacity-50", className)}>
        <View className="flex-col gap-1.5">
          <Text
            className={cn(
              hideLabel
                ? "sr-only"
                : "text-sm font-medium text-dark dark:text-light",
            )}
          >
            {label}
          </Text>

          <View
            className={cn(
              "min-h-[42px] flex-row flex-wrap items-center gap-2 rounded-lg border px-3 py-2",
              error || inputError
                ? "border-red-200"
                : "border-gray-400 dark:border-gray-600",
            )}
          >
            {value.map((tag, index) => (
              <View
                key={`${tag}-${index}`}
                className="flex-row items-center gap-1 rounded-md border border-gray-300 bg-gray-100 px-2 py-0.5 dark:border-gray-600 dark:bg-gray-700"
              >
                <Text className="text-sm font-medium text-dark dark:text-light">
                  {tag}
                </Text>
                <Pressable onPress={() => removeTag(index)} hitSlop={6}>
                  <Icon type="close" size="xs" />
                </Pressable>
              </View>
            ))}

            <TextInput
              ref={ref}
              nativeID={id}
              value={inputValue}
              editable={!disabled}
              placeholder={value.length === 0 ? placeholder : undefined}
              placeholderTextColor="#8b8a9f"
              className="min-w-[120px] flex-1 py-0.5 text-sm text-dark dark:text-light"
              onChangeText={(text) => {
                setInputValue(text);
                setInputError(undefined);
              }}
              onSubmitEditing={options ? undefined : addTag}
              onKeyPress={handleKeyPress}
              onFocus={() => setFocused(true)}
              onBlur={(event) => {
                if (inputValue.trim() && !options) addTag();
                setFocused(false);
                onBlur?.(event);
              }}
              {...props}
            />

            {options && <Icon type="arrow-drop-down" size="md" />}
          </View>

          {!!options && focused && (
            <View className="max-h-48 rounded-lg border border-gray-300 bg-white p-1 dark:border-gray-600 dark:bg-gray-800">
              <ScrollView keyboardShouldPersistTaps="handled">
                {availableOptions.map((option) => (
                  <Pressable
                    key={option}
                    onPress={() => selectOption(option)}
                    className="rounded-md px-2 py-1.5 active:bg-gray-100 dark:active:bg-gray-700"
                  >
                    <Text className="text-sm text-dark dark:text-light">
                      {option}
                    </Text>
                  </Pressable>
                ))}
                {availableOptions.length === 0 && (
                  <Text className="px-2 py-1.5 text-sm italic text-gray-500">
                    No more options available
                  </Text>
                )}
              </ScrollView>
            </View>
          )}

          {!!hint && !error && !inputError && (
            <Text className="text-xs text-gray-500 dark:text-gray-400">
              {hint}
            </Text>
          )}
          {!!(error || inputError) && (
            <Text className="text-xs text-red-500">{inputError || error}</Text>
          )}
        </View>
      </View>
    );
  },
);

TagInput.displayName = "TagInput";
