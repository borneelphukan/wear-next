import * as React from "react";
import {
  Image,
  ImageSourcePropType,
  Text,
  View,
  ViewProps,
} from "react-native";

import { cn } from "../utils";

export type AvatarProps = ViewProps & {
  size?: number;
  className?: string;
};

export function Avatar({ size = 32, className, style, ...props }: AvatarProps) {
  return (
    <View
      className={cn(
        "relative shrink-0 overflow-hidden rounded-full bg-gray-200 dark:bg-gray-700",
        className,
      )}
      style={[{ width: size, height: size }, style]}
      {...props}
    />
  );
}

export type AvatarImageProps = {
  source?: ImageSourcePropType;
  uri?: string;
  className?: string;
};

export function AvatarImage({ source, uri, className }: AvatarImageProps) {
  const resolved = source ?? (uri ? { uri } : undefined);
  if (!resolved) return null;
  return (
    <Image
      source={resolved}
      className={cn("h-full w-full", className)}
      resizeMode="cover"
    />
  );
}

export type AvatarFallbackProps = ViewProps & {
  className?: string;
  textClassName?: string;
};

export function AvatarFallback({
  className,
  textClassName,
  children,
  ...props
}: AvatarFallbackProps) {
  return (
    <View
      className={cn(
        "h-full w-full items-center justify-center rounded-full bg-gray-200 dark:bg-gray-700",
        className,
      )}
      {...props}
    >
      {typeof children === "string" ? (
        <Text
          className={cn(
            "text-xs font-medium uppercase text-gray-700 dark:text-gray-200",
            textClassName,
          )}
        >
          {children}
        </Text>
      ) : (
        children
      )}
    </View>
  );
}

export type AvatarGroupProps = ViewProps & {
  limit?: number;
  className?: string;
};

export function AvatarGroup({
  children,
  limit,
  className,
  ...props
}: AvatarGroupProps) {
  const items = React.Children.toArray(children);
  const visible = limit ? items.slice(0, limit) : items;
  const excess = limit && items.length > limit ? items.length - limit : 0;

  return (
    <View className={cn("flex-row items-center", className)} {...props}>
      {visible.map((child, index) => (
        <View
          key={index}
          className="rounded-full border-2 border-white dark:border-gray-900"
          style={{ marginLeft: index === 0 ? 0 : -10 }}
        >
          {child}
        </View>
      ))}
      {excess > 0 && (
        <View
          className="h-8 w-8 items-center justify-center rounded-full border-2 border-white bg-gray-300 dark:border-gray-900 dark:bg-gray-600"
          style={{ marginLeft: -10 }}
        >
          <Text className="text-xs font-medium text-dark dark:text-light">
            +{excess}
          </Text>
        </View>
      )}
    </View>
  );
}
