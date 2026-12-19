"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import LanguageSwitch from "@/components/LanguageSwitch";
import Link, { useLanguage } from "@/components/LocalLink";
import { createClient } from "@/lib/supabase/client";

export default function SignupPage() {
  const { t, zh } = useLanguage();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [agreed, setAgreed] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [alreadyRegistered, setAlreadyRegistered] = useState(false);
  const [loading, setLoading] = useState(false);
  const router = useRouter();
  const supabase = createClient();

  async function handleSignup(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!agreed) {
      setError(t("Please agree to the Privacy Policy to continue.", "请先同意隐私政策。"));
      return;
    }
    if (password.length < 8) {
      setError(t("Password must be at least 8 characters.", "密码至少需要 8 个字符。"));
      return;
    }

    setLoading(true);
    const { data, error: signupError } = await supabase.auth.signUp({
      email,
      password,
      options: {
        // Where the confirmation email link should land the user.
        // Routed through /api/auth/callback so the code exchange runs
        // before the portal redirect. Using window.location.origin makes
        // this environment-aware (works on localhost AND prod).
        emailRedirectTo: `${window.location.origin}/api/auth/callback?next=/portal`,
        data: {
          full_name: fullName.trim(),
          phone: phone.trim() || null,
        },
      },
    });

    if (signupError) {
      setError(zh ? "注册失败，请检查邮箱和密码，稍后重试。" : signupError.message);
      setLoading(false);
      return;
    }

    // Supabase anti-enumeration: when the email is already registered,
    // signUp returns a fake user with identities=[] and no session.
    // Distinguish this from a real first-time signup awaiting confirmation.
    const identities = data.user?.identities ?? [];
    if (data.user && identities.length === 0) {
      setAlreadyRegistered(true);
      setLoading(false);
      return;
    }

    // With email confirmations disabled, signUp returns a session; redirect.
    if (data.session) {
      router.push("/portal");
      router.refresh();
    } else {
      // Real first-time signup, confirmation email sent
      setError(
        t("Account created — please check your email to confirm before signing in.", "账户已创建，请前往邮箱确认后再登录。")
      );
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-white flex flex-col">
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

      <div className="flex-1 flex items-center justify-center px-6 py-20">
        <div className="w-full max-w-md">
          <div className="text-center mb-12">
            <p className="text-[#d4a012] text-xs uppercase mb-4">
              {t("Join April Zhao Realty", "订阅 April Zhao 的房源")}
            </p>
            <h1 className="font-serif text-4xl text-neutral-900 mb-4">
              {t("Create Account", "创建账户")}
            </h1>
            <div className="w-16 h-0.5 bg-[#d4a012] mx-auto mb-6" />
            <p className="text-neutral-500 text-sm">
              {t("Sign up to receive daily listings in the Bay Area cities you care about.", "注册后，您可以每天收到关注城市的湾区新房源。")}
            </p>
          </div>

          <div className="bg-neutral-50 p-8 md:p-10">
            {alreadyRegistered ? (
              <div className="py-4">
                <div className="mb-6 p-4 bg-amber-50 border border-amber-200 text-amber-900">
                  <p className="text-sm font-medium mb-2">
                    {zh ? `邮箱 ${email} 已注册。` : `An account with ${email} already exists.`}
                  </p>
                  <p className="text-sm">
                    {t("Sign in to access it, or use a different email to create a new account.", "请登录已有账户，或使用其他邮箱注册。")}
                  </p>
                </div>
                <div className="flex flex-col gap-3">
                  <Link
                    href={`/login?email=${encodeURIComponent(email)}`}
                    className="w-full px-12 py-4 bg-[#d4a012] text-white text-xs font-medium uppercase hover:bg-[#b8890f] transition-all duration-300 text-center"
                  >
                    {t("Sign In Instead", "前往登录")}
                  </Link>
                  <button
                    type="button"
                    onClick={() => {
                      setAlreadyRegistered(false);
                      setEmail("");
                      setError(null);
                    }}
                    className="text-neutral-500 text-sm hover:text-neutral-900 transition-colors text-center"
                  >
                    {t("Use a different email", "使用其他邮箱")}
                  </button>
                </div>
              </div>
            ) : (
              <>
            {error && (
              <div className="mb-6 p-4 bg-red-50 border border-red-100 text-red-700">
                <p className="text-sm">{error}</p>
              </div>
            )}

            <form onSubmit={handleSignup} className="space-y-6">
              <div>
                <label htmlFor="full_name" className="block text-xs uppercase text-neutral-500 mb-3">
                  {t("Full Name", "姓名")} <span className="text-[#d4a012]">*</span>
                </label>
                <input
                  type="text"
                  id="full_name"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  required
                  className="w-full px-0 py-3 bg-transparent border-0 border-b-2 border-neutral-200 text-neutral-900 placeholder-neutral-400 focus:outline-none focus:border-[#d4a012] transition-colors"
                  placeholder={t("Jane Doe", "请输入姓名")}
                />
              </div>

              <div>
                <label htmlFor="email" className="block text-xs uppercase text-neutral-500 mb-3">
                  {t("Email", "电子邮箱")} <span className="text-[#d4a012]">*</span>
                </label>
                <input
                  type="email"
                  id="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  className="w-full px-0 py-3 bg-transparent border-0 border-b-2 border-neutral-200 text-neutral-900 placeholder-neutral-400 focus:outline-none focus:border-[#d4a012] transition-colors"
                  placeholder="you@example.com"
                />
              </div>

              <div>
                <label htmlFor="password" className="block text-xs uppercase text-neutral-500 mb-3">
                  {t("Password", "密码")} <span className="text-[#d4a012]">*</span>
                </label>
                <input
                  type="password"
                  id="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  minLength={8}
                  className="w-full px-0 py-3 bg-transparent border-0 border-b-2 border-neutral-200 text-neutral-900 placeholder-neutral-400 focus:outline-none focus:border-[#d4a012] transition-colors"
                  placeholder={t("At least 8 characters", "至少 8 个字符")}
                />
              </div>

              <div>
                <label htmlFor="phone" className="block text-xs uppercase text-neutral-500 mb-3">
                  {t("Phone", "电话")} <span className="text-neutral-400 normal-case">{t("(optional)", "（选填）")}</span>
                </label>
                <input
                  type="tel"
                  id="phone"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full px-0 py-3 bg-transparent border-0 border-b-2 border-neutral-200 text-neutral-900 placeholder-neutral-400 focus:outline-none focus:border-[#d4a012] transition-colors"
                  placeholder="(555) 555-1234"
                />
              </div>

              <label className="flex items-start gap-3 text-sm text-neutral-600 cursor-pointer">
                <input
                  type="checkbox"
                  checked={agreed}
                  onChange={(e) => setAgreed(e.target.checked)}
                  required
                  className="mt-1 accent-[#d4a012]"
                />
                <span>
                  {t("I agree to the ", "我同意")}
                  <Link href="/privacy" className="text-[#d4a012] underline">
                    {t("Privacy Policy", "《隐私政策》")}
                  </Link>{" "}
                  {t("and to receive listing emails. I can unsubscribe anytime.", "并愿意接收房源邮件。我可以随时退订。")}
                </span>
              </label>

              <div className="pt-2">
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full px-12 py-4 bg-[#d4a012] text-white text-xs font-medium uppercase hover:bg-[#b8890f] transition-all duration-300 disabled:opacity-50"
                >
                  {loading ? t("Creating Account...", "创建中…") : t("Create Account", "创建账户")}
                </button>
              </div>
            </form>

            <p className="text-sm text-neutral-500 text-center mt-8">
              {t("Already have an account? ", "已有账户？")}
              <Link href="/login" className="text-[#d4a012] hover:text-[#b8890f] transition-colors">
                {t("Sign in", "登录")}
              </Link>
            </p>
              </>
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
