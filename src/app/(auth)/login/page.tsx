"use client";

import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import EmailLinkForm from "@/components/EmailLinkForm";
import LanguageSwitch from "@/components/LanguageSwitch";
import Link, { useLanguage } from "@/components/LocalLink";
import { createClient } from "@/lib/supabase/client";
import { safeRedirectPath } from "@/lib/safe-redirect";

function LoginForm() {
  const { zh, t } = useLanguage();
  const searchParams = useSearchParams();
  const redirect = searchParams.get("redirect");
  // Pre-fill from ?email= if signup routed us here (e.g., "email already registered")
  const [email, setEmail] = useState(searchParams.get("email") ?? "");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [resetSent, setResetSent] = useState(false);
  const [byEmail, setByEmail] = useState(true);
  const [showReset, setShowReset] = useState(false);
  const router = useRouter();

  const supabase = createClient();

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);

    const { data, error: authError } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (authError) {
      setError(t("Invalid email or password.", "邮箱或密码不正确。"));
      setLoading(false);
      return;
    }

    // Look up role via the Supabase REST API directly — bypasses the JS
    // SDK's navigator.locks so the redirect can't hang post-login.
    // Races against a 2s timeout; falls back to /portal (middleware will
    // bounce admins to /admin) if the profile fetch is slow or fails.
    let role: string | null = null;
    try {
      const controller = new AbortController();
      const t = setTimeout(() => controller.abort(), 2000);
      const res = await fetch(
        `${process.env.NEXT_PUBLIC_SUPABASE_URL}/rest/v1/profiles?id=eq.${data.user.id}&select=role`,
        {
          headers: {
            apikey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
            Authorization: `Bearer ${data.session?.access_token ?? ""}`,
          },
          signal: controller.signal,
        }
      );
      clearTimeout(t);
      if (res.ok) {
        const rows = (await res.json()) as { role?: string }[];
        role = rows[0]?.role ?? null;
      }
    } catch {
      // Timeout or network error — fall through to default destination
    }

    const destination = safeRedirectPath(
      redirect,
      role === "admin" ? "/admin" : zh ? "/zh/portal" : "/portal"
    );
    router.push(destination);
    router.refresh();
  }

  async function handleResetPassword(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);

    const { error: resetError } = await supabase.auth.resetPasswordForEmail(
      email,
      { redirectTo: `${window.location.origin}/reset-password` }
    );

    if (resetError) {
      console.error("[login] resetPasswordForEmail error:", resetError);
      setError(zh ? "重置邮件发送失败，请稍后重试。" : `Failed to send reset email: ${resetError.message}`);
    } else {
      setResetSent(true);
    }
    setLoading(false);
  }

  return (
    <div className="min-h-screen bg-white flex flex-col">
      {/* Header bar */}
      <div className="border-b border-neutral-100 bg-white/98 backdrop-blur-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-20 flex items-center justify-between">
          <Link href="/" className="flex flex-col group">
            <div className="font-serif text-2xl font-normal text-neutral-900">
              <span className="text-[#d4a012]">April</span> Zhao
            </div>
            <span className="text-[10px] text-[#805d0d] uppercase">
              {t("Expertise. Ethics. Excellence.", "专业 · 诚信 · 卓越")}
            </span>
          </Link>
          <LanguageSwitch />
        </div>
      </div>

      {/* Login form */}
      <div className="flex-1 flex items-center justify-center px-6 py-20">
        <div className="w-full max-w-md">
          <div className="text-center mb-12">
            <p className="text-[#d4a012] text-xs uppercase mb-4">
              {t("Client Portal", "客户中心")}
            </p>
            <h1 className="font-serif text-4xl text-neutral-900 mb-4">
              {showReset ? t("Reset Password", "重置密码") : t("Welcome Back", "欢迎回来")}
            </h1>
            <div className="w-16 h-0.5 bg-[#d4a012] mx-auto mb-6" />
            <p className="text-neutral-500 text-sm">
              {showReset
                ? t("Enter your email to receive a password reset link.", "请输入邮箱以接收密码重置链接。")
                : t("Sign in to manage your listing alerts and view matching homes.", "登录后管理房源订阅，查看符合条件的房源。")}
            </p>
          </div>

          <div className="bg-neutral-50 p-5 sm:p-8">
            {searchParams.get("error") === "auth" && <p role="alert" className="mb-4 text-red-800">{t("The link is invalid or expired. Request a new one.", "链接无效或已过期，请重新申请。")}</p>}
            {!showReset && !resetSent && (
              <div className="mb-6 flex border-b border-neutral-300 text-sm">
                {[true, false].map(mode => (
                  <button key={String(mode)} type="button" aria-pressed={byEmail === mode}
                    onClick={() => { setByEmail(mode); setError(null); }}
                    className={`flex-1 border-b-2 py-3 ${mode === byEmail ? "border-[#193631] font-semibold" : "border-transparent text-neutral-600"}`}>
                    {mode ? t("Email link", "邮箱链接") : t("Password", "密码登录")}
                  </button>
                ))}
              </div>
            )}
            {error && (
              <div className="mb-6 p-4 bg-red-50 border border-red-100 text-red-700">
                <p className="text-sm">{error}</p>
              </div>
            )}

            {byEmail ? <EmailLinkForm initialEmail={email} /> : resetSent ? (
              <div className="text-center py-8">
                <div className="w-16 h-16 border-2 border-[#d4a012] flex items-center justify-center mx-auto mb-6">
                  <svg
                    className="w-8 h-8 text-[#d4a012]"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={1.5}
                      d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"
                    />
                  </svg>
                </div>
                <h2 className="font-serif text-2xl text-neutral-900 mb-3">
                  {t("Check Your Email", "请查收邮件")}
                </h2>
                <p className="text-neutral-500 text-sm mb-6">
                  {zh ? `如果 ${email} 已注册，您将很快收到密码重置链接。` : `If an account exists for ${email}, you'll receive a password reset link shortly.`}
                </p>
                <button
                  onClick={() => {
                    setShowReset(false);
                    setResetSent(false);
                  }}
                  className="text-[#d4a012] text-sm uppercase hover:text-[#b8890f] transition-colors"
                >
                  {t("Back to Sign In", "返回登录")}
                </button>
              </div>
            ) : showReset ? (
              <form onSubmit={handleResetPassword} className="space-y-6">
                <div>
                  <label
                    htmlFor="reset-email"
                    className="block text-xs uppercase text-neutral-500 mb-3"
                  >
                    {t("Email", "电子邮箱")} <span className="text-[#d4a012]">*</span>
                  </label>
                  <input
                    type="email"
                    id="reset-email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full px-0 py-3 bg-transparent border-0 border-b-2 border-neutral-200 text-neutral-900 placeholder-neutral-400 focus:outline-none focus:border-[#d4a012] transition-colors"
                    placeholder="you@example.com"
                    required
                  />
                </div>

                <div className="pt-4">
                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full px-12 py-4 bg-[#d4a012] text-white text-xs font-medium uppercase hover:bg-[#b8890f] transition-all duration-300 disabled:opacity-50"
                  >
                    {loading ? t("Sending...", "发送中…") : t("Send Reset Link", "发送重置链接")}
                  </button>
                </div>

                <div className="text-center">
                  <button
                    type="button"
                    onClick={() => setShowReset(false)}
                    className="text-neutral-500 text-sm hover:text-neutral-900 transition-colors"
                  >
                    {t("Back to Sign In", "返回登录")}
                  </button>
                </div>
              </form>
            ) : (
              <form onSubmit={handleLogin} className="space-y-6">
                <div>
                  <label
                    htmlFor="email"
                    className="block text-xs uppercase text-neutral-500 mb-3"
                  >
                    {t("Email", "电子邮箱")} <span className="text-[#d4a012]">*</span>
                  </label>
                  <input
                    type="email"
                    id="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full px-0 py-3 bg-transparent border-0 border-b-2 border-neutral-200 text-neutral-900 placeholder-neutral-400 focus:outline-none focus:border-[#d4a012] transition-colors"
                    placeholder="you@example.com"
                    required
                  />
                </div>

                <div>
                  <label
                    htmlFor="password"
                    className="block text-xs uppercase text-neutral-500 mb-3"
                  >
                    {t("Password", "密码")} <span className="text-[#d4a012]">*</span>
                  </label>
                  <input
                    type="password"
                    id="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full px-0 py-3 bg-transparent border-0 border-b-2 border-neutral-200 text-neutral-900 placeholder-neutral-400 focus:outline-none focus:border-[#d4a012] transition-colors"
                    placeholder={t("Enter your password", "请输入密码")}
                    required
                  />
                </div>

                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => setShowReset(true)}
                    className="text-neutral-500 text-sm hover:text-[#d4a012] transition-colors"
                  >
                    {t("Forgot Password?", "忘记密码？")}
                  </button>
                </div>

                <div className="pt-2">
                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full px-12 py-4 bg-[#d4a012] text-white text-xs font-medium uppercase hover:bg-[#b8890f] transition-all duration-300 disabled:opacity-50"
                  >
                    {loading ? t("Signing In...", "登录中…") : t("Sign In", "登录")}
                  </button>
                </div>
              </form>
            )}

            {!showReset && !resetSent && (
              <p className="text-sm text-neutral-500 text-center mt-8">
                {t("New here? ", "还没有账户？")}
                <Link href="/signup" className="text-[#d4a012] hover:text-[#b8890f] transition-colors">
                  {t("Get free listing alerts", "免费订阅房源")}
                </Link>
              </p>
            )}
          </div>

          <div className="text-center mt-8">
            <Link
              href="/"
              className="text-neutral-400 text-sm hover:text-neutral-900 transition-colors uppercase"
            >
              &larr; {t("Back to Website", "返回网站")}
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  const { t } = useLanguage();
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center">
          <p className="text-neutral-400 text-sm uppercase">{t("Loading...", "加载中…")}</p>
        </div>
      }
    >
      <LoginForm />
    </Suspense>
  );
}
