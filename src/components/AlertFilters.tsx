"use client";

import { useLanguage } from "@/components/LocalLink";
import { cities, propertyTypes, beds, baths, type Preferences } from "@/lib/alert-preferences";
import { PRICE_RANGE_BUCKETS, SQFT_RANGE_BUCKETS } from "@/lib/filter-ranges";

const budgets = [
  ["0-1m"], ["1m-1.5m", "1.5m-2m"], ["2m-2.5m", "2.5m-3m"], ["3m-4m"], ["4m-5m", "5m+"],
];
const labels = ["Under $1M", "$1M – $2M", "$2M – $3M", "$3M – $4M", "$4M+"];

export function preferenceSummary(p: Preferences, zh: boolean) {
  const typeNames = zh ? ["独栋", "公寓", "联排"] : ["Single family", "Condo", "Townhouse"];
  const prices = budgets.flatMap((group, i) => {
    if (group.every(key => p.filter_price_ranges.includes(key))) {
      return [zh && i === 0 ? "低于 $1M" : labels[i]];
    }
    return group.filter(key => p.filter_price_ranges.includes(key)).map(key => "$" + key.toUpperCase().replace("-", " – $"));
  });
  return [
    p.cities.join(", "),
    ...p.filter_property_types.map(v => typeNames[propertyTypes.indexOf(v)]),
    ...prices,
    ...p.filter_sqft_ranges.map(v => v + (zh ? " 平方英尺" : " sq ft")),
    p.filter_min_beds && p.filter_min_beds + (zh ? " 卧起" : "+ beds"),
    p.filter_min_baths && p.filter_min_baths + (zh ? " 卫起" : "+ baths"),
  ].filter(Boolean).join(" · ");
}

type Props = { value: Preferences; onChange: (value: Preferences) => void; advanced?: boolean };

export default function AlertFilters({ value, onChange, advanced = false }: Props) {
  const { t } = useLanguage();
  function choices(key: "cities" | "filter_price_ranges" | "filter_sqft_ranges" | "filter_property_types",
    title: string, groups: string[][], names: string[]) {
    return (
      <fieldset className="min-w-0">
        <legend className="mb-3 text-sm font-semibold">{title}</legend>
        <div className={key === "cities" ? "grid grid-cols-2 gap-2 sm:grid-cols-3" : "flex flex-wrap gap-2"}>
          {groups.map((group, index) => {
            const checked = group.every(item => value[key].includes(item));
            return (
              <label key={group[0]} className={`flex min-h-11 cursor-pointer items-center gap-2 border px-2 py-2 text-sm sm:px-3 ${checked ? "border-[#193631] bg-[#edf5f0] text-[#193631]" : "border-neutral-300 bg-white"}`}>
                <input type="checkbox" className="size-4 shrink-0 accent-[#193631]" checked={checked}
                  onChange={() => {
                    const next = value[key].filter(item => !group.includes(item));
                    onChange({ ...value, [key]: checked ? next : [...next, ...group] });
                  }} />
                {names[index]}
              </label>
            );
          })}
        </div>
      </fieldset>
    );
  }

  function minimum(key: "filter_min_beds" | "filter_min_baths", title: string, options: number[]) {
    return (
      <label className="block text-sm font-semibold">{title}
        <select value={value[key] ?? ""} className="mt-2 block h-11 w-full border border-neutral-300 bg-white px-3 text-base font-normal"
          onChange={e => onChange({ ...value, [key]: Number(e.target.value) || null })}>
          <option value="">{t("Any", "不限")}</option>
          {options.map(n => <option key={n} value={n}>{n}+</option>)}
        </select>
      </label>
    );
  }

  return (
    <div className="space-y-6">
      {choices("cities", t("Cities · choose at least one", "关注地区 · 至少选一个"), cities.map(c => [c]), cities)}
      <div className="space-y-5 border-t border-neutral-200 pt-5">
        <p className="text-sm text-neutral-600">{t("Optional filters · leave blank for all matches", "可选条件 · 留空表示不限")}</p>
        {advanced ? choices("filter_price_ranges", t("Budget", "预算"), PRICE_RANGE_BUCKETS.map(b => [b.key]),
          ["< $1M", "$1M – $1.5M", "$1.5M – $2M", "$2M – $2.5M", "$2.5M – $3M", "$3M – $4M", "$4M – $5M", "$5M+"])
          : choices("filter_price_ranges", t("Budget", "预算"), budgets, [t(labels[0], "低于 $1M"), ...labels.slice(1)])}
        {choices("filter_property_types", t("Home type", "房型"), propertyTypes.map(v => [v]),
          [t("Single family", "独栋"), t("Condo", "公寓"), t("Townhouse", "联排")])}
        {advanced && choices("filter_sqft_ranges", t("Size (sq ft)", "面积（平方英尺）"), SQFT_RANGE_BUCKETS.map(b => [b.key]),
          SQFT_RANGE_BUCKETS.map(b => b.key.replace("-", " – ")))}
        <div className="grid grid-cols-2 gap-4">
          {minimum("filter_min_beds", t("Bedrooms", "卧室数"), beds)}
          {minimum("filter_min_baths", t("Bathrooms", "卫浴数"), baths)}
        </div>
      </div>
    </div>
  );
}
