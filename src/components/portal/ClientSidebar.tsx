"use client";

import { usePathname } from "next/navigation";
import { House, HousePlus, SlidersHorizontal } from "lucide-react";
import Link, { useLanguage } from "@/components/LocalLink";
import { englishPath } from "@/lib/language";

export default function ClientSidebar() {
  const { t } = useLanguage();
  const path = englishPath(usePathname());
  const items = [
    { label: t("My alerts", "我的订阅"), href: "/portal", icon: SlidersHorizontal },
    { label: t("Browse listings", "浏览房源"), href: "/portal/listings", icon: House },
    { label: t("Similar homes", "相似房源"), href: "/portal/similar", icon: HousePlus },
  ];
  return (
    <nav className="flex shrink-0 border-b border-neutral-200 bg-neutral-50 lg:min-h-[calc(100vh-4rem)] lg:w-52 lg:flex-col lg:border-r lg:p-4">
      {items.map(({ label, href, icon: Icon }) => (
        <Link key={href} href={href} aria-current={path === href ? "page" : undefined}
          className={`flex flex-1 flex-col items-center justify-center gap-2 border-b-2 px-1 py-3 text-xs font-medium sm:flex-row sm:px-2 sm:py-4 sm:text-sm lg:flex-none lg:justify-start ${path === href ? "border-[#926b15] bg-white text-[#193631]" : "border-transparent text-neutral-600"}`}>
          <Icon size={16} /> {label}
        </Link>
      ))}
      <Link href="/" className="mt-auto hidden p-3 text-sm underline lg:block">{t("Back to site", "返回首页")}</Link>
    </nav>
  );
}
