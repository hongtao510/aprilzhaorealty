import Link from "@/components/LocalLink";
import { translator } from "@/lib/language";
import { ArrowRight } from "lucide-react";
import BrokerageInfo from "@/components/BrokerageInfo";

export default function AboutPage({ zh = false }: { zh?: boolean }) {
  const t = translator(zh);
  return (
    <div className="mx-auto max-w-6xl px-6 py-14 lg:py-24">
      <h1 className="font-serif text-5xl md:text-7xl">{t("About April Zhao", "关于 April Zhao")}</h1>
      <div className="mt-10 grid items-start gap-12 border-t border-[#b58a35] pt-10 lg:grid-cols-[2fr_1fr] lg:gap-24">
        <div className="space-y-6 text-lg leading-8 text-neutral-700">
          {zh ? <>
            <p>我在旧金山和半岛生活了十多年。客户问起一套房值多少钱时，我通常先了解周边社区，再看看买家还会考虑哪些房子。</p>
            <p>商学博士的研究训练让我习惯追问数字背后的原因。同一条街上，两套面积相近的房子，户型、采光和翻修需求都可能差别很大。无论是买房出价，还是卖房定价，这些差别都值得仔细衡量。</p>
            <p>2023 年，我代表买家购入 Belmont 的 <Link href="/listings/26" className="underline underline-offset-4">2741 Waltham Cross St</Link>。三年后，我又代表卖家完成了这套房的<Link href="/listings/29" className="underline underline-offset-4">第二次交易</Link>。</p>
          </> : <>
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
          </>}
          <Link href="/listings" className="inline-flex items-center gap-3 text-base font-medium text-[#745415] hover:underline">
            {t("Explore my transactions", "查看我的成交记录")} <ArrowRight size={18} />
          </Link>
        </div>
        <aside>
          <h2 className="font-serif text-3xl">April Zhao</h2>
          <p className="my-4 text-sm text-neutral-600">{t("California DRE #02157957", "加州房地产执照 #02157957")}</p>
          <BrokerageInfo />
          <Link href="/contact" className="mt-8 inline-block bg-[#193631] px-6 py-4 text-sm font-medium text-white hover:bg-[#285248]">
            {t("Contact April", "联系 April")}
          </Link>
        </aside>
      </div>
    </div>
  );
}
