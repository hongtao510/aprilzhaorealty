import Link from "next/link";
import { ArrowRight } from "lucide-react";
import BrokerageInfo from "@/components/BrokerageInfo";

export default function AboutPage() {
  return (
    <div className="mx-auto max-w-6xl px-6 py-14 lg:py-24">
      <h1 className="font-serif text-5xl md:text-7xl">About April Zhao</h1>
      <div className="mt-10 grid items-start gap-12 border-t border-[#b58a35] pt-10 lg:grid-cols-[2fr_1fr] lg:gap-24">
        <div className="space-y-6 text-lg leading-8 text-neutral-700">
          <p>
            I&apos;ve lived in San Francisco and on the Peninsula for more than ten years.
            When clients ask what a home is worth, I start with the neighborhood and the
            properties that buyers are actually comparing.
          </p>
          <p>
            My Ph.D. in business taught me to question what&apos;s behind the numbers.
            Two homes on the same street can have similar square footage and very different
            floor plans, light or renovation needs. Those differences matter when you decide
            how much to offer or where to set a list price.
          </p>
          <p>
            In Belmont, I represented the buyers of <Link href="/listings/26" className="underline underline-offset-4">2741 Waltham Cross St in 2023</Link>.
            Three years later, I represented the sellers in the <Link href="/listings/29" className="underline underline-offset-4">2026 sale</Link>.
          </p>
          <Link href="/listings" className="inline-flex items-center gap-3 text-base font-medium text-[#745415] hover:underline">
            Explore my transactions <ArrowRight size={18} />
          </Link>
        </div>
        <aside>
          <h2 className="font-serif text-3xl">April Zhao</h2>
          <p className="my-4 text-sm text-neutral-600">California DRE #02157957</p>
          <BrokerageInfo />
          <Link href="/contact" className="mt-8 inline-block bg-[#193631] px-6 py-4 text-sm font-medium text-white hover:bg-[#285248]">
            Contact April
          </Link>
        </aside>
      </div>
    </div>
  );
}
