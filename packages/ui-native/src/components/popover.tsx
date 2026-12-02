import * as React from "react";
import { Modal, Pressable, View, ViewProps } from "react-native";

import { cn } from "../utils";

type PopoverContextValue = {
  open: boolean;
  setOpen: (open: boolean) => void;
};

const PopoverContext = React.createContext<PopoverContextValue | null>(null);

function usePopover() {
  const value = React.useContext(PopoverContext);
  if (!value) throw new Error("Popover components must be used within Popover");
  return value;
}

export type PopoverProps = {
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  children?: React.ReactNode;
};

export function Popover({
  open,
  defaultOpen = false,
  onOpenChange,
  children,
}: PopoverProps) {
  const [internal, setInternal] = React.useState(defaultOpen);
  const isControlled = open !== undefined;
  const value = isControlled ? open : internal;

  const setOpen = React.useCallback(
    (next: boolean) => {
      if (!isControlled) setInternal(next);
      onOpenChange?.(next);
    },
    [isControlled, onOpenChange],
  );

  return (
    <PopoverContext.Provider value={{ open: value, setOpen }}>
      {children}
    </PopoverContext.Provider>
  );
}

export type PopoverTriggerProps = ViewProps & {
  children?: React.ReactNode;
  className?: string;
};

export function PopoverTrigger({
  children,
  className,
  ...props
}: PopoverTriggerProps) {
  const { setOpen } = usePopover();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => setOpen(true)}
      className={className}
      {...props}
    >
      {children}
    </Pressable>
  );
}

export type PopoverAnchorProps = ViewProps & { children?: React.ReactNode };

export function PopoverAnchor(props: PopoverAnchorProps) {
  return <View {...props} />;
}

export type PopoverContentProps = ViewProps & {
  align?: "start" | "center" | "end";
  sideOffset?: number;
  className?: string;
  children?: React.ReactNode;
  onClose?: () => void;
};

export function PopoverContent({
  align = "center",
  sideOffset = 4,
  className,
  children,
  onClose,
  ...props
}: PopoverContentProps) {
  const { open, setOpen } = usePopover();
  const close = () => {
    setOpen(false);
    onClose?.();
  };

  return (
    <Modal
      transparent
      visible={open}
      animationType="fade"
      onRequestClose={close}
    >
      <View className="flex-1 items-center justify-center bg-black/30 p-4">
        <Pressable className="absolute inset-0" onPress={close} />
        <View
          className={cn(
            "w-72 rounded-md border border-gray-300 bg-white p-4 shadow-md dark:border-gray-600 dark:bg-gray-800",
            align === "start"
              ? "self-start"
              : align === "end"
                ? "self-end"
                : "",
            className,
          )}
          style={{ marginTop: sideOffset }}
          {...props}
        >
          {children}
        </View>
      </View>
    </Modal>
  );
}
