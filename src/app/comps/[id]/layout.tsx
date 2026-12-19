import SiteDocument, { siteMetadata } from "@/components/SiteDocument";
import type { Metadata } from "next";

export const metadata: Metadata = {
  ...siteMetadata,
  robots: { index: false, follow: false },
};

export default function CompsLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <SiteDocument>
      <div className="min-h-screen bg-white">
        <div className="max-w-6xl mx-auto p-8">{children}</div>
      </div>
    </SiteDocument>
  );
}
