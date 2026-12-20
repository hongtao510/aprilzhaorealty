"use client";

import { useAuth } from "@/components/auth/AuthProvider";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { useLanguage } from "@/components/LocalLink";
import { localPath } from "@/lib/language";
import PortalHeader from "@/components/portal/PortalHeader";
import ClientSidebar from "@/components/portal/ClientSidebar";

export default function ClientPortalLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { t, zh } = useLanguage();
  const { user, profile, loading } = useAuth();
  const router = useRouter();
  const hasPortalAccess =
    !!user && (profile?.role === "client" || profile?.role === "admin");

  // Middleware already verified auth — this is a fallback safety check
  useEffect(() => {
    if (!loading && !hasPortalAccess) {
      router.push(localPath("/login", zh));
    }
  }, [hasPortalAccess, loading, router, zh]);

  if (loading || !hasPortalAccess) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center px-6">
        <p className="text-sm text-neutral-500">{t("Checking access...", "正在登录…")}</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-white">
      <PortalHeader />
      <div className="flex flex-col lg:flex-row">
        <ClientSidebar />
        <div className="min-w-0 flex-1 lg:p-4">{children}</div>
      </div>
    </div>
  );
}
