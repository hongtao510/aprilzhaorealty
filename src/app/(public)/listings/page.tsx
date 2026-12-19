import Link from "next/link";
import PropertyGrid from "@/components/PropertyGrid";
import { cityName, getListings } from "@/lib/data";

type Params = Record<string, string | string[] | undefined>;

export default async function ListingsPage({ searchParams }: { searchParams: Promise<Params> }) {
  const params = await searchParams;
  const all = getListings();
  const cities = [...new Set(all.map(cityName))].sort();
  const years = [...new Set(all.flatMap((home) => home.soldDate ? [home.soldDate.slice(-4)] : []))].sort().reverse();
  const filters = [
    { name: "city", label: "City", options: cities, placeholder: "All cities" },
    { name: "year", label: "Year sold", options: years, placeholder: "All years" },
    { name: "role", label: "April represented", options: ["Buyer", "Seller"], placeholder: "All roles" },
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
    { title: "For sale", records: homes.filter((home) => home.status === "active") },
    { title: "Under contract", records: homes.filter((home) => home.status === "pending" || home.status === "contingent") },
    { title: "Sold", records: homes.filter((home) => home.status === "sold") },
  ];

  return (
    <div className="mx-auto max-w-7xl px-6 py-8 lg:px-8 lg:py-16">
      <h1 className="font-serif text-4xl sm:text-5xl">{city || "Bay Area"} properties</h1>
      <div className="mt-5 flex flex-wrap gap-x-6 gap-y-3 text-sm font-medium text-[#745415]">
        <Link href="/signup" className="underline underline-offset-4">Get listing alerts</Link>
        <Link href="/contact?intent=sell" className="underline underline-offset-4">Request a home valuation</Link>
      </div>
      <form key={[city, year, role].join("-")} action="/listings" className="my-6 grid grid-cols-2 items-end gap-3 border-y border-neutral-200 py-4 sm:grid-cols-3 lg:grid-cols-[1fr_1fr_1fr_auto_auto]">
        {filters.map(({ name, label, options, placeholder }, i) => (
          <label className="min-w-0 text-sm font-medium first:col-span-2 sm:first:col-span-1" key={name}>
            {label}
            <select name={name} defaultValue={[city, year, role][i]} className="mt-1 block h-11 w-full border border-neutral-300 bg-white px-3 text-base font-normal">
              <option value="">{placeholder}</option>
              {options.map((value) => <option key={value}>{value}</option>)}
            </select>
          </label>
        ))}
        <button className="h-11 bg-[#193631] px-2 lg:px-7 text-sm font-medium text-white hover:bg-[#285248]" type="submit">Apply filters</button>
        <Link href="/listings" className="p-2.5 text-center text-sm underline underline-offset-4">Reset</Link>
      </form>
      {role && <p className="mb-6 text-sm text-neutral-600">Only transactions with a confirmed {role.toLowerCase()} role are shown.</p>}
      {homes.length === 0 && <p className="my-16">No properties match these filters. <Link className="underline" href="/listings">See all properties</Link></p>}
      {sections.map(({ title, records }) => records.length > 0 && (
        <section className="mb-16" key={title}>
          <h2 className="mb-7 font-serif text-3xl">{title} ({records.length})</h2>
          <PropertyGrid listings={records} />
        </section>
      ))}
    </div>
  );
}
