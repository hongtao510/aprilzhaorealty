"use client";

import { useEffect, useImperativeHandle, useState, type FormEvent, type Ref } from "react";
import { isEmailAddress } from "@/lib/email-address";
import { ArrowRight, MailCheck } from "lucide-react";
import Link, { useLanguage } from "@/components/LocalLink";
import type { DreamInput } from "@/lib/dream-homes";
import type { Preferences } from "@/lib/alert-preferences";

export const actionStyle = "flex min-h-12 w-full items-center justify-center gap-3 bg-[#193631] px-4 py-3 text-sm font-semibold text-white hover:bg-[#285248] disabled:opacity-50";
const field = "mt-2 block w-full border border-neutral-300 bg-white px-3 py-3 text-base font-normal";

export type EmailDraft = { email: string; name: string; consent: boolean; sent: boolean; resendAfter: number };

export default function EmailLinkForm({ dream, preferences, initialEmail = "", onBack, draft, draftRef }: {
  dream?: DreamInput; preferences?: Preferences; initialEmail?: string; onBack?: () => void;
  draft?: EmailDraft; draftRef?: Ref<EmailDraft>;
}) {
  const { zh, t } = useLanguage();
  const [email, setEmail] = useState(draft?.email ?? initialEmail);
  const [name, setName] = useState(draft?.name ?? "");
  const [consent, setConsent] = useState(draft?.consent ?? false);
  const [sent, setSent] = useState(draft?.sent ?? false);
  const [busy, setBusy] = useState(false);
  const [wait, setWait] = useState(() => draft ? Math.max(0, Math.ceil((draft.resendAfter - Date.now()) / 1000)) : 0);
  const [error, setError] = useState("");
  useImperativeHandle(draftRef, () => ({ email, name, consent, sent, resendAfter: Date.now() + wait * 1000 }));

  useEffect(() => {
    if (!wait) return;
    const timer = setTimeout(() => setWait(wait - 1), 1000);
    return () => clearTimeout(timer);
  }, [wait]);

  async function send(e: FormEvent) {
    e.preventDefault();
    if (busy || wait > 0) return;
    const invalidEmail = t("Enter a valid email address, such as you@example.com.", "请输入完整的邮箱地址，例如 you@example.com。");
    if (!isEmailAddress(email.trim())) {
      setError(invalidEmail);
      return;
    }
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/auth/email-link", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ dream, action: dream ? "dream" : preferences ? "subscribe" : "login", email, fullName: name, consent, preferences, locale: zh ? "zh" : "en" }),
        signal: AbortSignal.timeout(20000),
      });
      if (res.status === 400) {
        const data = await res.json().catch(() => null);
        setError(data?.error === "invalid_email" ? invalidEmail : t("Check the details you entered.", "请检查填写的信息。"));
        return;
      }
      if (res.status === 429) {
        setError(t("Too many requests. Please wait before trying again.", "发送次数过多，请稍后再试。"));
        return;
      }
      if (!res.ok) throw new Error();
      setSent(true);
      setWait(60);
    } catch {
      setError(t("Could not send the email. Please try again in a minute.", "邮件未能发出，请稍等一分钟后重试。"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={send} className="space-y-5 text-sm">
      {sent ? (
        <div role="status" className="space-y-4">
          <MailCheck className="text-[#193631]" size={32} />
          <h2 className="font-serif text-3xl">{t("Check your email", "请查收邮件")}</h2>
          <p className="break-words leading-6">{dream ? t(`Open the link sent to ${email} to finish saving this home.`, `请打开已发送至 ${email} 的链接完成保存。`) : preferences
            ? t(`Open the link sent to ${email} and confirm your alerts. You are not subscribed yet.`, `请打开已发送至 ${email} 的链接并确认订阅。确认后订阅才会生效。`)
            : t(`If ${email} has an account, a sign-in link is on its way.`, `如果 ${email} 已注册，您将收到登录链接。`)}</p>
          <p>{t("The link expires in 30 minutes. Check your spam folder too.", "链接 30 分钟内有效。未收到时请检查垃圾邮件。")}</p>
          {!((preferences || dream) && initialEmail) && <button type="button" className="underline" disabled={busy} onClick={() => { setSent(false); setError(""); setWait(0); }}>{t("Change email", "修改邮箱")}</button>}
        </div>
      ) : (
        <>
          <label className="block font-medium">{t("Email", "电子邮箱")}
            <input type="email" autoComplete="email" required maxLength={254} disabled={busy} readOnly={!!initialEmail && !!(preferences || dream)} value={email} onChange={e => { setEmail(e.target.value); setError(""); }} className={field} placeholder="you@example.com" />
          </label>
          {(preferences || dream) && <>
            {preferences && <label className="block font-medium">{t("Name (optional)", "姓名（选填）")}
              <input autoComplete="name" maxLength={100} value={name} onChange={e => setName(e.target.value)} className={field} />
            </label>}
            <label className="flex items-start gap-3 leading-6">
              <input type="checkbox" required checked={consent} onChange={e => setConsent(e.target.checked)} className="mt-1 size-4 shrink-0 accent-[#193631]" />
              <span>{t("I agree to the ", "我同意")}<Link href="/privacy" target="_blank" rel="noopener noreferrer" className="underline">{t("Privacy Policy", "《隐私政策》")}</Link>
                {(preferences || dream?.alerts) && t(" and to receive matching listings by email. I can unsubscribe anytime.", "并愿意接收匹配房源邮件，随时可以退订。")}</span>
            </label>
          </>}
        </>
      )}
      {error && <p role="alert" className="text-red-800">{error}</p>}
      <button type="submit" className={actionStyle} disabled={busy || wait > 0}>
        {busy ? t("Sending...", "发送中…") : sent ? t("Resend link", "重新发送") : dream ? t("Send confirmation link", "发送确认链接") : preferences ? t("Send confirmation link", "发送订阅确认链接") : t("Email me a sign-in link", "发送登录链接")}
        {wait > 0 ? ` (${wait}s)` : <ArrowRight size={17} />}
      </button>
      {onBack && <button type="button" disabled={busy} onClick={() => {
        setSent(false);
        setError("");
        onBack();
      }} className="underline">{t("Edit preferences", "修改条件")}</button>}
    </form>
  );
}
