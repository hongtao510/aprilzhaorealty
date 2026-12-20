import SiteDocument from "@/components/SiteDocument";

export const metadata = {
  title: "邮箱确认 | April Zhao",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return <SiteDocument zh privatePage>{children}</SiteDocument>;
}
