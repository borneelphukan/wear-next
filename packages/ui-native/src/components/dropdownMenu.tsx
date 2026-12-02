import * as React from "react";
import {
  Modal,
  Pressable,
  ScrollView,
  Text,
  View,
  ViewProps,
} from "react-native";

import { cn, resolveChildren } from "../utils";
import { Icon } from "./icon";

type MenuContextValue = {
  open: boolean;
  setOpen: (open: boolean) => void;
};

const MenuContext = React.createContext<MenuContextValue | null>(null);

function useMenu() {
  const context = React.useContext(MenuContext);
  if (!context) {
    throw new Error("DropdownMenu parts must be used within DropdownMenu");
  }
  return context;
}

const SubContext = React.createContext<MenuContextValue | null>(null);

export type DropdownMenuProps = {
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  children?: React.ReactNode;
};

export function DropdownMenu({
  open,
  defaultOpen = false,
  onOpenChange,
  children,
}: DropdownMenuProps) {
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
    <MenuContext.Provider value={{ open: value, setOpen }}>
      {children}
    </MenuContext.Provider>
  );
}

export type DropdownMenuTriggerProps = React.ComponentProps<typeof Pressable>;

export function DropdownMenuTrigger({
  children,
  onPress,
  ...props
}: DropdownMenuTriggerProps) {
  const { setOpen } = useMenu();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={(event) => {
        onPress?.(event);
        setOpen(true);
      }}
      {...props}
    >
      {children}
    </Pressable>
  );
}

export function DropdownMenuPortal({
  children,
}: {
  children?: React.ReactNode;
}) {
  return <>{children}</>;
}

export type DropdownMenuContentProps = ViewProps & {
  align?: "start" | "center" | "end";
  sideOffset?: number;
  className?: string;
  children?: React.ReactNode;
};

export function DropdownMenuContent({
  align = "start",
  className,
  children,
  ...props
}: DropdownMenuContentProps) {
  const { open, setOpen } = useMenu();
  return (
    <Modal
      transparent
      visible={open}
      animationType="fade"
      onRequestClose={() => setOpen(false)}
    >
      <View className="flex-1 items-center justify-center bg-black/30 p-4">
        <Pressable
          accessibilityLabel="Close menu"
          className="absolute inset-0"
          onPress={() => setOpen(false)}
        />
        <View
          className={cn(
            "z-50 max-h-[70%] min-w-44 rounded-md border border-gray-300 bg-white p-1 shadow-lg dark:border-gray-600 dark:bg-gray-800",
            align === "center" && "self-center",
            align === "end" && "self-end",
            className,
          )}
          {...props}
        >
          <ScrollView>{children}</ScrollView>
        </View>
      </View>
    </Modal>
  );
}

export function DropdownMenuGroup({ className, ...props }: ViewProps) {
  return <View className={cn("py-1", className)} {...props} />;
}

export type DropdownMenuItemProps = React.ComponentProps<typeof Pressable> & {
  inset?: boolean;
  variant?: "default" | "destructive";
  onSelect?: () => void;
};

export function DropdownMenuItem({
  className,
  children,
  inset,
  variant = "default",
  onSelect,
  onPress,
  disabled,
  ...props
}: DropdownMenuItemProps) {
  const { setOpen } = useMenu();
  return (
    <Pressable
      accessibilityRole="menuitem"
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={(event) => {
        onPress?.(event);
        onSelect?.();
        setOpen(false);
      }}
      className={cn(
        "relative flex-row items-center gap-2 rounded-sm px-2 py-1.5",
        variant === "destructive"
          ? "text-red-500"
          : "text-dark dark:text-light",
        inset && "pl-8",
        disabled && "opacity-50",
        className,
      )}
      {...props}
    >
      {typeof children === "string" ? (
        <Text
          className={cn(
            "text-sm",
            variant === "destructive"
              ? "text-red-500"
              : "text-dark dark:text-light",
          )}
        >
          {children}
        </Text>
      ) : (
        resolveChildren(children)
      )}
    </Pressable>
  );
}

export type DropdownMenuCheckboxItemProps = Omit<
  DropdownMenuItemProps,
  "onSelect" | "variant"
> & {
  checked?: boolean;
  onCheckedChange?: (checked: boolean) => void;
};

export function DropdownMenuCheckboxItem({
  className,
  children,
  checked = false,
  onCheckedChange,
  onPress,
  ...props
}: DropdownMenuCheckboxItemProps) {
  const { setOpen } = useMenu();
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked }}
      onPress={(event) => {
        onPress?.(event);
        onCheckedChange?.(!checked);
        setOpen(false);
      }}
      className={cn(
        "relative flex-row items-center gap-2 rounded-sm py-1.5 pl-8 pr-2",
        className,
      )}
      {...props}
    >
      <View className="absolute left-2 items-center justify-center">
        {checked && <Icon type="check" size="sm" />}
      </View>
      {typeof children === "string" ? (
        <Text className="text-sm text-dark dark:text-light">{children}</Text>
      ) : (
        resolveChildren(children)
      )}
    </Pressable>
  );
}

type RadioContextValue = {
  value?: string;
  setValue: (value: string) => void;
};

const RadioContext = React.createContext<RadioContextValue | null>(null);

export type DropdownMenuRadioGroupProps = ViewProps & {
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
};

export function DropdownMenuRadioGroup({
  value,
  defaultValue,
  onValueChange,
  children,
  ...props
}: DropdownMenuRadioGroupProps) {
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
    <RadioContext.Provider value={{ value: current, setValue }}>
      <View {...props}>{children}</View>
    </RadioContext.Provider>
  );
}

export type DropdownMenuRadioItemProps = Omit<
  DropdownMenuItemProps,
  "onSelect" | "variant"
> & {
  value: string;
};

export function DropdownMenuRadioItem({
  value,
  children,
  className,
  onPress,
  ...props
}: DropdownMenuRadioItemProps) {
  const radio = React.useContext(RadioContext);
  const { setOpen } = useMenu();
  if (!radio) {
    throw new Error(
      "DropdownMenuRadioItem must be used within DropdownMenuRadioGroup",
    );
  }
  const selected = radio.value === value;

  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ checked: selected }}
      onPress={(event) => {
        onPress?.(event);
        radio.setValue(value);
        setOpen(false);
      }}
      className={cn(
        "relative flex-row items-center gap-2 rounded-sm py-1.5 pl-8 pr-2",
        className,
      )}
      {...props}
    >
      <View className="absolute left-2 items-center justify-center">
        {selected && <Icon type="fiber-manual-record" size="xs" />}
      </View>
      {typeof children === "string" ? (
        <Text className="text-sm text-dark dark:text-light">{children}</Text>
      ) : (
        resolveChildren(children)
      )}
    </Pressable>
  );
}

export type DropdownMenuLabelProps = ViewProps & {
  inset?: boolean;
};

export function DropdownMenuLabel({
  className,
  inset,
  children,
  ...props
}: DropdownMenuLabelProps) {
  return (
    <View className={cn("px-2 py-1.5", inset && "pl-8", className)} {...props}>
      {typeof children === "string" ? (
        <Text className="text-sm font-medium text-dark dark:text-light">
          {children}
        </Text>
      ) : (
        resolveChildren(children)
      )}
    </View>
  );
}

export function DropdownMenuSeparator({ className, ...props }: ViewProps) {
  return (
    <View
      className={cn("my-1 h-px bg-gray-300 dark:bg-gray-600", className)}
      {...props}
    />
  );
}

export function DropdownMenuShortcut({
  className,
  children,
  ...props
}: React.ComponentProps<typeof Text>) {
  return (
    <Text
      className={cn("ml-auto text-xs tracking-widest text-gray-400", className)}
      {...props}
    >
      {children}
    </Text>
  );
}

export type DropdownMenuSubProps = {
  children?: React.ReactNode;
};

export function DropdownMenuSub({ children }: DropdownMenuSubProps) {
  const [open, setOpen] = React.useState(false);
  return (
    <SubContext.Provider value={{ open, setOpen }}>
      {children}
    </SubContext.Provider>
  );
}

export function DropdownMenuSubTrigger({
  children,
  className,
  onPress,
  ...props
}: DropdownMenuItemProps) {
  const sub = React.useContext(SubContext);
  return (
    <Pressable
      accessibilityRole="menuitem"
      onPress={(event) => {
        onPress?.(event);
        sub?.setOpen(!sub.open);
      }}
      className={cn("flex-row items-center rounded-sm px-2 py-1.5", className)}
      {...props}
    >
      {typeof children === "string" ? (
        <Text className="text-sm text-dark dark:text-light">{children}</Text>
      ) : (
        resolveChildren(children)
      )}
      <Icon type="chevron-right" size="sm" />
    </Pressable>
  );
}

export function DropdownMenuSubContent({ className, ...props }: ViewProps) {
  const sub = React.useContext(SubContext);
  if (!sub?.open) return null;
  return (
    <View
      className={cn(
        "ml-4 rounded-md border border-gray-300 bg-white p-1 dark:border-gray-600 dark:bg-gray-800",
        className,
      )}
      {...props}
    />
  );
}
