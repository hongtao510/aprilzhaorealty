import Image from "next/image";
import Link from "next/link";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import FeaturedHomes from "@/components/FeaturedHomes";
import PropertyGrid from "@/components/PropertyGrid";
import { cityName, formatPrice, getListing, getListings } from "@/lib/data";

function BelmontStory() {
  const purchase = getListing("26");
  const sale = getListing("29");
  if (!purchase || !sale) return null;

  return (
    <section className="bg-[#193631] text-white">
      <div className="mx-auto grid max-w-7xl items-center gap-10 px-6 py-14 md:grid-cols-2 lg:gap-20 lg:px-8 lg:py-24">
        <Link className="relative block aspect-[4/3]" href={`/listings/${sale.id}`}>
          <Image src={sale.images[0]} fill sizes="(max-width: 767px) 100vw, 560px" className="object-cover" alt={sale.address} />
        </Link>
        <div>
          <p className="text-xs font-medium uppercase text-[#efc568]">A Belmont home, bought and sold</p>
          <h2 className="mt-4 font-serif text-3xl md:text-4xl">{sale.address}</h2>
          <p className="my-6 leading-7 text-white/85">
            In 2023, I represented the buyers of this Hallmark home. When it came back on the market in 2026,
            I represented the sellers. Listed at $3,888,000, the home went pending in eight days and closed at {formatPrice(sale.price)}.
          </p>
          {[purchase, sale].map((home) => (
            <Link key={home.id} href={`/listings/${home.id}`} className="flex items-center justify-between gap-3 border-t border-white/25 py-4 hover:text-[#efc568]">
              <span className="text-sm">{home.soldDate}<span className="block text-xs text-white/75">{home.represented} represented</span></span>
              <span className="flex items-center gap-3 font-serif text-xl">{formatPrice(home.price)} <ArrowUpRight size={18} /></span>
            </Link>
          ))}
          <Link className="mt-6 inline-flex items-center gap-3 text-[#efc568] hover:underline" href="/contact?intent=sell">
            What could my home sell for? <ArrowRight size={18} />
          </Link>
        </div>
      </div>
    </section>
  );
}

export default function HomePage() {
  const homes = getListings();
  const active = homes.filter((home) => home.status === "active");
  const underContract = homes.filter((home) => home.status === "pending" || home.status === "contingent");
  const sold = homes.filter((home) => home.status === "sold");
  const slides = [...active, ...underContract, ...sold]
    .filter((home) => home.images[0])
    .slice(0, 8)
    .map((home) => ({
      id: home.id,
      address: home.address,
      city: cityName(home),
      status: home.status,
      image: home.images[0],
    }));
  const cities = [...new Set(sold.map(cityName))].map((city) => ({
    city,
    count: sold.filter((home) => cityName(home) === city).length,
  })).sort((a, b) => b.count - a.count);

  return (
    <>
      <FeaturedHomes slides={slides} />
      <nav aria-label="Sales by city" className="border-b border-neutral-200">
        <div className="mx-auto grid max-w-7xl grid-cols-2 gap-y-6 px-4 py-7 sm:grid-cols-4 sm:py-10">
          {[{ city: "", count: sold.length }, ...cities.slice(0, 3)].map(({ city, count }) => (
            <Link
              key={city}
              href={{ pathname: "/listings", query: city ? { city } : {} }}
              className="group flex flex-col items-center gap-2 border-neutral-200 even:border-l sm:not-first:border-l"
            >
              <span className="font-serif text-3xl text-[#193631] sm:text-4xl">{count}</span>
              <span className="flex items-center gap-1 text-xs text-neutral-700 group-hover:underline sm:text-sm">
                {city ? city + " sales" : "Total sales shown"} <ArrowUpRight size={14} className="text-[#926b15]" />
              </span>
            </Link>
          ))}
        </div>
      </nav>

      <div className="mx-auto max-w-7xl space-y-16 px-6 py-14 lg:px-8 lg:py-20">
        {[
          { title: "For sale", records: active },
          { title: "Under contract", records: underContract },
          { title: "Recent sales", records: sold },
        ].map(({ title, records }) => records.length > 0 && (
          <section key={title}>
            <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
              <h2 className="font-serif text-4xl md:text-5xl">{title}</h2>
              <Link className="inline-flex items-center gap-3 text-sm font-medium hover:underline" href="/listings">
                All properties <ArrowRight size={18} />
              </Link>
            </div>
            <PropertyGrid listings={records.slice(0, 3)} />
          </section>
        ))}
      </div>

      <BelmontStory />

      <section className="mx-auto grid max-w-7xl gap-10 px-6 py-16 md:grid-cols-2 lg:gap-24 lg:px-8 lg:py-24">
        <div>
          <p className="mb-4 text-xs font-medium uppercase text-[#825d0e]">About April</p>
          <h2 className="font-serif text-3xl md:text-4xl">At home on the Peninsula</h2>
          <p className="my-5 leading-7 text-neutral-600">
            I&apos;ve lived in San Francisco and on the Peninsula for over a decade. My Ph.D. in business
            shapes how I compare sales and explain what makes one home worth more than another.
          </p>
          <Link className="inline-flex items-center gap-3 font-medium hover:underline" href="/about">
            More about April <ArrowRight size={18} />
          </Link>
        </div>
        <div>
          <p className="mb-4 text-xs font-medium uppercase text-[#825d0e]">For buyers</p>
          <h2 className="font-serif text-3xl md:text-4xl">Looking for your next home?</h2>
          <p className="my-5 leading-7 text-neutral-600">
            Get daily listings for the Bay Area cities you choose, or tell me what you have in mind.
          </p>
          <div className="flex flex-wrap items-center gap-6 text-sm font-medium">
            <Link className="bg-[#193631] px-5 py-4 text-white hover:bg-[#285248]" href="/signup">Get listing alerts</Link>
            <Link className="inline-flex items-center gap-3 hover:underline" href="/contact">Contact April <ArrowRight size={18} /></Link>
          </div>
        </div>
      </section>
    </>
  );
}
