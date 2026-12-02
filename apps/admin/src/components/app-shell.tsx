"use client";

import { useEffect, useState, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import {
  Button,
  Icon,
  Popup,
  Sidebar,
  type SidebarItem,
} from "@wear-next/ui";
import { useAuth } from "@/lib/auth";

const navItems: SidebarItem[] = [
  { label: "Dashboard", icon: "dashboard", path: "/" },
  { label: "Users", icon: "people", path: "/users" },
  { label: "Wardrobe", icon: "checkroom", path: "/wardrobe" },
  { label: "Events", icon: "calendar_today", path: "/events" },
  { label: "Settings", icon: "settings", path: "/settings" },
];

const COLLAPSE_KEY = "sidebar_collapsed";

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, logout } = useAuth();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [logoutOpen, setLogoutOpen] = useState(false);

  useEffect(() => {
    setCollapsed(localStorage.getItem(COLLAPSE_KEY) === "true");
  }, []);

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  const toggleCollapse = () => {
    setCollapsed((current) => {
      const next = !current;
      localStorage.setItem(COLLAPSE_KEY, String(next));
      return next;
    });
  };

  const activePath = pathname.startsWith("/users")
    ? "/users"
    : pathname.startsWith("/wardrobe")
      ? "/wardrobe"
      : pathname.startsWith("/events")
        ? "/events"
        : pathname.startsWith("/settings")
          ? "/settings"
          : "/";

  const initials = user
    ? `${user.firstName?.[0] ?? ""}${user.lastName?.[0] ?? ""}`.toUpperCase()
    : "A";

  return (
    <div className="min-h-screen bg-[var(--background)]">
      <Sidebar
        items={navItems}
        activePath={activePath}
        isOpen={mobileOpen}
        isCollapsed={collapsed}
        onToggleCollapse={toggleCollapse}
        onNavigate={(path) => router.push(path)}
      />

      {mobileOpen && (
        <button
          type="button"
          aria-label="Close navigation"
          className="fixed inset-0 z-20 bg-black/40 lg:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}

      <div
        className={`min-h-screen transition-[padding] duration-300 ${
          collapsed ? "lg:pl-[60px]" : "lg:pl-[230px]"
        }`}
      >
        <header className="sticky top-0 z-10 flex h-16 items-center justify-between gap-4 border-b border-[var(--border)] bg-[var(--surface)]/95 px-4 backdrop-blur sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              aria-label="Open navigation"
              className="rounded-lg p-2 text-gray-500 hover:bg-gray-100 hover:text-gray-700 lg:hidden dark:hover:bg-gray-800 dark:hover:text-gray-200"
              onClick={() => setMobileOpen(true)}
            >
              <Icon type="menu" />
            </button>
            <div>
              <p className="text-sm font-semibold text-dark dark:text-light">
                WearNext Admin
              </p>
              <p className="text-xs text-gray-500 dark:text-gray-400">
                Platform management
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="hidden text-right sm:block">
              <p className="text-sm font-medium text-dark dark:text-light">
                {user ? `${user.firstName} ${user.lastName}` : "Admin"}
              </p>
              <p className="text-xs text-gray-500 dark:text-gray-400">
                {user?.email ?? ""}
              </p>
            </div>
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-green-100 text-sm font-semibold text-green-800 dark:bg-green-900/50 dark:text-green-200">
              {initials}
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setLogoutOpen(true)}
              icon={{ left: "logout" }}
              label="Logout"
              className="hidden sm:inline-flex"
            />
          </div>
        </header>

        <main className="p-4 sm:p-6 lg:p-8">{children}</main>
      </div>

      <Popup
        isOpen={logoutOpen}
        onClose={() => setLogoutOpen(false)}
        onConfirm={() => {
          setLogoutOpen(false);
          logout();
        }}
        title="Confirm Logout"
        text="Are you sure you want to log out of the admin panel?"
        confirmButtonText="Logout"
        cancelButtonText="Cancel"
        showCancelButton
        variant="error"
      />
    </div>
  );
}
