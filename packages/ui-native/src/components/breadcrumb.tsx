import * as React from "react";
import { Pressable, Text, View, ViewProps } from "react-native";

import { cn } from "../utils";
import { Icon } from "./icon";

export type BreadcrumbProps = ViewProps & { className?: string };

export function Breadcrumb({ className, ...props }: BreadcrumbProps) {
  return (
    <View
      accessibilityLabel="breadcrumb"
      className={cn("w-full", className)}
      {...props}
    />
  );
}

export function BreadcrumbList({ className, ...props }: BreadcrumbProps) {
  return (
    <View
      className={cn(
        "flex-row flex-wrap items-center gap-1.5 sm:gap-2.5",
        className,
      )}
      {...props}
    />
  );
}

export function BreadcrumbItem({ className, ...props }: BreadcrumbProps) {
  return (
    <View
      className={cn("flex-row items-center gap-1.5", className)}
      {...props}
    />
  );
}

export type BreadcrumbLinkProps = BreadcrumbProps & {
  onPress?: () => void;
  children?: React.ReactNode;
};

export function BreadcrumbLink({
  className,
  onPress,
  children,
  ...props
}: BreadcrumbLinkProps) {
  return (
    <Pressable
      accessibilityRole="link"
      onPress={onPress}
      className={cn("active:opacity-70", className)}
      {...props}
    >
      {typeof children === "string" ? (
        <Text className="text-sm text-gray-500 dark:text-gray-400">
          {children}
        </Text>
      ) : (
        children
      )}
    </Pressable>
  );
}

export function BreadcrumbPage({
  className,
  children,
  ...props
}: BreadcrumbProps) {
  return (
    <View className={cn("flex-row items-center", className)} {...props}>
      {typeof children === "string" ? (
        <Text className="text-sm font-normal text-dark dark:text-light">
          {children}
        </Text>
      ) : (
        children
      )}
    </View>
  );
}

export function BreadcrumbSeparator({
  className,
  children,
  ...props
}: BreadcrumbProps) {
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      className={cn("items-center justify-center", className)}
      {...props}
    >
      {children ?? <Icon type="chevron-right" size="xs" />}
    </View>
  );
}

export function BreadcrumbEllipsis({ className, ...props }: BreadcrumbProps) {
  return (
    <View
      className={cn("h-9 w-9 items-center justify-center", className)}
      {...props}
    >
      <Icon type="more-horiz" size="sm" />
    </View>
  );
}
