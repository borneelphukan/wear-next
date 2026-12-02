import * as React from "react";
import { Animated, View, ViewProps } from "react-native";

import { cn } from "../utils";

export type SkeletonProps = ViewProps & {
  className?: string;
};

/** Animated shimmer block. */
export function Skeleton({ className, style, ...props }: SkeletonProps) {
  const opacity = React.useRef(new Animated.Value(0.5)).current;

  React.useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, {
          toValue: 1,
          duration: 700,
          useNativeDriver: true,
        }),
        Animated.timing(opacity, {
          toValue: 0.45,
          duration: 700,
          useNativeDriver: true,
        }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [opacity]);

  return (
    <Animated.View
      className={cn("rounded-md bg-gray-300 dark:bg-gray-700", className)}
      style={[{ opacity }, style]}
      {...props}
    />
  );
}

export type TableSkeletonProps = {
  columns: string[];
  rowCount?: number;
  hideChecks?: boolean;
  className?: string;
};

export function TableSkeleton({
  columns,
  rowCount = 10,
  hideChecks = false,
  className,
}: TableSkeletonProps) {
  const visibleColumns = columns.filter((column) => column !== "#");
  return (
    <View className={cn("w-full", className)}>
      <View className="flex-row items-center gap-4 border-b border-gray-300 bg-gray-100 px-4 py-3 dark:border-gray-700 dark:bg-gray-800">
        {!hideChecks && <Skeleton className="h-4 w-4 rounded-sm" />}
        {visibleColumns.map((column, index) => (
          <TextCell key={`${column}-${index}`} className="flex-1">
            <Skeleton className="h-3 w-16" />
          </TextCell>
        ))}
      </View>
      {Array.from({ length: rowCount }).map((_, rowIndex) => (
        <View
          key={`skeleton-row-${rowIndex}`}
          className="flex-row items-center gap-4 border-b border-gray-200 px-4 py-4 dark:border-gray-700"
        >
          {!hideChecks && <Skeleton className="h-4 w-4 rounded-sm" />}
          {visibleColumns.map((column, cellIndex) => (
            <TextCell key={`${column}-${cellIndex}`} className="flex-1">
              <Skeleton className="h-4 w-full max-w-[120px]" />
            </TextCell>
          ))}
        </View>
      ))}
    </View>
  );
}

function TextCell({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return <View className={cn("min-w-[70px]", className)}>{children}</View>;
}

export type ButtonSkeletonProps = SkeletonProps & {
  size?: "sm" | "md" | "lg" | "icon";
  shape?: "default" | "circle";
};

export function ButtonSkeleton({
  className,
  size = "md",
  shape = "default",
  ...props
}: ButtonSkeletonProps) {
  const sizes = {
    sm: "h-8 w-16",
    md: "h-10 w-24",
    lg: "h-12 w-32",
    icon: "h-10 w-10",
  };
  return (
    <Skeleton
      className={cn(
        sizes[size],
        shape === "circle" ? "rounded-full" : "rounded-md",
        className,
      )}
      {...props}
    />
  );
}

export type AvatarSkeletonProps = SkeletonProps & {
  size?: "sm" | "md" | "lg";
};

export function AvatarSkeleton({
  className,
  size = "md",
  ...props
}: AvatarSkeletonProps) {
  const sizes = {
    sm: "h-6 w-6",
    md: "h-8 w-8",
    lg: "h-10 w-10",
  };
  return (
    <Skeleton
      className={cn("shrink-0 rounded-full", sizes[size], className)}
      {...props}
    />
  );
}

export function KanbanCardSkeleton({ className }: { className?: string }) {
  return (
    <View
      className={cn(
        "min-h-[100px] rounded-md bg-white p-3 shadow dark:bg-gray-700",
        className,
      )}
    >
      <Skeleton className="mb-2 h-4 w-3/4" />
      <View className="mt-2 flex-row flex-wrap gap-1">
        <Skeleton className="h-5 w-12 rounded-full" />
        <Skeleton className="h-5 w-16 rounded-full" />
      </View>
      <View className="mt-4 flex-row items-center justify-between">
        <Skeleton className="h-5 w-14 rounded-full" />
        <Skeleton className="h-3 w-16" />
      </View>
    </View>
  );
}

export type ProfileSkeletonProps = {
  showAvatar?: boolean;
  sections?: number;
  className?: string;
  Layout?: React.ComponentType<{ children: React.ReactNode }>;
};

export function ProfileSkeleton({
  showAvatar = true,
  sections = 2,
  className,
  Layout: LayoutComponent,
}: ProfileSkeletonProps) {
  const content = (
    <View className={cn("px-4 py-8", className)}>
      <View className="rounded-lg bg-white p-6 shadow-xl dark:bg-gray-800">
        <View className="mb-8 flex-row items-center">
          {showAvatar && <Skeleton className="mr-4 h-20 w-20 rounded-full" />}
          <View className="flex-1 gap-3">
            <Skeleton className="h-7 w-1/2" />
            <View className="flex-row gap-2">
              <Skeleton className="h-10 w-10 rounded-lg" />
              <Skeleton className="h-10 w-10 rounded-lg" />
              <Skeleton className="h-10 w-10 rounded-lg" />
            </View>
          </View>
        </View>
        {Array.from({ length: sections }).map((_, sectionIndex) => (
          <View key={`section-${sectionIndex}`} className="mb-6 gap-4">
            <Skeleton className="h-5 w-1/4" />
            <View className="flex-row flex-wrap gap-4">
              {Array.from({ length: 6 }).map((_, fieldIndex) => (
                <View key={`field-${fieldIndex}`} className="w-[47%] gap-2">
                  <Skeleton className="h-3 w-1/3" />
                  <Skeleton className="h-9 w-full" />
                </View>
              ))}
            </View>
          </View>
        ))}
      </View>
    </View>
  );

  if (LayoutComponent) return <LayoutComponent>{content}</LayoutComponent>;
  return content;
}
