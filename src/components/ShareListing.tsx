"use client";

import { useState } from "react";
import { Share2 } from "lucide-react";

export default function ShareListing({ address }: { address: string }) {
  const [status, setStatus] = useState("");

  async function share() {
    const url = window.location.href;
    setStatus("");
    try {
      if (navigator.share) {
        await navigator.share({ title: address + " | April Zhao", url });
      } else {
        await navigator.clipboard.writeText(url);
        setStatus("Link copied");
      }
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") return;
      setStatus("Copy the link from your address bar.");
    }
  }

  return (
    <div>
      <button type="button" onClick={share} className="flex w-full items-center justify-center gap-3 border border-zinc-300 py-3.5 font-medium hover:border-[#193631]">
        <Share2 size={18} /> Share listing
      </button>
      <p role="status" className="text-center text-sm text-neutral-700">{status}</p>
    </div>
  );
}
