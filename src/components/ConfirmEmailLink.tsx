"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { MailCheck } from "lucide-react";
import { localPath, translator } from "@/lib/language";
import type { DreamInput } from "@/lib/dream-homes";
import type { Preferences } from "@/lib/alert-preferences";
import { preferenceSummary } from "./AlertFilters";
import { actionStyle } from "./EmailLinkForm";

type Preview = { dream?: DreamInput; email: string; preferences: Preferences | null };

async function request(action: "preview" | "confirm", token: string, signal?: AbortSignal) {
  return fetch("/api/auth/email-link", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action, token }),
    signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(25000)]) : AbortSignal.timeout(25000),
  });
}

function subscribeToHash(changed: () => void) {
  window.addEventListener("hashchange", changed);
  return () => window.removeEventListener("hashchange", changed);
}

const currentToken = () => location.hash.slice(1);

export default function ConfirmEmailLink({ zh = false }: { zh?: boolean }) {
  const token = useSyncExternalStore(subscribeToHash, currentToken, () => null);
  const [attempt, setAttempt] = useState(0);
  return <LinkReview key={token + ":" + attempt} token={token} zh={zh} retry={() => setAttempt(n => n + 1)} />;
}

function LinkReview({ token, zh, retry }: { token: string | null; zh: boolean; retry: () => void }) {
  const t = translator(zh);
  const [preview, setPreview] = useState<Preview>();
  const [failure, setFailure] = useState<"expired" | "unavailable">();
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      if (token === null) return;
      if (!/^[a-f0-9]{64}$/.test(token)) return setFailure("expired");
      try {
        const res = await request("preview", token, controller.signal);
        if (controller.signal.aborted) return;
        if (!res.ok) return setFailure(res.status === 410 ? "expired" : "unavailable");
        setPreview(await res.json());
      } catch {
        if (!controller.signal.aborted) setFailure("unavailable");
      }
    }
    void load();
    return () => controller.abort();
  }, [token]);

  async function confirm() {
    if (!token || token !== currentToken() || busy) return;
    setBusy(true);
    try {
      const res = await request("confirm", token);
      if (!res.ok) return setFailure(res.status === 410 ? "expired" : "unavailable");
      const { destination } = await res.json();
      if (currentToken() !== token) return;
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
        {failure === "unavailable" && <button className={actionStyle} onClick={retry}>{t("Try this link again", "重试当前链接")}</button>}
        <a href={localPath("/dream-home", zh)} className="block underline">{t("Return to Dream Home", "返回理想房屋")}</a>
        <a href={localPath("/signup", zh)} className={failure === "expired" ? actionStyle : "block underline"}>{t("Request a new subscription link", "重新申请订阅链接")}</a>
        <a href={localPath("/login", zh)} className="block underline">{t("Request a sign-in link", "重新申请登录链接")}</a>
      </> : !preview ? <p role="status">{t("Checking your link...", "正在检查链接…")}</p> : <>
        <MailCheck size={32} />
        <h1 className="font-serif text-3xl">{preview.dream ? t("Save your dream home", "保存理想房屋") : preview.preferences ? t("Confirm your alerts", "确认房源订阅") : t("Confirm sign-in", "确认登录")}</h1>
        <p className="break-all">{preview.email}</p>
        {preview.dream && <div className="space-y-2 border-y border-neutral-200 py-5 break-words">
          <p>{preview.dream.subject.address}, {preview.dream.subject.city}</p>
          <p>{preview.dream.budget ? t("Max price: $", "最高价格：$") + preview.dream.budget.toLocaleString("en-US") : t("No price limit", "价格不限")}</p>
          <p>{preview.dream.alerts ? t("Email me new close matches. I can unsubscribe anytime.", "接收相似新房源邮件，随时可以退订。")
            : t("Save only. No new alerts.", "仅保存，不开启新提醒。")}</p>
        </div>}
        {preview.preferences && <>
          <p className="border-y border-neutral-200 py-5">{preferenceSummary(preview.preferences, zh)}</p>
          <p className="text-sm text-neutral-600">{t("Confirming signs you in and replaces previous city alert settings. You can unsubscribe anytime.", "确认后您将登录，原有订阅条件会被替换。您可以随时退订。")}</p>
        </>}
        <button onClick={confirm} disabled={busy} className={actionStyle}>
          {busy ? t("Confirming...", "确认中…") : preview.dream ? t("Sign in and save", "登录并保存") : preview.preferences ? t("Confirm and view homes", "确认并查看房源") : t("Sign in", "登录")}
        </button>
      </>}
    </main>
  );
}
