import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { formatPrice } from "@/lib/data";
import type { Listing } from "@/lib/types";

export default function PropertyGrid({ listings }: { listings: Listing[] }) {
  return (
    <ul className="grid gap-x-7 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
      {listings.map((home) => (
        <li key={home.id}>
          <Link href={`/listings/${home.id}`} className="group block">
            <div className="relative aspect-[3/2] overflow-hidden bg-neutral-100">
              {home.images[0] && (
                <Image
                  src={home.images[0]}
                  alt={home.address}
                  fill
                  sizes="(max-width: 639px) 100vw, (max-width: 1023px) 50vw, 400px"
                  className="object-cover motion-safe:transition-transform motion-safe:duration-500 group-hover:scale-105"
                />
              )}
              <span className="absolute top-4 left-4 bg-white px-3 py-1.5 text-xs font-medium uppercase">
                {home.status === "active" ? "For sale" : home.status}
              </span>
            </div>
            <div className="mt-5 flex items-center justify-between gap-2">
              <p className="font-serif text-3xl">{formatPrice(home.price)}</p>
              <ArrowUpRight size={22} className="text-[#926b15] transition-transform group-hover:translate-x-1" />
            </div>
            <h3 className="mt-3 text-lg font-medium">{home.address}</h3>
            <p className="text-sm text-neutral-600">{home.city}</p>
            <p className="my-4 text-sm">
              {home.bedrooms} beds &middot; {home.bathrooms} baths &middot; {home.sqft.toLocaleString("en-US")} sq ft
            </p>
            <div className="flex flex-wrap justify-between gap-2 border-t border-neutral-200 pt-3 text-sm text-neutral-600">
              {home.soldDate && <span>{home.soldDate}</span>}
              {home.represented && <span className="text-[#745415]">{home.represented} represented</span>}
            </div>
          </Link>
        </li>
      ))}
    </ul>
  );
}
