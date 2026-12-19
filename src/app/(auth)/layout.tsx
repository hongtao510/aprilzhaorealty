import type { Metadata } from "next";
import SiteDocument, { siteMetadata } from "@/components/SiteDocument";

export const metadata: Metadata = {
  ...siteMetadata,
  robots: { index: false, follow: false },
};

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return <SiteDocument>{children}</SiteDocument>;
}
