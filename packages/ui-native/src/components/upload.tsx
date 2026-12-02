import * as React from "react";
import { Pressable, Text, View } from "react-native";

import { cn, formatFileSize } from "../utils";
import { Button } from "./button";
import { Icon } from "./icon";

export type UploadFile = {
  name: string;
  size?: number;
  uri?: string;
  mimeType?: string;
  type?: string;
  [key: string]: unknown;
};

export type UploadProps = {
  value?: UploadFile[];
  onValueChange?: (files: UploadFile[]) => void;
  /** Optional picker. If provided, called when user taps the drop zone. */
  onPick?: () =>
    | Promise<UploadFile[] | UploadFile | void>
    | UploadFile[]
    | UploadFile
    | void;
  className?: string;
  maxSizeInMB?: number;
  showList?: boolean;
  accept?: string[] | Record<string, string[]>;
  multiple?: boolean;
  disabled?: boolean;
  label?: string;
  hint?: string;
};

export function Upload({
  value = [],
  onValueChange,
  onPick,
  className,
  maxSizeInMB = 5,
  showList = true,
  accept,
  multiple = false,
  disabled = false,
  label = "Select File",
  hint,
}: UploadProps) {
  const [dragActive] = React.useState(false);

  const acceptString = React.useMemo(() => {
    if (!accept) return "";
    if (Array.isArray(accept)) return accept.join(", ");
    return Object.values(accept)
      .flat()
      .map((ext) => ext.replace(".", "").toUpperCase())
      .join(", ");
  }, [accept]);

  const handlePick = async () => {
    if (disabled || !onPick) return;
    const picked = await onPick();
    if (!picked) return;
    const nextFiles = Array.isArray(picked) ? picked : [picked];
    const filtered = nextFiles.filter((file) => {
      if (!file.size) return true;
      return file.size <= maxSizeInMB * 1024 * 1024;
    });
    const merged = multiple ? [...value, ...filtered] : filtered.slice(0, 1);
    onValueChange?.(merged);
  };

  const removeFile = (indexToRemove: number) => {
    onValueChange?.(value.filter((_, index) => index !== indexToRemove));
  };

  return (
    <View className={cn("flex-col gap-4", className)}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ disabled }}
        disabled={disabled}
        onPress={handlePick}
        className={cn(
          "items-center justify-center gap-2 rounded-lg border border-dashed border-gray-400 p-8 dark:border-gray-500",
          dragActive && "border-green-200 bg-green-200/5",
          disabled && "opacity-50",
        )}
      >
        <Icon type="description" size="lg" />
        <Text className="text-center text-dark dark:text-light">
          <Text className="font-semibold">{label}</Text> or add from your device
        </Text>
        <Text className="text-sm text-gray-500 dark:text-gray-400">
          {hint ?? `Files | max. ${maxSizeInMB} MB`}
        </Text>
        {!onPick && (
          <Text className="text-xs text-gray-400">
            Provide `onPick` to open a native picker.
          </Text>
        )}
      </Pressable>

      {!!acceptString && (
        <Text className="text-xs text-gray-500 dark:text-gray-400">
          Supported File Formats: {acceptString}
        </Text>
      )}

      {showList && value.length > 0 && (
        <View className="flex-col gap-2">
          {value.map((file, index) => (
            <View
              key={`${file.name}-${index}`}
              className="flex-row items-center justify-between rounded-sm border border-gray-400 bg-gray-100 p-3 dark:border-gray-600 dark:bg-gray-700"
            >
              <View className="mr-3 flex-1 flex-row items-center gap-3">
                <Icon type="description" size="md" />
                <View className="flex-1">
                  <Text
                    numberOfLines={1}
                    className="text-sm font-medium text-dark dark:text-light"
                  >
                    {file.name}
                  </Text>
                  {typeof file.size === "number" && (
                    <Text className="text-xs text-gray-500 dark:text-gray-400">
                      {formatFileSize(file.size)}
                    </Text>
                  )}
                </View>
              </View>
              <Button
                variant="destructive"
                size="icon"
                icon={{ left: <Icon type="delete" size="sm" /> }}
                onPress={() => removeFile(index)}
              />
            </View>
          ))}
        </View>
      )}
    </View>
  );
}
