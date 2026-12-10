"use client";

import { AppShell } from "@/components/layout/AppShell";
import { LoadingState } from "@/components/ui/States";
import { AuthProvider } from "@/contexts/AuthContext";
import { getSession, AuthUser } from "@/services/auth";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";

export default function AuthenticatedLayout({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);
  const router = useRouter();
  const pathname = usePathname();

  // Fetch and cache session once on authenticated layout mount instead of re-fetching on every route click
  useEffect(() => {
    let active = true;
    getSession()
      .then((currentUser) => {
        if (!active) return;
        setUser(currentUser);
      })
      .catch(() => {
        if (active) router.replace("/login");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [router]);

  // Enforce role and onboarding route boundaries cleanly on pathname changes
  useEffect(() => {
    if (!user) return;
    const isAdmin = user.role === "admin";
    const isAdminRoute = pathname === "/admin" || pathname.startsWith("/admin/");

    if (isAdmin && !isAdminRoute) {
      router.replace("/admin");
    } else if (!isAdmin && isAdminRoute) {
      router.replace("/dashboard");
    } else if (!isAdmin && !user.onboardingCompleted) {
      router.replace("/onboarding");
    }
  }, [user, pathname, router]);

  if (loading) return <LoadingState label="Authenticating session..." />;
  if (!user) return null;

  const isAdmin = user.role === "admin";
  const isAdminRoute = pathname === "/admin" || pathname.startsWith("/admin/");

  // Block displaying unauthorized area during redirect transition
  if (isAdmin && !isAdminRoute) {
    return <LoadingState label="Redirecting to Admin Console..." />;
  }
  if (!isAdmin && isAdminRoute) {
    return <LoadingState label="Redirecting to User Workspace..." />;
  }
  if (!isAdmin && !user.onboardingCompleted) {
    return <LoadingState label="Redirecting to Company Onboarding..." />;
  }

  return (
    <AuthProvider user={user}>
      <AppShell user={user}>{children}</AppShell>
    </AuthProvider>
  );
}
