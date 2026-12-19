"use client";

import { useState, type FormEvent } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Check, Mail, Phone } from "lucide-react";

type ContactProps = {
  intent: "general" | "sell" | "feedback" | "property" | "similar";
  property?: string;
};

const field = "mt-2 block w-full border border-neutral-300 bg-white px-4 py-3 text-base font-normal focus:outline-[#926b15]";

export default function ContactForm({ intent, property }: ContactProps) {
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");
  const sell = intent === "sell";
  const feedback = intent === "feedback";
  const title = {
    general: "Contact April",
    sell: "Request a home valuation",
    feedback: "Share your feedback",
    property: "Ask about this home",
    similar: "Find a similar home",
  }[intent];
  const intro = {
    general: "Tell me about the home you want to buy or sell and the questions on your mind.",
    sell: "Share your address and I’ll follow up with a personal assessment based on nearby sales.",
    feedback: "Your comments go directly to April and won’t be posted publicly.",
    property: property,
    similar: "Sold: " + property,
  }[intent];
  const submit = sell ? "Request valuation" : feedback ? "Send feedback" : "Send message";

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const value = (key: string) => String(data.get(key) ?? "").trim();
    const address = value("address");
    const notes = value("message");
    if (!value("name") || (sell ? !address : !notes)) {
      setError("Please complete the required fields.");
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
        setError(result.error || "Unable to send. Please try again.");
        return;
      }
      setSent(true);
    } catch {
      setError("Unable to send. Please try again or email April directly.");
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
            <p className="flex items-center gap-2 text-lg text-[#193631]"><Check /> Thank you. {feedback ? "Feedback sent." : sell ? "Valuation request sent." : "Message sent."}</p>
            <Link href="/listings" className="mt-6 inline-flex items-center gap-2 underline">View properties <ArrowRight size={16} /></Link>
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
                  Property address and city
                  <input name="address" className={field} maxLength={300} required />
                </label>
              )}
              <div className="grid gap-6 sm:grid-cols-2">
                <label>
                  Name
                  <input name="name" autoComplete="name" className={field} maxLength={120} required />
                </label>
                <label>
                  Email
                  <input name="email" type="email" autoComplete="email" className={field} maxLength={254} required />
                </label>
              </div>
              {feedback ? (
                <label className="block">
                  Rating
                  <select name="rating" required defaultValue="" className={field}>
                    <option value="" disabled>Choose a rating</option>
                    {[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{n} out of 5</option>)}
                  </select>
                </label>
              ) : (
                <label className="block">
                  Phone (optional)
                  <input name="phone" type="tel" autoComplete="tel" className={field} maxLength={40} />
                </label>
              )}
              <label className="block">
                {sell ? "Updates to your home or plans to sell (optional)" : feedback ? "Your experience with April" : "Message"}
                <textarea name="message" rows={4} className={field} maxLength={intent === "general" ? 5000 : 4500} required={!sell} />
              </label>
              {error && <p role="alert" className="text-red-800">{error}</p>}
              <button type="submit" disabled={sending} className="inline-flex items-center gap-4 bg-[#193631] px-6 py-4 text-white hover:bg-[#285248]">
                {sending ? "Sending..." : submit} <ArrowRight size={18} />
              </button>
            </form>
          </>
        )}
      </section>
      <aside className="space-y-5 border-t border-[#b58a35] pt-6">
        <h2 className="font-serif text-3xl">April Zhao</h2>
        <a href="mailto:aprilcasf@gmail.com" className="flex items-center gap-3 hover:underline"><Mail size={18} /> aprilcasf@gmail.com</a>
        <a href="tel:650-200-5221" className="flex items-center gap-3 hover:underline"><Phone size={18} /> 650-200-5221</a>
        <p className="pt-3 text-sm font-medium">WeChat</p>
        <Image src="/wechat-qr.png?v=3" alt="April Zhao’s WeChat QR code" width={140} height={140} unoptimized />
      </aside>
    </div>
  );
}
