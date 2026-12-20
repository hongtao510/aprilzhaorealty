import Link from "@/components/LocalLink";
import { translator, localPath } from "@/lib/language";
import PropertyGrid from "@/components/PropertyGrid";
import { cityName, getListings } from "@/lib/data";

type Params = Record<string, string | string[] | undefined>;

export default async function ListingsPage({ searchParams, zh = false }: { searchParams: Promise<Params>; zh?: boolean }) {
  const t = translator(zh);
  const params = await searchParams;
  const all = getListings();
  const cities = [...new Set(all.map(cityName))].sort();
  const years = [...new Set(all.flatMap((home) => home.soldDate ? [home.soldDate.slice(-4)] : []))].sort().reverse();
  const filters = [
    { name: "city", label: t("City", "城市"), options: cities, placeholder: t("All cities", "全部城市") },
    { name: "year", label: t("Year sold", "成交年份"), options: years, placeholder: t("All years", "全部年份") },
    { name: "role", label: t("April represented", "April 代理方"), options: ["Buyer", "Seller"], placeholder: t("All roles", "不限") },
  ];
  const [city, year, role] = filters.map(({ name, options }) => {
    const value = params[name];
    return typeof value === "string" && options.includes(value) ? value : "";
  });
  const homes = all.filter((home) =>
    (!city || cityName(home) === city) &&
    (!year || home.soldDate?.endsWith(year)) &&
    (!role || home.represented === role)
  );
  const sections = [
    { title: t("For sale", "在售"), records: homes.filter((home) => home.status === "active") },
    { title: t("Under contract", "已签约"), records: homes.filter((home) => home.status === "pending" || home.status === "contingent") },
    { title: t("Sold", "已成交"), records: homes.filter((home) => home.status === "sold") },
  ];

  return (
    <div className="mx-auto max-w-7xl px-6 py-8 lg:px-8 lg:py-16">
      <h1 className="font-serif text-4xl sm:text-5xl">{city || t("Bay Area", "湾区")}{t(" properties", " 房源与成交")}</h1>
      <div className="mt-5 flex flex-wrap gap-x-6 gap-y-3 text-sm font-medium text-[#745415]">
        <Link href="/dream-home" className="underline underline-offset-4">{t("Find similar homes", "查找相似房源")}</Link>
        <Link href="/signup" className="underline underline-offset-4">{t("Get listing alerts", "订阅每日房源")}</Link>
        <Link href="/contact?intent=sell" className="underline underline-offset-4">{t("Request a home valuation", "申请房屋估价")}</Link>
      </div>
      <form key={[city, year, role].join("-")} action={localPath("/listings", zh)} className="my-6 grid grid-cols-2 items-end gap-3 border-y border-neutral-200 py-4 sm:grid-cols-3 lg:grid-cols-[1fr_1fr_1fr_auto_auto]">
        {filters.map(({ name, label, options, placeholder }, i) => (
          <label className="min-w-0 text-sm font-medium first:col-span-2 sm:first:col-span-1" key={name}>
            {label}
            <select name={name} defaultValue={[city, year, role][i]} className="mt-1 block h-11 w-full border border-neutral-300 bg-white px-3 text-base font-normal">
              <option value="">{placeholder}</option>
              {options.map((value) => <option key={value} value={value}>{name === "role" && zh ? (value === "Buyer" ? "买方" : "卖方") : value}</option>)}
            </select>
          </label>
        ))}
        <button className="h-11 bg-[#193631] px-2 lg:px-7 text-sm font-medium text-white hover:bg-[#285248]" type="submit">{t("Apply filters", "筛选")}</button>
        <Link href="/listings" className="p-2.5 text-center text-sm underline underline-offset-4">{t("Reset", "重置")}</Link>
      </form>
      {role && <p className="mb-6 text-sm text-neutral-600">{zh ? "仅显示已确认代理角色的成交记录。" : `Only transactions with a confirmed ${role.toLowerCase()} role are shown.`}</p>}
      {homes.length === 0 && <p className="my-16">{t("No properties match these filters.", "暂无符合条件的房源。")} <Link className="underline" href="/listings">{t("See all properties", "查看全部房源")}</Link></p>}
      {sections.map(({ title, records }) => records.length > 0 && (
        <section className="mb-16" key={title}>
          <h2 className="mb-7 font-serif text-3xl">{title} ({records.length})</h2>
          <PropertyGrid zh={zh} listings={records} />
        </section>
      ))}
    </div>
  );
}
