"use client";

import Image from "next/image";
import Link, { useLanguage } from "@/components/LocalLink";
import { useState } from "react";
import { Mail, ArrowLeft, ArrowRight, ArrowUpRight } from "lucide-react";
import { statusLabel } from "@/lib/language";
import type { Listing } from "@/lib/types";

type Slide = Pick<Listing, "id" | "address" | "city" | "status"> & { image: string };

export default function FeaturedHomes({ slides }: { slides: Slide[] }) {
  const { zh, t } = useLanguage();
  const [index, setIndex] = useState(0);
  const current = slides[index];

  function move(step: number) {
    setIndex((i) => (i + step + slides.length) % slides.length);
  }

  return (
    <section className="relative isolate bg-[#1d3430] text-white" aria-label={t("Featured properties", "精选房源")}>
      {current && (
        <Image
          key={current.id}
          src={current.image}
          alt={current.address}
          fill
          sizes="100vw"
          preload={index === 0}
          className="-z-20 object-cover"
        />
      )}
      <div className="absolute inset-0 -z-10 bg-black/20 sm:bg-transparent bg-[linear-gradient(90deg,rgba(9,23,20,.78),rgba(9,23,20,.08)_95%),linear-gradient(0deg,rgba(8,17,16,.78),transparent_35%)]" />
      <div className="mx-auto flex min-h-[max(520px,70svh)] max-w-7xl flex-col px-6 lg:px-8">
        <div className="my-auto py-14 md:py-20">
          <p className="flex items-center gap-3 text-xs font-medium uppercase sm:text-sm">
            <span className="h-px w-10 bg-[#efc568]" /> {t("San Francisco Peninsula Real Estate", "旧金山半岛房地产经纪人")}
          </p>
          <h1 className="mt-5 font-serif text-5xl leading-tight sm:text-7xl lg:text-8xl">April Zhao</h1>
          <p className="mt-5 max-w-md text-lg leading-relaxed text-white md:text-xl">
            {t("I help buyers and sellers compare homes, understand pricing and negotiate across the Peninsula.", "在旧金山半岛买房或卖房，我帮您比较房源、看懂成交价，谈好交易条件。")}
          </p>
          <div className="mt-8 flex flex-wrap gap-3 text-sm font-medium">
            <Link className="inline-flex w-full items-center justify-center gap-4 bg-white sm:w-auto px-5 py-3.5 text-neutral-900 hover:bg-[#f4d689]" href="/listings">
              {t("View properties", "查看房源与成交")} <ArrowRight size={18} />
            </Link>
            <Link className="w-full border border-white text-center sm:w-auto px-5 py-3.5 hover:bg-white hover:text-neutral-900" href="/contact?intent=sell">
              {t("Request a home valuation", "申请房屋估价")}
            </Link>
          </div>
          <Link href="/signup" className="mt-5 inline-flex items-center gap-2 text-sm font-medium text-white underline underline-offset-4 lg:hidden">
            <Mail size={17} /> {t("Get free listing alerts", "免费订阅房源")}
          </Link>
        </div>
        {current && (
          <div className="flex items-center justify-between gap-4 border-t border-white/40 py-5 sm:py-6">
            <Link href={`/listings/${current.id}`} aria-live="polite" className="hover:text-[#f4d689]">
              <span className="block text-xs uppercase text-[#f4d689]">
                {statusLabel(current.status, zh)} &middot; {current.city}
              </span>
              <span className="mt-1 inline-flex items-center gap-2 font-serif text-lg sm:text-2xl">
                {current.address} <ArrowUpRight size={18} className="shrink-0" />
              </span>
            </Link>
            {slides.length > 1 && (
              <div className="flex shrink-0 items-center gap-2">
                <span className="mr-4 hidden text-sm tabular-nums sm:block">0{index + 1} / 0{slides.length}</span>
                {[-1, 1].map((step) => {
                  const label = step === 1 ? t("Next property", "下一套房源") : t("Previous property", "上一套房源");
                  return (
                    <button
                      key={step}
                      aria-label={label}
                      title={label}
                      onClick={() => move(step)}
                      className="grid size-11 place-items-center rounded-full border border-white/70 hover:bg-white hover:text-neutral-900"
                    >
                      {step === 1 ? <ArrowRight size={20} /> : <ArrowLeft size={20} />}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
