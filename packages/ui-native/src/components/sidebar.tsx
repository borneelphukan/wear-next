import * as React from "react";
import { Modal, Pressable, ScrollView, Text, View } from "react-native";

import { cn, toNativeIconName } from "../utils";
import { Icon, type IconType } from "./icon";

export type SidebarItem = {
  label: string;
  icon: string | React.ComponentType<any>;
  path?: string;
  section?: string;
  basePath?: string;
  subItems?: { label: string; path: string }[];
};

export type SidebarProps = {
  items: SidebarItem[];
  activePath: string;
  isOpen: boolean;
  isCollapsed: boolean;
  onToggleCollapse: () => void;
  onNavigate: (path: string) => void;
  onSectionToggle?: (section: string) => void;
  expandedSection?: string | null;
  className?: string;
  collapseTitle?: string;
  expandTitle?: string;
};

export function Sidebar({
  items,
  activePath,
  isOpen,
  isCollapsed,
  onToggleCollapse,
  onNavigate,
  onSectionToggle,
  expandedSection,
  className,
  collapseTitle = "Collapse Sidebar",
  expandTitle = "Expand Sidebar",
}: SidebarProps) {
  const [internalSection, setInternalSection] = React.useState<string | null>(
    null,
  );
  const controlledSection = expandedSection !== undefined;
  const section = controlledSection ? expandedSection : internalSection;

  const toggleSection = (value: string) => {
    const next = section === value ? null : value;
    if (!controlledSection) setInternalSection(next);
    if (next) onSectionToggle?.(next);
  };

  if (!isOpen) return null;

  return (
    <Modal
      transparent
      visible
      animationType="slide"
      onRequestClose={() => undefined}
    >
      <View className="flex-1 flex-row bg-black/40">
        <Pressable
          className="absolute inset-0"
          accessibilityLabel="Close sidebar"
        />
        <View
          className={cn(
            "absolute bottom-0 left-0 top-0 bg-gray-800 shadow-xl",
            className,
          )}
          style={{ width: isCollapsed ? 60 : 230 }}
        >
          <ScrollView
            className="flex-1 py-4"
            showsVerticalScrollIndicator={false}
          >
            {items.map((item) => {
              const hasSubItems = !!item.subItems?.length;
              const isSectionOpen = !!item.section && section === item.section;
              const isActive =
                (!hasSubItems && activePath === item.path) ||
                (hasSubItems &&
                  !!item.basePath &&
                  activePath.startsWith(item.basePath)) ||
                isSectionOpen;

              return (
                <View
                  key={item.label}
                  className={isCollapsed ? "px-1" : "px-3"}
                >
                  <Pressable
                    accessibilityRole="button"
                    accessibilityState={{ selected: isActive }}
                    accessibilityLabel={item.label}
                    onPress={() => {
                      if (item.path) onNavigate(item.path);
                      if (hasSubItems && item.section)
                        toggleSection(item.section);
                    }}
                    className={cn(
                      "flex-row items-center rounded-lg",
                      isCollapsed ? "justify-center p-2" : "p-3",
                      isActive ? "bg-gray-700 shadow-md" : "active:bg-gray-700",
                    )}
                  >
                    <View className={isCollapsed ? "" : "mr-3"}>
                      <SidebarIcon icon={item.icon} active={isActive} />
                    </View>
                    {!isCollapsed && (
                      <>
                        <Text
                          numberOfLines={1}
                          className={cn(
                            "flex-1 text-sm font-medium",
                            isActive ? "text-white" : "text-gray-400",
                          )}
                        >
                          {item.label}
                        </Text>
                        {hasSubItems && (
                          <View
                            style={{
                              transform: [
                                { rotate: isSectionOpen ? "90deg" : "0deg" },
                              ],
                            }}
                          >
                            <Icon type="chevron-right" size="sm" />
                          </View>
                        )}
                      </>
                    )}
                  </Pressable>

                  {!isCollapsed && isSectionOpen && hasSubItems && (
                    <View className="mb-1 ml-5 border-l border-gray-600 pl-3">
                      {item.subItems?.map((sub) => {
                        const isSubActive = activePath === sub.path;
                        return (
                          <Pressable
                            key={sub.label}
                            accessibilityRole="button"
                            accessibilityState={{ selected: isSubActive }}
                            onPress={() => onNavigate(sub.path)}
                            className={cn(
                              "rounded-md px-4 py-2",
                              isSubActive
                                ? "bg-gray-700 font-semibold text-indigo-300"
                                : "active:bg-gray-700",
                            )}
                          >
                            <Text
                              className={cn(
                                "text-sm",
                                isSubActive
                                  ? "font-semibold text-indigo-300"
                                  : "text-gray-400",
                              )}
                            >
                              {sub.label}
                            </Text>
                          </Pressable>
                        );
                      })}
                    </View>
                  )}
                </View>
              );
            })}
          </ScrollView>

          <View className="mt-auto border-t border-gray-700 p-3">
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={isCollapsed ? expandTitle : collapseTitle}
              onPress={onToggleCollapse}
              className={cn(
                "flex-row items-center rounded-lg p-3",
                isCollapsed ? "justify-center" : "justify-end",
              )}
            >
              <Icon
                type={isCollapsed ? "chevron-right" : "chevron-left"}
                size="md"
              />
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

function SidebarIcon({
  icon,
  active,
}: {
  icon: string | React.ComponentType<any>;
  active: boolean;
}) {
  if (typeof icon !== "string") {
    const Component = icon;
    return <Component />;
  }
  return (
    <Icon
      type={toNativeIconName(icon) as IconType}
      size="md"
      className={active ? "text-white" : "text-gray-400"}
    />
  );
}
