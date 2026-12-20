"use client";

import { useState } from "react";
import AlertFilters from "@/components/AlertFilters";
import Link, { useLanguage } from "@/components/LocalLink";
import EmailLinkForm, { actionStyle } from "@/components/EmailLinkForm";
import type { Preferences } from "@/lib/alert-preferences";

interface Props {
  email: string;
  initial: Preferences;
  approved: boolean;
  paused: boolean;
  locale: string;
}

export function NewsletterPreferences({ email, initial, approved, paused, locale }: Props) {
  const { t } = useLanguage();
  const [prefs, setPrefs] = useState(initial);
  const [language, setLanguage] = useState(locale);
  const [subscribed, setSubscribed] = useState(initial.cities.length > 0);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [verify, setVerify] = useState(false);
  const [enabled, setEnabled] = useState(approved);
  const [suspended, setSuspended] = useState(paused);

  async function save(unsubscribe = false) {
    if (unsubscribe && !confirm(t("Stop all listing emails?", "确定退订全部房源邮件？"))) return;
    if (!unsubscribe && !prefs.cities.length) {
      setMessage(t("Choose at least one city.", "请选择至少一个地区。"));
      return;
    }
    if (!unsubscribe && !enabled && !suspended) {
      setVerify(true);
      return;
    }
    setBusy(true);
    setMessage("");
    const next = unsubscribe ? { ...prefs, cities: [] } : prefs;
    try {
      const res = await fetch("/api/portal/newsletter", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...next, locale: language }), signal: AbortSignal.timeout(15000),
      });
      if (!res.ok) throw new Error();
      const data = await res.json();
      if (!Array.isArray(data.cities)) throw new Error();
      setEnabled(data.newsletter_approved);
      setSuspended(data.newsletter_paused);
      setPrefs(next);
      setSubscribed(!unsubscribe);
      setMessage(unsubscribe ? t("Unsubscribed.", "已退订。") : t("Preferences saved.", "偏好已保存。"));
    } catch {
      setMessage(t("Could not save. Please try again.", "保存失败，请重试。"));
    } finally {
      setBusy(false);
    }
  }

  const status = suspended ? t("Paused by April", "管理员已暂停订阅")
    : !subscribed ? t("Not subscribed", "未订阅")
    : enabled ? t("Active", "已开通") : t("Verification needed", "待验证");

  return (
    <main className="mx-auto max-w-2xl space-y-6 px-5 py-7">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-serif text-3xl">{t("My city alerts", "我的城市订阅")}</h1>
        <span className="text-sm font-semibold text-[#745415]">{status}</span>
      </div>
      <p className="break-words text-sm leading-6 text-neutral-600">
        {suspended ? t("Contact April to resume emails.", "如需恢复邮件，请联系 April。")
          : subscribed && enabled ? t(`We'll email ${email} on mornings with new matches.`, `有新房源符合条件时，我们会在早晨发送邮件至 ${email}。`)
          : t("Choose your cities to start receiving new matches.", "选择关注地区，开始接收匹配的新房源。")}
      </p>
      <Link className="text-sm underline" href="/portal/similar">{t("Manage dream home alerts", "管理理想房屋提醒")}</Link>
      {verify ? <EmailLinkForm preferences={prefs} initialEmail={email} onBack={() => setVerify(false)} /> : (
        <fieldset disabled={busy} className="min-w-0 space-y-6">
          <AlertFilters advanced value={prefs} onChange={p => { setPrefs(p); setMessage(""); }} />
          {enabled && <label className="block text-sm font-medium">{t("Email language", "邮件语言")}
            <select value={language} onChange={e => { setLanguage(e.target.value); setMessage(""); }} className="ml-3 border border-neutral-300 p-2">
              <option value="en">English</option><option value="zh">中文</option>
            </select>
          </label>}
          {message && <p role="status" className="text-sm">{message}</p>}
          <button onClick={() => save()} className={actionStyle}>
            {busy ? t("Saving...", "保存中…") : !enabled && !suspended ? t("Verify email to subscribe", "验证邮箱并订阅") : t("Save preferences", "保存偏好")}
          </button>
          <div className="flex flex-wrap justify-between gap-4 text-sm underline">
            <Link href="/portal/listings">{t("View matching homes", "查看匹配房源")}</Link>
            {subscribed && <button onClick={() => save(true)}>{t("Unsubscribe from all", "退订全部")}</button>}
          </div>
        </fieldset>
      )}
    </main>
  );
}
