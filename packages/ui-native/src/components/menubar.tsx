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

type MenubarContextValue = {
  activeMenu?: string;
  setActiveMenu: (value?: string) => void;
};

const MenubarContext = React.createContext<MenubarContextValue | null>(null);
const MenubarMenuContext = React.createContext<{ value: string } | null>(null);
const RadioContext = React.createContext<{
  value?: string;
  setValue: (value: string) => void;
} | null>(null);

function useMenubar() {
  const context = React.useContext(MenubarContext);
  if (!context)
    throw new Error("Menubar components must be used within Menubar");
  return context;
}

export function Menubar({ className, children, ...props }: ViewProps) {
  const [activeMenu, setActiveMenu] = React.useState<string>();
  return (
    <MenubarContext.Provider value={{ activeMenu, setActiveMenu }}>
      <View
        className={cn(
          "flex-row items-center gap-1 rounded-md border border-gray-300 bg-white p-1 dark:border-gray-600 dark:bg-gray-800",
          className,
        )}
        {...props}
      >
        {children}
      </View>
    </MenubarContext.Provider>
  );
}

export type MenubarMenuProps = {
  value?: string;
  children?: React.ReactNode;
};

export function MenubarMenu({ value, children }: MenubarMenuProps) {
  const id = React.useId();
  return (
    <MenubarMenuContext.Provider value={{ value: value ?? id }}>
      {children}
    </MenubarMenuContext.Provider>
  );
}

export function MenubarGroup(props: ViewProps) {
  return <View {...props} />;
}

export function MenubarPortal({ children }: { children?: React.ReactNode }) {
  return <>{children}</>;
}

export function MenubarRadioGroup({
  value,
  defaultValue,
  onValueChange,
  children,
  ...props
}: ViewProps & {
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
}) {
  const [internal, setInternal] = React.useState(defaultValue);
  const controlled = value !== undefined;
  const current = controlled ? value : internal;
  return (
    <RadioContext.Provider
      value={{
        value: current,
        setValue: (next) => {
          if (!controlled) setInternal(next);
          onValueChange?.(next);
        },
      }}
    >
      <View {...props}>{children}</View>
    </RadioContext.Provider>
  );
}

export type MenubarTriggerProps = React.ComponentProps<typeof Pressable>;

export function MenubarTrigger({
  className,
  children,
  onPress,
  ...props
}: MenubarTriggerProps) {
  const { activeMenu, setActiveMenu } = useMenubar();
  const menu = React.useContext(MenubarMenuContext);
  if (!menu) throw new Error("MenubarTrigger must be used within MenubarMenu");
  const open = activeMenu === menu.value;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ expanded: open }}
      onPress={(event) => {
        onPress?.(event);
        setActiveMenu(open ? undefined : menu.value);
      }}
      className={cn(
        "rounded-sm px-2 py-1",
        open ? "bg-gray-100 dark:bg-gray-700" : "",
        className,
      )}
      {...props}
    >
      {typeof children === "string" ? (
        <Text className="text-sm font-medium text-dark dark:text-light">
          {children}
        </Text>
      ) : (
        resolveChildren(children)
      )}
    </Pressable>
  );
}

export function MenubarContent({
  className,
  children,
  ...props
}: ViewProps & { children?: React.ReactNode }) {
  const { activeMenu, setActiveMenu } = useMenubar();
  const menu = React.useContext(MenubarMenuContext);
  if (!menu) throw new Error("MenubarContent must be used within MenubarMenu");
  const open = activeMenu === menu.value;

  return (
    <Modal
      transparent
      visible={open}
      animationType="fade"
      onRequestClose={() => setActiveMenu(undefined)}
    >
      <View className="flex-1 items-start justify-start bg-black/20 p-4 pt-16">
        <Pressable
          className="absolute inset-0"
          onPress={() => setActiveMenu(undefined)}
        />
        <View
          className={cn(
            "min-w-[12rem] rounded-md border border-gray-300 bg-white p-1 shadow-md dark:border-gray-600 dark:bg-gray-800",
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

export function MenubarItem({
  className,
  children,
  onPress,
  disabled,
  variant = "default",
  ...props
}: React.ComponentProps<typeof Pressable> & {
  variant?: "default" | "destructive";
}) {
  const { setActiveMenu } = useMenubar();
  return (
    <Pressable
      accessibilityRole="menuitem"
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={(event) => {
        onPress?.(event);
        setActiveMenu(undefined);
      }}
      className={cn(
        "flex-row items-center gap-2 rounded-sm px-2 py-1.5",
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

export function MenubarCheckboxItem({
  className,
  children,
  checked = false,
  onCheckedChange,
  ...props
}: React.ComponentProps<typeof Pressable> & {
  checked?: boolean;
  onCheckedChange?: (checked: boolean) => void;
}) {
  return (
    <MenubarItem
      className={cn("pl-8", className)}
      onPress={() => onCheckedChange?.(!checked)}
      {...props}
    >
      <View className="absolute left-2">
        {checked && <Icon type="check" size="sm" />}
      </View>
      {resolveChildren(children)}
    </MenubarItem>
  );
}

export function MenubarRadioItem({
  value,
  className,
  children,
  ...props
}: React.ComponentProps<typeof Pressable> & { value: string }) {
  const radio = React.useContext(RadioContext);
  if (!radio)
    throw new Error("MenubarRadioItem must be used within MenubarRadioGroup");
  const selected = radio.value === value;
  return (
    <MenubarItem
      className={cn("pl-8", className)}
      onPress={() => radio.setValue(value)}
      {...props}
    >
      <View className="absolute left-2">
        {selected && <Icon type="fiber-manual-record" size="xs" />}
      </View>
      {resolveChildren(children)}
    </MenubarItem>
  );
}

export function MenubarLabel({ className, children, ...props }: ViewProps) {
  return (
    <View className={cn("px-2 py-1.5", className)} {...props}>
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

export function MenubarSeparator({ className, ...props }: ViewProps) {
  return (
    <View
      className={cn("my-1 h-px bg-gray-300 dark:bg-gray-600", className)}
      {...props}
    />
  );
}

export function MenubarShortcut({
  className,
  ...props
}: React.ComponentProps<typeof Text>) {
  return (
    <Text
      className={cn("ml-auto text-xs tracking-widest text-gray-400", className)}
      {...props}
    />
  );
}

export function MenubarSub({ children }: { children?: React.ReactNode }) {
  const [open, setOpen] = React.useState(false);
  return (
    <SubContext.Provider value={{ open, setOpen }}>
      {children}
    </SubContext.Provider>
  );
}

const SubContext = React.createContext<{
  open: boolean;
  setOpen: (open: boolean) => void;
} | null>(null);

export function MenubarSubTrigger({
  className,
  children,
  ...props
}: React.ComponentProps<typeof Pressable>) {
  const sub = React.useContext(SubContext);
  return (
    <Pressable
      onPress={() => sub?.setOpen(!sub.open)}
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

export function MenubarSubContent({ className, ...props }: ViewProps) {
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
