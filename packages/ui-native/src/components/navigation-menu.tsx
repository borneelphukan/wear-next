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

type NavigationContextValue = {
  active?: string;
  setActive: (value?: string) => void;
  viewport: boolean;
};

const NavigationContext = React.createContext<NavigationContextValue | null>(
  null,
);
const ItemContext = React.createContext<{ value: string } | null>(null);

function useNavigationMenu() {
  const context = React.useContext(NavigationContext);
  if (!context) {
    throw new Error(
      "NavigationMenu components must be used within NavigationMenu",
    );
  }
  return context;
}

export function navigationMenuTriggerStyle({
  className,
}: { className?: string } = {}) {
  return cn(
    "h-9 flex-row items-center justify-center rounded-md px-4 py-2",
    className,
  );
}

export type NavigationMenuProps = ViewProps & {
  value?: string;
  defaultValue?: string;
  onValueChange?: (value?: string) => void;
  viewport?: boolean;
};

export function NavigationMenu({
  value,
  defaultValue,
  onValueChange,
  viewport = true,
  className,
  children,
  ...props
}: NavigationMenuProps) {
  const [internal, setInternal] = React.useState(defaultValue);
  const controlled = value !== undefined;
  const active = controlled ? value : internal;

  const setActive = React.useCallback(
    (next?: string) => {
      if (!controlled) setInternal(next);
      onValueChange?.(next);
    },
    [controlled, onValueChange],
  );

  return (
    <NavigationContext.Provider value={{ active, setActive, viewport }}>
      <View className={cn("relative w-full", className)} {...props}>
        {children}
      </View>
    </NavigationContext.Provider>
  );
}

export function NavigationMenuList({
  className,
  children,
  ...props
}: ViewProps) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      className={cn("flex-row", className)}
      {...props}
    >
      {children}
    </ScrollView>
  );
}

export type NavigationMenuItemProps = ViewProps & { value?: string };

export function NavigationMenuItem({
  value: itemValue,
  children,
  ...props
}: NavigationMenuItemProps) {
  const id = React.useId();
  return (
    <ItemContext.Provider value={{ value: itemValue ?? id }}>
      <View className="relative" {...props}>
        {children}
      </View>
    </ItemContext.Provider>
  );
}

export function NavigationMenuTrigger({
  className,
  children,
  onPress,
  ...props
}: React.ComponentProps<typeof Pressable>) {
  const { active, setActive } = useNavigationMenu();
  const item = React.useContext(ItemContext);
  if (!item) {
    throw new Error(
      "NavigationMenuTrigger must be used within NavigationMenuItem",
    );
  }
  const open = active === item.value;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ expanded: open }}
      onPress={(event) => {
        onPress?.(event);
        setActive(open ? undefined : item.value);
      }}
      className={cn(
        navigationMenuTriggerStyle(),
        open && "bg-gray-100 dark:bg-gray-700",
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
      <View style={{ transform: [{ rotate: open ? "180deg" : "0deg" }] }}>
        <Icon type="keyboard-arrow-down" size="sm" />
      </View>
    </Pressable>
  );
}

export function NavigationMenuContent({
  className,
  children,
  ...props
}: ViewProps) {
  const { active, setActive, viewport } = useNavigationMenu();
  const item = React.useContext(ItemContext);
  if (!item) {
    throw new Error(
      "NavigationMenuContent must be used within NavigationMenuItem",
    );
  }
  if (active !== item.value) return null;

  if (!viewport) {
    return (
      <View
        className={cn(
          "mt-1.5 rounded-md border border-gray-300 bg-white p-2 shadow dark:border-gray-600 dark:bg-gray-800",
          className,
        )}
        {...props}
      >
        {children}
      </View>
    );
  }

  return (
    <Modal
      transparent
      visible
      animationType="fade"
      onRequestClose={() => setActive(undefined)}
    >
      <View className="flex-1 items-start justify-start bg-black/20 p-4 pt-16">
        <Pressable
          className="absolute inset-0"
          onPress={() => setActive(undefined)}
        />
        <View
          className={cn(
            "w-full rounded-md border border-gray-300 bg-white p-2 shadow dark:border-gray-600 dark:bg-gray-800",
            className,
          )}
          {...props}
        >
          {children}
        </View>
      </View>
    </Modal>
  );
}

export function NavigationMenuViewport({ className, ...props }: ViewProps) {
  const { active } = useNavigationMenu();
  if (!active) return null;
  return (
    <View
      className={cn(
        "relative mt-1.5 w-full items-center overflow-hidden rounded-md border border-gray-300 bg-white shadow dark:border-gray-600 dark:bg-gray-800",
        className,
      )}
      {...props}
    />
  );
}

export type NavigationMenuLinkProps = React.ComponentProps<typeof Pressable> & {
  active?: boolean;
};

export function NavigationMenuLink({
  className,
  children,
  active = false,
  ...props
}: NavigationMenuLinkProps) {
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityState={{ selected: active }}
      className={cn(
        "rounded-sm p-2",
        active && "bg-gray-100 dark:bg-gray-700",
        className,
      )}
      {...props}
    >
      {typeof children === "string" ? (
        <Text className="text-sm text-dark dark:text-light">{children}</Text>
      ) : (
        resolveChildren(children)
      )}
    </Pressable>
  );
}

export function NavigationMenuIndicator({ className, ...props }: ViewProps) {
  const { active } = useNavigationMenu();
  if (!active) return null;
  return (
    <View
      className={cn(
        "absolute top-full z-10 h-1.5 items-end justify-center overflow-hidden",
        className,
      )}
      {...props}
    >
      <View className="h-2 w-2 rotate-45 rounded-tl-sm bg-gray-400 shadow-md" />
    </View>
  );
}
