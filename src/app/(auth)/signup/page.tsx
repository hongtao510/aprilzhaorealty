"use client";

import { useState } from "react";
import { ArrowRight } from "lucide-react";
import LanguageSwitch from "@/components/LanguageSwitch";
import Link, { useLanguage } from "@/components/LocalLink";
import AlertFilters from "@/components/AlertFilters";
import EmailLinkForm, { actionStyle } from "@/components/EmailLinkForm";
import { emptyPreferences } from "@/lib/alert-preferences";

export default function SignupPage() {
  const { t } = useLanguage();
  const [prefs, setPrefs] = useState(emptyPreferences);
  const [second, setSecond] = useState(false);
  const [invalid, setInvalid] = useState(false);

  function changeStep(next: boolean) {
    if (next && !prefs.cities.length) setInvalid(true);
    else setSecond(next);
    window.scrollTo({ top: 0, behavior: "instant" });
  }

  return (
    <>
      <header className="border-b border-neutral-200">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-5">
          <Link href="/" className="font-serif text-2xl"><span className="text-[#916910]">April</span> Zhao</Link>
          <LanguageSwitch />
        </div>
      </header>
      <main className="mx-auto w-full max-w-2xl px-5 py-8 sm:px-8 sm:py-12">
        <div className="mb-5 flex items-center gap-3 text-sm font-medium text-[#765510]">
          <span>{second ? "02" : "01"} / 02</span>
          <span className="h-px w-10 bg-[#b58a35]" />
          {second ? t("Your email", "填写邮箱") : t("Your preferences", "选择条件")}
        </div>
        <h1 className="font-serif text-4xl sm:text-5xl">{t("Free listing alerts", "免费订阅房源")}</h1>
        <p className="mt-4 mb-7 leading-6 text-neutral-600">
          {second ? prefs.cities.join(", ") : t("Get a morning email when new homes match your search. No password required.", "有符合条件的新房源时，您会在早晨收到邮件。无需设置密码。")}
        </p>
        <div hidden={second}>
          {invalid && !prefs.cities.length && <p role="alert" className="mb-4 text-sm text-red-800">{t("Please choose a city.", "请至少选择一个地区。")}</p>}
          <AlertFilters value={prefs} onChange={setPrefs} />
          <button type="button" className={actionStyle + " mt-7"} onClick={() => changeStep(true)}>
            {t("Continue with email", "下一步：填写邮箱")} <ArrowRight size={18} />
          </button>
        </div>
        <div hidden={!second}>
          <EmailLinkForm preferences={prefs} onBack={() => changeStep(false)} />
        </div>
        <p className="mt-6 text-center text-sm">{t("Already registered? ", "已有账户？")}<Link href="/login" className="underline">{t("Sign in", "登录")}</Link></p>
      </main>
    </>
  );
}
