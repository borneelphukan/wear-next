"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { Icon } from "@wear-next/ui";
import { useAuth } from "@/lib/auth";
import { AppShell } from "@/components/app-shell";

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { ready, isAuthenticated } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (ready && !isAuthenticated) {
      router.replace("/login");
    }
  }, [ready, isAuthenticated, router]);

  if (!ready || !isAuthenticated) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 text-gray-400">
        <Icon type="progress_activity" className="animate-spin text-3xl" />
        <p className="text-sm">Loading admin panel…</p>
      </div>
    );
  }

  return <AppShell>{children}</AppShell>;
}
