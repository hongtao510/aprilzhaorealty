"use client";

import { Bookmark, Check, Trash2 } from "lucide-react";
import { useEffect, useEffectEvent, useState } from "react";
import { useLanguage } from "@/components/LocalLink";
import { useAuth } from "@/components/auth/AuthProvider";
import EmailLinkForm from "@/components/EmailLinkForm";
import { homeKey, parseDream, type HomeFacts, type SavedDream } from "@/lib/dream-homes";

type Props = {
  subject?: HomeFacts;
  budget: number | null;
  open: (home: SavedDream) => void;
};
const endpoint = "/api/portal/dreams";

export default function DreamSaves(props: Props) {
  const { user, loading } = useAuth();
  if (!user && loading) return null;
  return <Library key={user?.id ?? "guest"} {...props} email={user?.email} />;
}

function Library({ subject, budget, open, email }: Props & { email?: string }) {
  const { t } = useLanguage();
  const [homes, setHomes] = useState<SavedDream[]>([]);
  const [ready, setReady] = useState(!email);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [deleting, setDeleting] = useState(false);
  const restore = useEffectEvent((rows: SavedDream[]) => {
    const url = new URL(location.href);
    const home = rows.find(h => h.id === url.searchParams.get("saved"));
    if (!home) return;
    url.searchParams.delete("saved");
    window.history.replaceState(window.history.state, "", url);
    open(home);
  });

  useEffect(() => {
    if (!email) return;
    const controller = new AbortController();
    async function load() {
      try {
        const res = await fetch(endpoint, { signal: AbortSignal.any([controller.signal, AbortSignal.timeout(12000)]) });
        if (!res.ok) throw new Error();
        const { homes } = await res.json();
        if (controller.signal.aborted) return;
        setHomes(homes);
        setReady(true);
        restore(homes);
      } catch {
        if (!controller.signal.aborted) setFailed(true);
      }
    }
    void load();
    return () => controller.abort();
  }, [email, attempt]);

  async function remove(home: SavedDream) {
    if (!confirm(t("Delete this saved home and stop its alerts?", "删除此房屋并关闭相关提醒？"))) return;
    setDeleting(true);
    try {
      const res = await fetch(endpoint, {
        method: "DELETE", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: home.id }), signal: AbortSignal.timeout(12000),
      });
      if (!res.ok || res.redirected) throw new Error();
      setHomes(rows => rows.filter(row => row.id !== home.id));
    } catch {
      setFailed(true);
    } finally {
      setDeleting(false);
    }
  }

  if (failed) return <p role="alert" className="py-4 text-sm">
    {t("Saved homes unavailable. ", "无法加载已保存的房屋。")}
    <button className="underline" onClick={() => { setFailed(false); setReady(false); setAttempt(n => n+1); }}>{t("Retry","重试")}</button>
  </p>;
  if (!ready) return <p className="pt-4 text-sm">{t("Loading saved homes…","正在加载已保存的房屋…")}</p>;
  const saved = subject && homes.find(h => homeKey(h.subject) === homeKey(subject));
  return <>
    {subject && <SaveControl key={homeKey(subject) + ":" + saved?.id + ":" + saved?.alerts}
      subject={subject} budget={budget} saved={saved} email={email} disabled={deleting}
      onSave={home => setHomes(rows => [home, ...rows.filter(row => row.id !== home.id)])} />}
    {homes.length > 0 && <details open={!subject} className="mt-5 text-sm">
      <summary className="cursor-pointer font-medium">{t("Saved dream homes", "已保存的理想房屋")} ({homes.length})</summary>
      <ul className="mt-2 divide-y divide-neutral-200">
        {homes.map(home => <li className="flex items-center justify-between gap-3" key={home.id}>
          <button className="min-w-0 flex-1 break-words py-3 text-left hover:underline" onClick={() => open(home)}>
            {home.subject.address}, {home.subject.city}
            <span className="block text-neutral-600">
              {home.budget ? t("Up to $","最高 $") + home.budget.toLocaleString("en-US") : t("No price limit","价格不限")}
              {" · "}{home.alerts ? t("Alerts on","提醒已开") : t("Alerts off","提醒已关")}
            </span>
          </button>
          <button className="p-3 hover:text-red-800" title={t("Delete saved home","删除已保存的房屋")}
            aria-label={t("Delete ","删除 ") + home.subject.address} disabled={deleting} onClick={() => remove(home)}>
            <Trash2 size={17} />
          </button>
        </li>)}
      </ul>
    </details>}
  </>;
}

function SaveControl({ subject, budget, saved, email, disabled, onSave }: Omit<Props, "open" | "subject"> & {
  subject: HomeFacts; saved?: SavedDream; email?: string; disabled: boolean; onSave: (home: SavedDream) => void;
}) {
  const { t } = useLanguage();
  const [alerts, setAlerts] = useState(saved?.alerts ?? false);
  const [register, setRegister] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const dream = { subject, budget, alerts };
  const unchanged = saved && JSON.stringify(parseDream(saved)) === JSON.stringify(parseDream(dream));

  async function save() {
    if (!email) return setRegister(true);
    setBusy(true);
    setError("");
    try {
      const res = await fetch(endpoint, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify(dream), signal: AbortSignal.timeout(12000),
      });
      if (res.status === 409 || res.status === 401) return setRegister(true);
      if (res.status === 403) return setError(t("Alerts unavailable. Contact April or save without alerts.", "提醒不可用。请联系 April 或关闭提醒后保存。"));
      if (!res.ok) throw new Error();
      onSave((await res.json()).home);
    } catch {
      setError(t("Could not save this home. Please retry.", "保存失败，请重试。"));
    } finally {
      setBusy(false);
    }
  }

  return <div className="border-b border-neutral-200 py-4 text-sm">
    <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
      {!register && <button type="button" onClick={save} disabled={unchanged || busy || disabled}
        className="flex min-h-11 items-center gap-2 border border-[#193631] px-4 font-medium text-[#193631] enabled:hover:bg-[#edf5f0]">
        {unchanged ? <Check size={16} /> : <Bookmark size={16} />}
        {busy ? t("Saving…","保存中…") : unchanged ? t("Saved","已保存") : saved ? t("Save changes","保存更改") : t("Save dream home","保存理想房屋")}
      </button>}
      <label className="flex items-center gap-2">
        <input type="checkbox" className="size-4 accent-[#193631]" checked={alerts} disabled={busy || register}
          onChange={e => { setAlerts(e.target.checked); setError(""); }} />
        {t("Email me new close matches", "有相似新房源时邮件通知我")}
      </label>
    </div>
    {error && <p role="alert" className="mt-3 text-red-800">{error}</p>}
    {register && <div className="mt-4 max-w-md">
      <h2 className="mb-4 font-serif text-2xl">{email ? t("Verify your email","验证邮箱") : t("Sign in or register to save","登录或注册后保存")}</h2>
      <EmailLinkForm dream={dream} initialEmail={email} onBack={() => setRegister(false)} />
    </div>}
  </div>;
}
