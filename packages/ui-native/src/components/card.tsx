import * as React from "react";
import { Text, View, ViewProps } from "react-native";

import { cn } from "../utils";

export type CardProps = ViewProps & { className?: string };

export function Card({ className, ...props }: CardProps) {
  return (
    <View
      className={cn(
        "flex flex-col gap-6 rounded-xl border border-gray-400 bg-white py-6 shadow-sm dark:border-gray-600 dark:bg-gray-800",
        className,
      )}
      {...props}
    />
  );
}

export function CardHeader({ className, ...props }: CardProps) {
  return (
    <View className={cn("flex flex-col gap-1.5 px-6", className)} {...props} />
  );
}

export function CardTitle({
  className,
  children,
  ...props
}: React.ComponentProps<typeof Text>) {
  return (
    <Text
      className={cn(
        "font-semibold leading-none text-dark dark:text-light",
        className,
      )}
      {...props}
    >
      {children}
    </Text>
  );
}

export function CardDescription({
  className,
  children,
  ...props
}: React.ComponentProps<typeof Text>) {
  return (
    <Text
      className={cn("text-sm text-gray-500 dark:text-gray-400", className)}
      {...props}
    >
      {children}
    </Text>
  );
}

export function CardAction({ className, ...props }: CardProps) {
  return <View className={cn("self-end", className)} {...props} />;
}

export function CardContent({ className, ...props }: CardProps) {
  return <View className={cn("px-6", className)} {...props} />;
}

export function CardFooter({ className, ...props }: CardProps) {
  return (
    <View className={cn("flex-row items-center px-6", className)} {...props} />
  );
}
