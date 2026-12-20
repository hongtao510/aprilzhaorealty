"use client";

import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { useAuth } from "./auth/AuthProvider";
import { activeDelta, optOutKey, sourceName, trackable, visitKey, visitTimeout } from "@/lib/visits";
import { translator } from "@/lib/language";

function privacySignal() {
  return navigator.doNotTrack === "1" || (navigator as Navigator & { globalPrivacyControl?: boolean }).globalPrivacyControl;
}

export function VisitPreference({ zh }: { zh: boolean }) {
  const [enabled, setEnabled] = useState<boolean>();
  const t = translator(zh);
  useEffect(() => {
    const update = () => {
      try { setEnabled(privacySignal() ? undefined : !localStorage.getItem(optOutKey)); }
      catch { setEnabled(undefined); }
    };
    update();
    window.addEventListener("storage", update);
    return () => window.removeEventListener("storage", update);
  }, []);
  return enabled === undefined ? null : <label className="flex items-center gap-3 text-sm">
    <input type="checkbox" className="size-4 accent-[#193631]" checked={enabled} onChange={() => {
      if (enabled) {
        localStorage.setItem(optOutKey, "1");
        sessionStorage.removeItem(visitKey);
      } else localStorage.removeItem(optOutKey);
      setEnabled(!enabled);
    }} />
    {t("Allow April’s visitor log on this browser", "允许本浏览器参与 April 的站内访问统计")}
  </label>;
}

type Visit = { id: string; number: number; last: number; source: string; member: boolean };

function begin(member: boolean): Visit {
  const now = Date.now();
  const previous: Visit | null = JSON.parse(sessionStorage.getItem(visitKey) ?? "null");
  if (previous && previous.member === member && previous.number < 10000 && now - previous.last < visitTimeout)
    return { ...previous, number: previous.number + 1, last: now };

  const referrer = document.referrer ? new URL(document.referrer).hostname : "";
  const source = sourceName(referrer, new URLSearchParams(location.search).get("utm_source"), location.hostname);
  return { id: crypto.randomUUID(), source, member, number: 1, last: now };
}

export default function VisitTracker() {
  const path = usePathname();
  const { user, profile, loading } = useAuth();
  const member = !!user;
  const skip = profile?.role === "admin" || (loading && !member);

  useEffect(() => {
    if (!trackable(path) || skip || privacySignal()) return;
    let visit: Visit;
    try {
      if (localStorage.getItem(optOutKey)) return;
      visit = begin(member);
    } catch { return; } // Storage disabled: skip analytics without affecting navigation.

    let view = crypto.randomUUID();
    let last = performance.now();
    let input = last;
    let visible = !document.hidden;
    let elapsed = 0;
    let sent = -1;
    let stopped = false;

    function send() {
      const ms = Math.floor(elapsed);
      if (stopped || ms <= sent) return;
      try {
        if (localStorage.getItem(optOutKey)) return;
        visit.last = Date.now();
        sessionStorage.setItem(visitKey, JSON.stringify(visit));
      } catch { return; }
      sent = ms;
      void fetch("/api/visits", {
        method: "POST", keepalive: true, referrerPolicy: "no-referrer",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ visit: visit.id, view, number: visit.number, path, ms, host: visit.source, campaign: visit.source }),
      }).catch(() => {});
    }

    function sample() {
      const now = performance.now();
      if (visible) elapsed += activeDelta(last, now, input);
      last = now;
    }
    function activity() {
      sample();
      if (Date.now() - visit.last >= visitTimeout) {
        visit = { ...visit, id: crypto.randomUUID(), last: Date.now(), number: 1, source: "Direct / unknown" };
        view = crypto.randomUUID();
        elapsed = 0;
        sent = -1;
        send();
      }
      input = last;
    }
    function visibility() {
      sample();
      visible = !document.hidden;
      if (visible) activity();
      send();
    }
    function flush() {
      sample();
      send();
    }
    function optOut(e: StorageEvent) {
      if (e.key === optOutKey && e.newValue) {
        stopped = true;
        sessionStorage.removeItem(visitKey);
      }
    }

    const start = setTimeout(() => { if (visible) send(); }, 0);
    const timer = setInterval(() => { if (visible) flush(); }, 20000);
    const events = ["pointerdown", "pointermove", "scroll", "keydown", "touchstart"];
    for (const event of events) window.addEventListener(event, activity, { passive: true });
    document.addEventListener("visibilitychange", visibility);
    window.addEventListener("pagehide", flush);
    window.addEventListener("storage", optOut);
    return () => {
      clearTimeout(start);
      clearInterval(timer);
      for (const event of events) window.removeEventListener(event, activity);
      document.removeEventListener("visibilitychange", visibility);
      window.removeEventListener("pagehide", flush);
      window.removeEventListener("storage", optOut);
      if (visible && sent >= 0) flush();
    };
  }, [path, skip, member]);
  return null;
}
