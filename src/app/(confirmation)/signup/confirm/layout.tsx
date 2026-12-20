import SiteDocument from "@/components/SiteDocument";

export const metadata = {
  title: "Email confirmation | April Zhao",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return <SiteDocument privatePage>{children}</SiteDocument>;
}
