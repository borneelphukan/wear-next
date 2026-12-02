import * as React from "react";
import { Pressable, ScrollView, Text, View, ViewProps } from "react-native";

import { cn } from "../utils";
import { Icon, type IconType } from "./icon";

export type TabItem = {
  value: string;
  label: React.ReactNode;
  content: React.ReactNode;
  icon?: IconType;
};

export type TabItemValue<T extends readonly TabItem[]> = T[number]["value"];

export type TabsProps<T extends readonly TabItem[]> = ViewProps & {
  tabs: T;
  defaultTab?: TabItemValue<T>;
  activeTab?: TabItemValue<T>;
  onTabChange?: (tab: TabItemValue<T>) => void;
  className?: string;
};

export function Tabs<T extends readonly TabItem[]>({
  tabs,
  defaultTab,
  activeTab,
  onTabChange,
  className,
  ...props
}: TabsProps<T>) {
  const [internal, setInternal] = React.useState<string>(
    defaultTab ?? tabs[0]?.value ?? "",
  );
  const controlled = activeTab !== undefined;
  const current = controlled ? activeTab : internal;

  const select = (next: string) => {
    if (!controlled) setInternal(next);
    onTabChange?.(next as TabItemValue<T>);
  };

  const active = tabs.find((tab) => tab.value === current) ?? tabs[0];

  return (
    <View className={cn("flex-col gap-2", className)} {...props}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        className="flex-row"
        contentContainerStyle={{ flexGrow: 1 }}
      >
        {tabs.map((tab) => {
          const selected = tab.value === current;
          return (
            <Pressable
              key={`tab-trigger-${tab.value}`}
              accessibilityRole="tab"
              accessibilityState={{ selected }}
              onPress={() => select(tab.value)}
              className={cn(
                "h-10 flex-1 flex-row items-center justify-center gap-2 border-b px-3 pb-4 pt-2",
                selected
                  ? "border-green-200"
                  : "border-gray-400 dark:border-gray-600",
              )}
            >
              {tab.icon && <Icon type={tab.icon} size="sm" />}
              {typeof tab.label === "string" ? (
                <Text
                  className={cn(
                    "text-sm",
                    selected
                      ? "font-medium text-dark dark:text-light"
                      : "text-gray-500 dark:text-gray-400",
                  )}
                >
                  {tab.label}
                </Text>
              ) : (
                tab.label
              )}
            </Pressable>
          );
        })}
      </ScrollView>
      <View>{active?.content}</View>
    </View>
  );
}
