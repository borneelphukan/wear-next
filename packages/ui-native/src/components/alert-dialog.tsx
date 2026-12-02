import * as React from "react";
import { Modal, Pressable, Text, View, ViewProps } from "react-native";

import { cn } from "../utils";
import { Button } from "./button";

type AlertDialogContextValue = {
  open: boolean;
  setOpen: (open: boolean) => void;
};

const AlertDialogContext = React.createContext<AlertDialogContextValue | null>(
  null,
);

function useAlertDialog() {
  const value = React.useContext(AlertDialogContext);
  if (!value) {
    throw new Error("AlertDialog components must be used within AlertDialog");
  }
  return value;
}

export type AlertDialogProps = {
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  children?: React.ReactNode;
};

export function AlertDialog({
  open,
  defaultOpen = false,
  onOpenChange,
  children,
}: AlertDialogProps) {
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
    <AlertDialogContext.Provider value={{ open: value, setOpen }}>
      {children}
    </AlertDialogContext.Provider>
  );
}

export type AlertDialogTriggerProps = ViewProps & {
  children?: React.ReactNode;
  className?: string;
};

export function AlertDialogTrigger({
  children,
  className,
  ...props
}: AlertDialogTriggerProps) {
  const { setOpen } = useAlertDialog();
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

export function AlertDialogPortal({
  children,
}: {
  children?: React.ReactNode;
}) {
  return <>{children}</>;
}

export function AlertDialogOverlay({ className, ...props }: ViewProps) {
  return (
    <View
      className={cn("absolute inset-0 bg-black/50", className)}
      {...props}
    />
  );
}

export type AlertDialogContentProps = ViewProps & {
  className?: string;
  children?: React.ReactNode;
};

export function AlertDialogContent({
  className,
  children,
  ...props
}: AlertDialogContentProps) {
  const { open, setOpen } = useAlertDialog();
  return (
    <Modal
      transparent
      visible={open}
      animationType="fade"
      onRequestClose={() => setOpen(false)}
    >
      <View className="flex-1 items-center justify-center bg-black/50 p-4">
        <Pressable
          className="absolute inset-0"
          onPress={() => setOpen(false)}
        />
        <View
          className={cn(
            "w-full max-w-lg rounded-2xl border border-gray-400/40 bg-white p-1 shadow-2xl dark:border-gray-600 dark:bg-gray-800",
            className,
          )}
          {...props}
        >
          <View className="gap-4 rounded-xl border border-gray-300 bg-white p-6 dark:border-gray-600 dark:bg-gray-800">
            {children}
          </View>
        </View>
      </View>
    </Modal>
  );
}

export function AlertDialogHeader({ className, ...props }: ViewProps) {
  return (
    <View
      className={cn("flex-col gap-2 text-center sm:text-left", className)}
      {...props}
    />
  );
}

export function AlertDialogFooter({ className, ...props }: ViewProps) {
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

export function AlertDialogTitle({
  className,
  ...props
}: React.ComponentProps<typeof Text>) {
  return (
    <Text
      className={cn(
        "text-lg font-semibold text-dark dark:text-light",
        className,
      )}
      {...props}
    />
  );
}

export function AlertDialogDescription({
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

export type AlertDialogActionProps = {
  children?: React.ReactNode;
  label?: string;
  className?: string;
  onPress?: () => void;
  disabled?: boolean;
};

export function AlertDialogAction({
  children,
  label,
  className,
  onPress,
  disabled,
}: AlertDialogActionProps) {
  const { setOpen } = useAlertDialog();
  return (
    <Button
      label={label ?? (typeof children === "string" ? children : undefined)}
      className={className}
      disabled={disabled}
      onPress={() => {
        onPress?.();
        setOpen(false);
      }}
    >
      {typeof children !== "string" ? children : undefined}
    </Button>
  );
}

export function AlertDialogCancel({
  children,
  label = "Cancel",
  className,
  onPress,
  disabled,
}: AlertDialogActionProps) {
  const { setOpen } = useAlertDialog();
  return (
    <Button
      variant="secondary"
      label={label}
      className={className}
      disabled={disabled}
      onPress={() => {
        onPress?.();
        setOpen(false);
      }}
    >
      {typeof children !== "string" ? children : undefined}
    </Button>
  );
}
