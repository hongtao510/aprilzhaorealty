"use client";

import { useState, type FormEvent } from "react";
import Image from "next/image";
import Link, { useLanguage } from "@/components/LocalLink";
import { ArrowRight, Check, Mail, Phone } from "lucide-react";

type ContactProps = {
  intent: "general" | "sell" | "feedback" | "property" | "similar";
  property?: string;
};

const field = "mt-2 block w-full border border-neutral-300 bg-white px-4 py-3 text-base font-normal focus:outline-[#926b15]";

export default function ContactForm({ intent, property }: ContactProps) {
  const { zh, t } = useLanguage();
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");
  const sell = intent === "sell";
  const feedback = intent === "feedback";
  const title = {
    general: t("Contact April", "联系 April"),
    sell: t("Request a home valuation", "申请房屋估价"),
    feedback: t("Share your feedback", "分享您的体验"),
    property: t("Ask about this home", "咨询这套房源"),
    similar: t("Find a similar home", "寻找类似房源"),
  }[intent];
  const intro = {
    general: t("Tell me about the home you want to buy or sell and the questions on your mind.", "想买房或卖房？欢迎告诉我您的需求和想了解的问题。"),
    sell: t("Share your address and I’ll follow up with a personal assessment based on nearby sales.", "请填写房屋地址，我会结合附近的成交记录评估房价，并与您联系。"),
    feedback: t("Your comments go directly to April and won’t be posted publicly.", "您的反馈将直接发送给 April，不会公开展示。"),
    property: property,
    similar: t("Sold: ", "已成交：") + property,
  }[intent];
  const submit = sell ? t("Request valuation", "提交估价申请") : feedback ? t("Send feedback", "提交反馈") : t("Send message", "发送留言");

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const value = (key: string) => String(data.get(key) ?? "").trim();
    const address = value("address");
    const notes = value("message");
    if (!value("name") || (sell ? !address : !notes)) {
      setError(t("Please complete the required fields.", "请填写所有必填项。"));
      return;
    }

    const context = sell ? "Home valuation request: " + address
      : feedback ? "Private feedback: " + value("rating") + "/5"
      : property ? title + ": " + property : "";
    setSending(true);
    setError("");
    try {
      const response = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: value("name"),
          email: value("email"),
          phone: value("phone"),
          website: value("website"),
          message: [context, notes].filter(Boolean).join("\n\n"),
        }),
      });
      const result = await response.json();
      if (!response.ok) {
        setError(zh
          ? (response.status === 429 ? "提交次数过多，请稍后再试。" : "发送失败，请检查填写的信息或直接发邮件联系 April。")
          : result.error || "Unable to send. Please try again.");
        return;
      }
      setSent(true);
    } catch {
      setError(t("Unable to send. Please try again or email April directly.", "发送失败，请重试或直接发邮件联系 April。"));
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="mx-auto grid max-w-6xl items-start gap-12 px-6 py-12 lg:grid-cols-[2fr_1fr] lg:gap-24 lg:py-20">
      <section>
        <h1 className="font-serif text-4xl md:text-5xl">{title}</h1>
        {sent ? (
          <div role="status" className="mt-8">
            <p className="flex items-center gap-2 text-lg text-[#193631]"><Check /> {t("Thank you.", "谢谢您！")} {feedback ? t("Feedback sent.", "反馈已发送。") : sell ? t("Valuation request sent.", "估价申请已发送。") : t("Message sent.", "留言已发送。")}</p>
            <Link href="/listings" className="mt-6 inline-flex items-center gap-2 underline">{t("View properties", "查看房源与成交")} <ArrowRight size={16} /></Link>
          </div>
        ) : (
          <>
            <p className="mt-5 text-lg leading-7 text-neutral-600">{intro}</p>
            <form onSubmit={handleSubmit} className="mt-8 space-y-6 text-sm font-medium">
              <label className="hidden" aria-hidden="true">
                Website <input name="website" tabIndex={-1} autoComplete="off" />
              </label>
              {sell && (
                <label className="block">
                  {t("Property address and city", "房屋地址和城市")}
                  <input name="address" className={field} maxLength={300} required />
                </label>
              )}
              <div className="grid gap-6 sm:grid-cols-2">
                <label>
                  {t("Name", "姓名")}
                  <input name="name" autoComplete="name" className={field} maxLength={120} required />
                </label>
                <label>
                  {t("Email", "电子邮箱")}
                  <input name="email" type="email" autoComplete="email" className={field} maxLength={254} required />
                </label>
              </div>
              {feedback ? (
                <label className="block">
                  {t("Rating", "评分")}
                  <select name="rating" required defaultValue="" className={field}>
                    <option value="" disabled>{t("Choose a rating", "请选择评分")}</option>
                    {[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{zh ? n + " 分（满分 5 分）" : n + " out of 5"}</option>)}
                  </select>
                </label>
              ) : (
                <label className="block">
                  {t("Phone (optional)", "电话（选填）")}
                  <input name="phone" type="tel" autoComplete="tel" className={field} maxLength={40} />
                </label>
              )}
              <label className="block">
                {sell ? t("Updates to your home or plans to sell (optional)", "房屋翻新情况或卖房计划（选填）") : feedback ? t("Your experience with April", "您与 April 合作的体验") : t("Message", "留言")}
                <textarea name="message" rows={4} className={field} maxLength={intent === "general" ? 5000 : 4500} required={!sell} />
              </label>
              {error && <p role="alert" className="text-red-800">{error}</p>}
              <button type="submit" disabled={sending} className="inline-flex items-center gap-4 bg-[#193631] px-6 py-4 text-white hover:bg-[#285248]">
                {sending ? t("Sending...", "发送中…") : submit} <ArrowRight size={18} />
              </button>
            </form>
          </>
        )}
      </section>
      <aside className="space-y-5 border-t border-[#b58a35] pt-6">
        <h2 className="font-serif text-3xl">April Zhao</h2>
        <a href="mailto:aprilcasf@gmail.com" className="flex items-center gap-3 hover:underline"><Mail size={18} /> aprilcasf@gmail.com</a>
        <a href="tel:650-200-5221" className="flex items-center gap-3 hover:underline"><Phone size={18} /> 650-200-5221</a>
        <p className="pt-3 text-sm font-medium">{t("WeChat", "微信")}</p>
        <Image src="/wechat-qr.png?v=3" alt={t("April Zhao’s WeChat QR code", "April Zhao 的微信二维码")} width={140} height={140} unoptimized />
      </aside>
    </div>
  );
}
