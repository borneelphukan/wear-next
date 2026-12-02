import * as React from "react";
import { Modal, Pressable, Text, View } from "react-native";

import { cn } from "../utils";
import { Button } from "./button";
import { Icon, type IconType } from "./icon";

export type PopupVariant = "success" | "error" | "info" | "warning";

export type PopupProps = {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  text: string;
  icon?: React.ReactNode;
  confirmButtonText?: string;
  confirmButtonColorClass?: string;
  cancelButtonText?: string;
  showCancelButton?: boolean;
  onConfirm?: () => void;
  variant?: PopupVariant;
};

const variantIcon: Record<PopupVariant, IconType> = {
  success: "check",
  error: "close",
  info: "info",
  warning: "warning",
};

const variantIconBg: Record<PopupVariant, string> = {
  success: "bg-green-100",
  error: "bg-red-100",
  info: "bg-blue-100",
  warning: "bg-yellow-100",
};

export function Popup({
  isOpen,
  onClose,
  title,
  text,
  icon,
  confirmButtonText = "OK",
  confirmButtonColorClass,
  cancelButtonText = "Cancel",
  showCancelButton = false,
  onConfirm,
  variant,
}: PopupProps) {
  const displayIcon =
    icon ??
    (variant ? (
      <View
        className={cn(
          "mx-auto mb-4 h-12 w-12 items-center justify-center rounded-full",
          variantIconBg[variant],
        )}
      >
        <Icon type={variantIcon[variant]} size="lg" />
      </View>
    ) : null);

  return (
    <Modal
      transparent
      visible={isOpen}
      animationType="fade"
      onRequestClose={onClose}
    >
      <View className="flex-1 items-center justify-center bg-black/40 p-4">
        <Pressable className="absolute inset-0" onPress={onClose} />
        <View className="w-full max-w-md rounded-2xl border border-gray-400/20 bg-white p-1 shadow-2xl dark:bg-gray-800">
          <View className="rounded-xl border border-gray-400/20 bg-white p-6 dark:bg-gray-800">
            <View className="items-center">
              {displayIcon}
              <Text className="mb-2 text-center text-lg font-medium text-dark dark:text-light">
                {title}
              </Text>
              <Text className="text-center text-dark/80 dark:text-light/80">
                {text}
              </Text>
            </View>
            <View className="mt-6 flex-row justify-center gap-3">
              {showCancelButton && (
                <Button
                  variant="secondary"
                  label={cancelButtonText}
                  onPress={onClose}
                />
              )}
              <Button
                variant={variant === "error" ? "destructive" : "primary"}
                label={confirmButtonText}
                className={confirmButtonColorClass}
                onPress={onConfirm ?? onClose}
              />
            </View>
          </View>
        </View>
      </View>
    </Modal>
  );
}
