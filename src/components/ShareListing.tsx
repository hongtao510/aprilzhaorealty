"use client";

import { useState } from "react";
import { useLanguage } from "@/components/LocalLink";
import { Share2 } from "lucide-react";

export default function ShareListing({ address }: { address: string }) {
  const { t } = useLanguage();
  const [status, setStatus] = useState("");

  async function share() {
    const url = window.location.href;
    setStatus("");
    try {
      if (navigator.share) {
        await navigator.share({ title: address + " | April Zhao", url });
      } else {
        await navigator.clipboard.writeText(url);
        setStatus(t("Link copied", "链接已复制"));
      }
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") return;
      setStatus(t("Copy the link from your address bar.", "请从地址栏复制链接。"));
    }
  }

  return (
    <div>
      <button type="button" onClick={share} className="flex w-full items-center justify-center gap-3 border border-zinc-300 py-3.5 font-medium hover:border-[#193631]">
        <Share2 size={18} /> {t("Share listing", "分享房源")}
      </button>
      <p role="status" className="text-center text-sm text-neutral-700">{status}</p>
    </div>
  );
}
