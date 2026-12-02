import * as React from "react";
import { ActivityIndicator, View, ViewProps } from "react-native";

import { cn } from "../utils";

export type SpinnerProps = ViewProps & {
  size?: "small" | "large" | number;
  color?: string;
  className?: string;
};

export function Spinner({
  size = "small",
  color = "#04ad79",
  className,
  ...props
}: SpinnerProps) {
  return (
    <View
      accessibilityRole="progressbar"
      accessibilityLabel="Loading"
      className={cn("items-center justify-center", className)}
      {...props}
    >
      <ActivityIndicator size={size} color={color} />
    </View>
  );
}

export function SpinnerCustom() {
  return (
    <View className="flex-row items-center gap-4">
      <Spinner />
    </View>
  );
}
