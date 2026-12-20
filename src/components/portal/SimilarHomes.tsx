"use client";

import { useEffect, useEffectEvent, useRef, useState, type FormEvent } from "react";
import { usePathname } from "next/navigation";
import DreamSaves from "./DreamSaves";
import Image from "next/image";
import { ArrowRight, MapPin, Search, X } from "lucide-react";
import { useLanguage } from "@/components/LocalLink";
import { ListingCard } from "@/components/portal/ListingCard";
import { homeKey, homeTypes, type HomeFacts, type MarketHome } from "@/lib/dream-homes";

type Match = { home: MarketHome; distance: number | null };
const field = "block w-full min-w-0 border border-neutral-300 bg-white px-3 py-3 text-base font-normal focus:outline-[#193631]";
const button = "flex items-center justify-center gap-2 bg-[#193631] px-5 py-3 text-sm font-medium text-white hover:bg-[#285248] disabled:opacity-60";


async function search(body: object, signal: AbortSignal) {
  const response = await fetch("/api/portal/similar", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body), signal: AbortSignal.any([signal, AbortSignal.timeout(18000)]),
  });
  if (!response.ok || response.redirected) throw new Error(String(response.status));
  return response.json();
}

export default function SimilarHomes({ examples }: { examples: (HomeFacts & { image: string })[] }) {
  const Container = usePathname().endsWith("/dream-home") ? "div" : "main";
  const { zh, t } = useLanguage();
  const [query, setQuery] = useState("");
  const [choices, setChoices] = useState<HomeFacts[]>([]);
  const [selected, setSelected] = useState<HomeFacts>();
  const [manual, setManual] = useState(false);
  const [budget, setBudget] = useState("");
  const [matches, setMatches] = useState<Match[]>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const request = useRef<AbortController | null>(null);
  const types = zh ? ["独栋", "联排", "公寓"] : ["Single family", "Townhouse", "Condo"];
  const describe = (h: HomeFacts) => [types[homeTypes.indexOf(h.property_type)], h.beds + t(" bd"," 卧"),
    h.baths + t(" ba"," 卫"), h.sqft.toLocaleString("en-US") + t(" sqft"," 平方英尺")].join(" · ");

  function reset() {
    request.current?.abort();
    setSelected(undefined);
    setChoices([]);
    setMatches(undefined);
    setError("");
    setManual(false);
    setBusy(false);
  }

  async function run(address: string, home?: HomeFacts, maximum = "") {
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    setBusy(true);
    setError("");
    setMatches(undefined);
    try {
      const data = await search(home
        ? { action: "match", address: home.address, subject: home, budget: maximum ? Number(maximum) : null }
        : { action: "suggest", address }, controller.signal);
      if (controller.signal.aborted) return;
      if (home) setMatches(data.matches);
      else {
        setChoices(data.homes);
        if (!data.homes.length) setManual(true);
      }
    } catch (e) {
      if (!controller.signal.aborted) setError((e as Error).message === "429"
        ? t("Please wait a minute before searching again.", "请稍等一分钟再搜索。")
        : t("Couldn't load homes. Please try again.", "暂时无法加载房源，请重试。"));
    } finally {
      if (!controller.signal.aborted) setBusy(false);
    }
  }

  const lookup = useEffectEvent((address: string) => void run(address));
  useEffect(() => {
    if (selected || manual || !/^\d{1,8}\s+\S{2}/.test(query.trim())) return;
    const timer = setTimeout(() => lookup(query.trim()), 400);
    return () => clearTimeout(timer);
  }, [query, selected, manual]);
  useEffect(() => () => request.current?.abort(), []);

  function choose(home: HomeFacts) {
    setSelected(home);
    setChoices([]);
    void run(home.address, home, budget);
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (selected) return void run(selected.address, selected, budget);
    if (!/^\d{1,8}\s+\S+/.test(query.trim())) {
      setError(t("Include the house number and street name.", "请输入门牌号和街道名称。"));
      return;
    }
    if (!manual) {
      if (choices.length === 1) choose(choices[0]);
      else void run(query.trim());
      return;
    }
    const form = new FormData(event.currentTarget);
    choose({
      address: query.split(",")[0].trim(), city: String(form.get("city")).trim(), zip: null,
      beds: Number(form.get("beds")), baths: Number(form.get("baths")), sqft: Number(form.get("sqft")),
      property_type: String(form.get("type")), latitude: null, longitude: null, year_built: null, lot_sqft: null,
    });
  }

  return (
    <Container className="mx-auto max-w-6xl px-5 py-8 sm:px-8 sm:py-12">
      <h1 className="font-serif text-4xl">{t("Find similar homes", "查找相似房源")}</h1>
      <div className="mb-7 mt-4 h-0.5 w-16 bg-[#d4a012]" />
      <form onSubmit={submit} className="space-y-4 border-b border-neutral-200 pb-6">
        <div className="grid items-end gap-4 text-sm font-medium sm:grid-cols-[minmax(0,1fr)_10rem_auto]">
          <div><label htmlFor="dream-address">{t("Dream home address", "理想房屋地址")}</label>
            <div className="relative mt-2">
              <MapPin className="absolute left-3 top-4 text-neutral-500" size={17} />
              <input id="dream-address" type="text" autoComplete="off" required maxLength={180} placeholder="2741 Waltham Cross St, Belmont"
                className={field + " pl-9 pr-9"} value={selected ? selected.address + ", " + selected.city : query}
                onChange={e => { reset(); setQuery(e.target.value); }} />
              {query && <button type="button" title={t("Clear address","清空地址")} aria-label={t("Clear address","清空地址")}
                className="absolute right-0 top-0 p-4" onClick={() => { reset(); setQuery(""); }}><X size={16} /></button>}
            </div>
          </div>
          <label>{t("Max price ($)", "最高价格（美元）")}
            <input className={field + " mt-2"} type="number" min="1" inputMode="numeric" disabled={busy && !!selected} value={budget}
              placeholder={t("No limit","不限")} onChange={e => { setBudget(e.target.value); setMatches(undefined); }} />
          </label>
          <button disabled={busy} className={button + " min-h-12"}><Search size={17} />
            {busy ? t("Searching…","搜索中…") : t("Find homes","查找房源")}</button>
        </div>
        {error && <p role="alert" className="text-sm text-red-800">{error}</p>}
        {!selected && choices.length > 0 && !manual && <div className="divide-y divide-neutral-200 border border-neutral-200">
          {choices.map(home => <button type="button" key={homeKey(home)} onClick={() => choose(home)}
            className="flex w-full items-center justify-between gap-2 p-3 text-left hover:bg-neutral-50">
            <span>{home.address}, {home.city} {home.zip}
              <span className="block text-sm text-neutral-600">{describe(home)}</span>
            </span><ArrowRight size={18} className="shrink-0" />
          </button>)}
        </div>}
        {!selected && !manual && query && <button type="button" className="text-sm underline" onClick={() => {
          reset(); setManual(true);
        }}>{t("Enter home details manually","手动填写房屋信息")}</button>}
        {manual && <div hidden={!!selected}>
          <p className="text-sm text-neutral-600">{t("Use your own details for this address.", "请填写该地址的房屋信息。")}</p>
          <div className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-5">
            <label>{t("City","城市")}<input name="city" required maxLength={80} defaultValue={query.split(",")[1]?.trim()} className={field} /></label>
            <label>{t("Type","房型")}<select name="type" className={field}>{homeTypes.map((type,i) =>
              <option key={type} value={type}>{types[i]}</option>)}</select></label>
            <label>{t("Sqft","平方英尺")}<input className={field} required type="number" name="sqft" min="1" /></label>
            <label>{t("Beds","卧室")}<input className={field} required type="number" name="beds" min="0" /></label>
            <label>{t("Baths","卫浴")}<input className={field} required type="number" name="baths" min="0" step="0.25" /></label>
          </div>
          <button disabled={busy} className={button}>{t("Match these details","按此条件匹配")} <ArrowRight size={16} /></button>
        </div>}
        {selected && <p className="text-sm text-neutral-600">
          {manual && t("Your details: ","自行填写：")}{describe(selected)}
          {manual && <button type="button" className="ml-3 underline" onClick={() => {
            request.current?.abort(); setSelected(undefined); setBusy(false); setMatches(undefined);
          }}>{t("Edit details","编辑信息")}</button>}
        </p>}
      </form>
      <DreamSaves subject={matches ? selected : undefined} budget={budget ? Number(budget) : null} open={home => {
        const maximum = home.budget?.toString() ?? "";
        reset();
        setQuery(home.subject.address);
        setSelected(home.subject);
        setBudget(maximum);
        void run(home.subject.address, home.subject, maximum);
      }} />
      {!query && !selected && <section className="pt-8">
        <h2 className="mb-5 font-serif text-2xl">{t("Start with a home April helped buy or sell","从 April 经手的房屋开始")}</h2>
        <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
          {examples.map(home => <button key={home.address} type="button" className="group text-left" onClick={() => {
            setQuery(home.address);
            choose(home);
          }}>
            <div className="relative aspect-[16/10] overflow-hidden bg-neutral-100">
              <Image src={home.image} alt={home.address} fill sizes="(max-width:640px) 100vw, 360px"
                className="object-cover transition-transform group-hover:scale-105" />
            </div>
            <span className="mt-3 flex items-center justify-between gap-2 font-medium">{home.address}<ArrowRight size={18} /></span>
            <span className="text-sm text-neutral-600">{home.city}, CA {home.zip} · {t("Sold","已售")}</span>
          </button>)}
        </div>
      </section>}
      {selected && matches && <section className="pt-7">
        <h2 aria-live="polite" className="mb-5 font-serif text-2xl">
          {matches.length ? t("Best matches for sale ("+matches.length+")", "相似在售房源（"+matches.length+"）")
            : t("No active matches right now", "暂无符合条件的在售房源")}
        </h2>
        <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
          {matches.map(({home,distance},i) => {
            const diff = Math.round(100 * (home.sqft - selected.sqft) / selected.sqft);
            const facts = [diff ? (diff > 0 ? "+" : "") + diff + t("% area","% 面积") : t("Same size","面积相同"),
              home.beds === selected.beds && home.baths === selected.baths ? t("Same beds & baths","卧卫相同") : null,
              distance != null ? distance.toFixed(1) + t(" mi"," 英里") : home.city === selected.city ? t("Same city","同城") : null];
            return <article key={home.id}>
              <div className="flex min-h-11 items-center gap-2 bg-[#edf5f0] px-3 py-2 text-xs text-[#193631]">
                <strong className="text-sm">#{i+1}</strong>{facts.filter(Boolean).join(" · ")}
              </div>
              <ListingCard zh={zh} l={home} variant="active" />
            </article>;
          })}
        </div>
      </section>}
    </Container>
  );
}
