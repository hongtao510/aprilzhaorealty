"use client";

import Link, { useLanguage } from "@/components/LocalLink";
import { useState, useEffect } from "react";
import LanguageSwitch from "@/components/LanguageSwitch";
import { englishPath } from "@/lib/language";
import { usePathname } from "next/navigation";
import { useAuth } from "@/components/auth/AuthProvider";
import BrokerageInfo from "@/components/BrokerageInfo";

export function Header() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const pathname = englishPath(usePathname());
  const { t } = useLanguage();
  const { user, profile, loading } = useAuth();
  // SSR hydrates user/profile from RootLayout, so by render time we
  // already know if someone is signed in. `looksLoggedIn` covers the
  // edge case where the user object exists but the profile row is
  // still being fetched.
  const looksLoggedIn = !!user || !!profile;

  // Handle scroll effect
  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 50);
    };
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  // Prevent body scroll when menu is open
  useEffect(() => {
    if (mobileMenuOpen) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [mobileMenuOpen]);

  const navLinks = [
    { href: "/listings", label: t("Properties", "房源与成交") },
    { href: "/dream-home", label: t("Dream Home", "理想房屋") },
    { href: "/contact?intent=sell", label: t("Sell", "卖房估价") },
    { href: "/about", label: t("About", "关于 April") },
    { href: "/contact", label: t("Contact", "联系 April") },
  ];

  const isActive = (href: string) => pathname === href;

  return (
    <>
      <header
        className={`fixed top-0 left-0 right-0 z-50 transition-all duration-300 ${
          scrolled
            ? "bg-white/98 backdrop-blur-sm border-b border-neutral-100 shadow-sm"
            : "bg-white/98 backdrop-blur-sm border-b border-neutral-100"
        }`}
      >
        <nav className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 h-20 flex items-center justify-between">
          {/* Logo */}
          <Link href="/" className="flex flex-col group z-50">
            <div className="font-serif text-2xl font-normal text-neutral-900">
              <span className="text-[#916910]">April</span> Zhao
            </div>
            <span className="text-[9px] sm:text-[10px] text-[#805d0d] uppercase">{t("Expertise. Ethics. Excellence.", "专业 · 诚信 · 卓越")}</span>
          </Link>

          {/* Desktop Navigation */}
          <div className="ml-auto hidden xl:flex items-center gap-5">
            {navLinks.slice(0, -1).map((link) => (
              <Link
                key={link.href}
                href={link.href}
                onClick={() => setMobileMenuOpen(false)}
                className={`text-sm font-medium uppercase transition-colors relative ${
                  isActive(link.href)
                    ? "text-neutral-900"
                    : "text-neutral-600 hover:text-neutral-900"
                }`}
              >
                {link.label}
                {isActive(link.href) && (
                  <span className="absolute -bottom-1 left-0 right-0 h-0.5 bg-[#d4a012]" />
                )}
              </Link>
            ))}
            <Link
              href="/contact"
              className={`px-6 py-3 border-2 text-xs font-medium uppercase transition-all duration-300 ${
                isActive("/contact")
                  ? "bg-neutral-900 text-white border-neutral-900"
                  : "border-neutral-900 text-neutral-900 hover:bg-neutral-900 hover:text-white"
              }`}
            >
              {t("Contact", "联系 April")}
            </Link>
            {profile?.role === "admin" ? (
              <Link
                href="/admin"
                className="px-6 py-3 bg-[#d4a012] text-neutral-900 text-xs font-medium uppercase hover:bg-[#efc568] transition-all duration-300"
              >
                {t("Admin", "管理后台")}
              </Link>
            ) : profile ? (
              <Link
                href="/portal"
                className="px-6 py-3 bg-[#d4a012] text-neutral-900 text-xs font-medium uppercase hover:bg-[#efc568] transition-all duration-300"
              >
                {t("My Portal", "客户中心")}
              </Link>
            ) : looksLoggedIn ? (
              // Cookie says signed-in but profile hasn't loaded yet — show a
              // generic Portal CTA so we don't flash Sign In/Up.
              <Link
                href="/portal"
                className="px-6 py-3 bg-[#d4a012] text-neutral-900 text-xs font-medium uppercase hover:bg-[#efc568] transition-all duration-300"
              >
                {t("My Portal", "客户中心")}
              </Link>
            ) : loading ? (
              <span className="px-6 py-3 text-xs text-neutral-300">···</span>
            ) : (
              <>
                <Link
                  href="/login"
                  className="text-sm font-medium uppercase text-neutral-600 hover:text-neutral-900 transition-colors"
                >
                  {t("Sign In", "登录")}
                </Link>
                <Link
                  href="/signup"
                  className="px-6 py-3 bg-[#d4a012] text-neutral-900 text-xs font-medium uppercase hover:bg-[#efc568] transition-all duration-300"
                >
                  {t("Listing alerts", "订阅房源")}
                </Link>
              </>
            )}
          </div>

          <div className="ml-auto flex items-center gap-2 xl:ml-6">
            <LanguageSwitch />
            {/* Mobile Menu Button */}
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              aria-expanded={mobileMenuOpen}
              className="xl:hidden z-50 w-10 h-10 flex flex-col items-center justify-center gap-1.5"
              aria-label={t("Toggle menu", "展开或收起菜单")}
            >
              <span
                className={`w-6 h-0.5 bg-neutral-900 transition-all duration-300 ${
                  mobileMenuOpen ? "rotate-45 translate-y-2" : ""
                }`}
              />
              <span
                className={`w-6 h-0.5 bg-neutral-900 transition-all duration-300 ${
                  mobileMenuOpen ? "opacity-0" : ""
                }`}
              />
              <span
                className={`w-6 h-0.5 bg-neutral-900 transition-all duration-300 ${
                  mobileMenuOpen ? "-rotate-45 -translate-y-2" : ""
                }`}
              />
            </button>
          </div>
        </nav>
      </header>

      {/* Mobile Menu Overlay */}
      <div
        inert={!mobileMenuOpen}
        className={`fixed inset-0 z-40 overflow-y-auto bg-white transition-all duration-500 xl:hidden ${
          mobileMenuOpen
            ? "opacity-100 pointer-events-auto"
            : "opacity-0 pointer-events-none"
        }`}
      >
        <div className="flex flex-col items-center justify-center min-h-full pt-24 pb-10">
          <nav className="flex flex-col items-center gap-8">
            {navLinks.map((link, index) => (
              <Link
                key={link.href}
                href={link.href}
                onClick={() => setMobileMenuOpen(false)}
                className={`text-2xl font-light uppercase transition-all duration-300 ${
                  isActive(link.href) ? "text-[#d4a012]" : "text-neutral-900 hover:text-[#d4a012]"
                }`}
                style={{
                  transitionDelay: mobileMenuOpen ? `${index * 100}ms` : "0ms",
                  transform: mobileMenuOpen ? "translateY(0)" : "translateY(20px)",
                  opacity: mobileMenuOpen ? 1 : 0,
                }}
              >
                {link.label}
              </Link>
            ))}
          </nav>

          {/* Auth-aware CTA in Mobile Menu */}
          {profile?.role === "admin" ? (
            <Link
              href="/admin"
              onClick={() => setMobileMenuOpen(false)}
              className="mt-4 px-8 py-3 bg-[#d4a012] text-neutral-900 text-sm uppercase hover:bg-[#efc568] transition-all duration-300"
              style={{
                transitionDelay: mobileMenuOpen ? `${(navLinks.length + 1) * 100}ms` : "0ms",
                transform: mobileMenuOpen ? "translateY(0)" : "translateY(20px)",
                opacity: mobileMenuOpen ? 1 : 0,
                transition: "all 0.3s ease",
              }}
            >
              {t("Admin", "管理后台")}
            </Link>
          ) : profile || looksLoggedIn ? (
            <Link
              href="/portal"
              onClick={() => setMobileMenuOpen(false)}
              className="mt-4 px-8 py-3 bg-[#d4a012] text-neutral-900 text-sm uppercase hover:bg-[#efc568] transition-all duration-300"
              style={{
                transitionDelay: mobileMenuOpen ? `${(navLinks.length + 1) * 100}ms` : "0ms",
                transform: mobileMenuOpen ? "translateY(0)" : "translateY(20px)",
                opacity: mobileMenuOpen ? 1 : 0,
                transition: "all 0.3s ease",
              }}
            >
              {t("My Portal", "客户中心")}
            </Link>
          ) : loading ? null : (
            <div
              className="mt-4 flex flex-col items-center gap-3"
              style={{
                transitionDelay: mobileMenuOpen ? `${(navLinks.length + 1) * 100}ms` : "0ms",
                transform: mobileMenuOpen ? "translateY(0)" : "translateY(20px)",
                opacity: mobileMenuOpen ? 1 : 0,
                transition: "all 0.3s ease",
              }}
            >
              <Link
                href="/signup"
                onClick={() => setMobileMenuOpen(false)}
                className="px-8 py-3 bg-[#d4a012] text-neutral-900 text-sm uppercase hover:bg-[#efc568] transition-all duration-300"
              >
                {t("Listing alerts", "订阅房源")}
              </Link>
              <Link
                href="/login"
                onClick={() => setMobileMenuOpen(false)}
                className="text-sm uppercase text-neutral-600 hover:text-neutral-900 transition-colors"
              >
                {t("Sign In", "登录")}
              </Link>
            </div>
          )}

          {/* Contact Info in Mobile Menu */}
          <div
            className="mt-8 text-center"
            style={{
              transitionDelay: mobileMenuOpen ? "400ms" : "0ms",
              transform: mobileMenuOpen ? "translateY(0)" : "translateY(20px)",
              opacity: mobileMenuOpen ? 1 : 0,
              transition: "all 0.3s ease",
            }}
          >
            <p className="text-xs uppercase text-neutral-400 mb-3">{t("Get in Touch", "联系 April")}</p>
            <a
              href="mailto:aprilcasf@gmail.com"
              className="text-neutral-900 hover:text-[#d4a012] transition-colors"
            >
              aprilcasf@gmail.com
            </a>
          </div>
        </div>
      </div>
    </>
  );
}

export function Footer() {
  const { t } = useLanguage();
  const currentYear = new Date().getFullYear();

  return (
    <footer className="bg-[#eae6e1] text-neutral-900 mt-auto border-t border-neutral-200">
      {/* Main Footer */}
      <div className="max-w-7xl mx-auto px-6 lg:px-8 py-16">
        <div className="grid md:grid-cols-4 gap-12">
          {/* Brand Column */}
          <div className="md:col-span-2">
            <div className="font-serif text-3xl font-normal mb-2">
              <span className="text-[#d4a012]">April</span> Zhao
            </div>
            <p className="text-[#d4a012] text-xs uppercase mb-6">{t("Expertise. Ethics. Excellence.", "专业 · 诚信 · 卓越")}</p>
            <p className="text-neutral-500 text-sm leading-relaxed max-w-md mb-8">
              {t("Real estate guidance for buyers and sellers in Belmont, San Mateo and across the San Francisco Peninsula.", "为 Belmont、San Mateo 及旧金山半岛的买家和卖家提供房产咨询。")}
            </p>
            <div className="mb-8">
              <BrokerageInfo />
            </div>

          </div>

          {/* Quick Links */}
          <div>
            <h4 className="text-xs font-medium uppercase text-[#d4a012] mb-8">{t("Navigation", "网站导航")}</h4>
            <ul className="space-y-4">
              <li>
                <Link href="/" className="text-neutral-500 hover:text-neutral-900 transition-colors text-sm uppercase tracking-wider">
                  {t("Home", "首页")}
                </Link>
              </li>
              <li>
                <Link href="/listings" className="text-neutral-500 hover:text-neutral-900 transition-colors text-sm uppercase tracking-wider">
                  {t("Properties", "房源与成交")}
                </Link>
              </li>
              <li>
                <Link href="/testimonials" className="text-neutral-500 hover:text-neutral-900 transition-colors text-sm uppercase tracking-wider">
                  {t("Share feedback", "客户反馈")}
                </Link>
              </li>
              <li>
                <Link href="/about" className="text-neutral-500 hover:text-neutral-900 transition-colors text-sm uppercase tracking-wider">
                  {t("About", "关于 April")}
                </Link>
              </li>
              <li>
                <Link href="/contact" className="text-neutral-500 hover:text-neutral-900 transition-colors text-sm uppercase tracking-wider">
                  {t("Contact", "联系 April")}
                </Link>
              </li>
            </ul>
          </div>

          {/* Contact Info */}
          <div>
            <h4 className="text-xs font-medium uppercase text-[#d4a012] mb-8">{t("Get in Touch", "联系 April")}</h4>
            <ul className="space-y-4">
              <li>
                <a
                  href="mailto:aprilcasf@gmail.com"
                  className="text-neutral-500 hover:text-[#d4a012] transition-colors text-sm flex items-center gap-2"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"/>
                  </svg>
                  aprilcasf@gmail.com
                </a>
              </li>
              <li>
                <a
                  href="tel:650-200-5221"
                  className="text-neutral-500 hover:text-[#d4a012] transition-colors text-sm flex items-center gap-2"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z"/>
                  </svg>
                  650-200-5221
                </a>
              </li>
            </ul>
          </div>
        </div>
      </div>

      {/* Bottom Bar */}
      <div className="border-t border-neutral-200">
        <div className="max-w-7xl mx-auto px-6 lg:px-8 py-6 flex flex-col sm:flex-row justify-between items-center gap-4">
          <p className="text-xs text-neutral-400 uppercase tracking-wider">
            &copy; {currentYear} April Zhao Realty
          </p>
          <div className="flex items-center gap-6 text-xs text-neutral-400 uppercase tracking-wider">
            <span>{t("California Real Estate License #02157957", "加州房地产执照 #02157957")}</span>
          </div>
        </div>
      </div>
    </footer>
  );
}

// Scroll to Top Button Component
export function ScrollToTop() {
  const { t } = useLanguage();
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      setVisible(window.scrollY > 500);
    };
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <button
      onClick={scrollToTop}
      className={`fixed bottom-4 right-4 z-30 w-10 h-10 bg-[#d4a012] text-white flex items-center justify-center transition-all duration-300 hover:bg-[#b8890f] shadow-lg ${
        visible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-4 pointer-events-none"
      }`}
      aria-label={t("Scroll to top", "回到顶部")}
    >
      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 10l7-7m0 0l7 7m-7-7v18"/>
      </svg>
    </button>
  );
}
