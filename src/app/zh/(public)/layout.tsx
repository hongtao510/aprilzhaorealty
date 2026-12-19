import SiteDocument, { siteMetadata } from "@/components/SiteDocument";
import { Header, Footer, ScrollToTop } from "@/components/ClientLayout";

export const metadata = siteMetadata;

export default function PublicLayout({ children }: { children: React.ReactNode }) {
  return (
    <SiteDocument zh>
      <Header />
      <main className="flex-1 pt-20">{children}</main>
      <Footer />
      <ScrollToTop />
    </SiteDocument>
  );
}
