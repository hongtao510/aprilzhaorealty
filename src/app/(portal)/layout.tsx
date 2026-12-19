import SiteDocument, { siteMetadata } from "@/components/SiteDocument";
import type { Metadata } from "next";

export const metadata: Metadata = {
  ...siteMetadata,
  robots: { index: false, follow: false },
};

export default function PortalLayout({ children }: { children: React.ReactNode }) {
  return <SiteDocument>{children}</SiteDocument>;
}
