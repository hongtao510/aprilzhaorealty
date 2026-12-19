"use client";

import { Globe2 } from "lucide-react";
import { Suspense } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { englishPath, isChinese, localPath } from "@/lib/language";

function SwitchLink({ query = "" }: { query?: string }) {
  const path = usePathname();
  const zh = isChinese(path);
  const target = localPath(englishPath(path), !zh);
  const language = zh ? "en" : "zh-Hans";

  return (
    <a
      href={query ? target + "?" + query : target}
      lang={language}
      hrefLang={language}
      className="inline-flex min-h-11 shrink-0 items-center justify-center gap-1.5 text-sm font-medium text-[#193631] hover:underline"
    >
      <Globe2 size={17} aria-hidden="true" />
      {zh ? "English" : "中文"}
    </a>
  );
}

function SwitchWithQuery() {
  return <SwitchLink query={useSearchParams().toString()} />;
}

export default function LanguageSwitch() {
  return (
    <Suspense fallback={<SwitchLink />}>
      <SwitchWithQuery />
    </Suspense>
  );
}
