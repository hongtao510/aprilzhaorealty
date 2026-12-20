"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ComponentProps } from "react";
import { isChinese, localPath, translator } from "@/lib/language";

export function useLanguage() {
  const zh = isChinese(usePathname());
  return { zh, t: translator(zh) };
}

// Only the alert dashboard and listing browser have translated portal routes.
export default function LocalLink({ href, ...props }: ComponentProps<typeof Link> & { href: string }) {
  const { zh } = useLanguage();
  const shared = href === "/admin";
  return <Link href={localPath(href, zh && !shared)} {...props} />;
}
