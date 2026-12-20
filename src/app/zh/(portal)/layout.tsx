import SiteDocument from "@/components/SiteDocument";

export const metadata = { title: "客户中心 | April Zhao", robots: { index: false, follow: false } };

export default function Layout({ children }: { children: React.ReactNode }) {
  return <SiteDocument zh>{children}</SiteDocument>;
}
