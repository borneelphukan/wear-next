import * as React from "react";
import { Modal, Pressable, Text, View, ViewProps } from "react-native";

import { cn } from "../utils";
import { Icon } from "./icon";

type DialogContextValue = {
  open: boolean;
  setOpen: (open: boolean) => void;
};

const DialogContext = React.createContext<DialogContextValue | null>(null);

function useDialog() {
  const value = React.useContext(DialogContext);
  if (!value) throw new Error("Dialog components must be used within Dialog");
  return value;
}

export type DialogProps = {
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  children?: React.ReactNode;
};

export function Dialog({
  open,
  defaultOpen = false,
  onOpenChange,
  children,
}: DialogProps) {
  const [internal, setInternal] = React.useState(defaultOpen);
  const controlled = open !== undefined;
  const value = controlled ? open : internal;

  const setOpen = React.useCallback(
    (next: boolean) => {
      if (!controlled) setInternal(next);
      onOpenChange?.(next);
    },
    [controlled, onOpenChange],
  );

  return (
    <DialogContext.Provider value={{ open: value, setOpen }}>
      {children}
    </DialogContext.Provider>
  );
}

export type DialogTriggerProps = ViewProps & {
  children?: React.ReactNode;
  className?: string;
};

export function DialogTrigger({
  children,
  className,
  ...props
}: DialogTriggerProps) {
  const { setOpen } = useDialog();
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

export function DialogPortal({ children }: { children?: React.ReactNode }) {
  return <>{children}</>;
}

export function DialogClose({
  children,
  onPress,
  ...props
}: ViewProps & { children?: React.ReactNode; onPress?: () => void }) {
  const { setOpen } = useDialog();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => {
        onPress?.();
        setOpen(false);
      }}
      {...props}
    >
      {children}
    </Pressable>
  );
}

export function DialogOverlay({ className, ...props }: ViewProps) {
  return (
    <View
      className={cn("absolute inset-0 bg-black/50", className)}
      {...props}
    />
  );
}

export type DialogContentProps = ViewProps & {
  showCloseButton?: boolean;
  doNotCloseOnInteractOutside?: boolean;
  className?: string;
  children?: React.ReactNode;
};

export function DialogContent({
  showCloseButton = true,
  doNotCloseOnInteractOutside = false,
  className,
  children,
  ...props
}: DialogContentProps) {
  const { open, setOpen } = useDialog();
  const close = () => {
    if (!doNotCloseOnInteractOutside) setOpen(false);
  };

  return (
    <Modal
      transparent
      visible={open}
      animationType="fade"
      onRequestClose={close}
    >
      <View className="flex-1 items-center justify-center bg-black/50 p-4">
        <Pressable className="absolute inset-0" onPress={close} />
        <View
          className={cn(
            "relative w-full max-w-3xl rounded-2xl border border-gray-400/40 bg-white p-4 shadow-2xl dark:border-gray-600 dark:bg-gray-800",
            className,
          )}
          {...props}
        >
          {children}
          {showCloseButton && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Close"
              hitSlop={8}
              onPress={() => setOpen(false)}
              className="absolute right-4 top-4 active:opacity-60"
            >
              <Icon type="close" size="md" />
            </Pressable>
          )}
        </View>
      </View>
    </Modal>
  );
}

export function DialogHeader({ className, ...props }: ViewProps) {
  return <View className={cn("flex-col gap-2", className)} {...props} />;
}

export function DialogFooter({ className, ...props }: ViewProps) {
  return (
    <View
      className={cn(
        "flex-col-reverse gap-2 sm:flex-row sm:justify-end",
        className,
      )}
      {...props}
    />
  );
}

export function DialogTitle({
  className,
  ...props
}: React.ComponentProps<typeof Text>) {
  return (
    <Text
      className={cn(
        "text-lg font-medium leading-none text-dark dark:text-light",
        className,
      )}
      {...props}
    />
  );
}

export function DialogDescription({
  className,
  ...props
}: React.ComponentProps<typeof Text>) {
  return (
    <Text
      className={cn("text-sm text-gray-500 dark:text-gray-400", className)}
      {...props}
    />
  );
}
