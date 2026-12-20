"use client";

import { useEffect, useState } from "react";
import { MailCheck } from "lucide-react";
import { localPath, translator } from "@/lib/language";
import type { Preferences } from "@/lib/alert-preferences";
import { preferenceSummary } from "./AlertFilters";
import { actionStyle } from "./EmailLinkForm";

type Preview = { email: string; preferences: Preferences | null };

async function request(action: "preview" | "confirm", token: string) {
  return fetch("/api/auth/email-link", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action, token }), signal: AbortSignal.timeout(25000),
  });
}

export default function ConfirmEmailLink({ zh = false }: { zh?: boolean }) {
  const t = translator(zh);
  const [preview, setPreview] = useState<Preview>();
  const [token, setToken] = useState("");
  const [failure, setFailure] = useState<"expired" | "unavailable">();
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const key = location.hash.slice(1);
    let mounted = true;
    async function load() {
      if (!/^[a-f0-9]{64}$/.test(key)) return setFailure("expired");
      try {
        const res = await request("preview", key);
        if (!mounted) return;
        if (!res.ok) return setFailure(res.status === 410 ? "expired" : "unavailable");
        setToken(key);
        setPreview(await res.json());
      } catch {
        if (mounted) setFailure("unavailable");
      }
    }
    void load();
    return () => { mounted = false; };
  }, []);

  async function confirm() {
    setBusy(true);
    try {
      const res = await request("confirm", token);
      if (!res.ok) return setFailure(res.status === 410 ? "expired" : "unavailable");
      const { destination } = await res.json();
      window.location.replace(destination === "/admin" ? destination : localPath(destination, zh));
    } catch {
      setFailure("unavailable");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto w-full max-w-lg space-y-6 px-6 py-16">
      <p className="font-serif text-2xl text-[#805d0d]">April Zhao Realty</p>
      {failure ? <>
        <h1 className="font-serif text-3xl">{failure === "expired"
          ? t("Link expired or already used", "链接已过期或已使用")
          : t("Unable to confirm right now", "暂时无法完成确认")}</h1>
        <a href={localPath("/signup", zh)} className={actionStyle}>{t("Request a new subscription link", "重新申请订阅链接")}</a>
        <a href={localPath("/login", zh)} className="block underline">{t("Request a sign-in link", "重新申请登录链接")}</a>
      </> : !preview ? <p role="status">{t("Checking your link...", "正在检查链接…")}</p> : <>
        <MailCheck size={32} />
        <h1 className="font-serif text-3xl">{preview.preferences ? t("Confirm your alerts", "确认房源订阅") : t("Confirm sign-in", "确认登录")}</h1>
        <p className="break-all">{preview.email}</p>
        {preview.preferences && <>
          <p className="border-y border-neutral-200 py-5">{preferenceSummary(preview.preferences, zh)}</p>
          <p className="text-sm text-neutral-600">{t("Confirming signs you in and replaces any previous alert settings. You can unsubscribe anytime.", "确认后您将登录，原有订阅条件会被替换。您可以随时退订。")}</p>
        </>}
        <button onClick={confirm} disabled={busy} className={actionStyle}>
          {busy ? t("Confirming...", "确认中…") : preview.preferences ? t("Confirm and view homes", "确认并查看房源") : t("Sign in", "登录")}
        </button>
      </>}
    </main>
  );
}
