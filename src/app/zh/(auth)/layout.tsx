import type { Metadata } from "next";
import SiteDocument, { siteMetadata } from "@/components/SiteDocument";

export const metadata: Metadata = {
  ...siteMetadata,
  title: "April Zhao | 客户中心",
  description: "登录或创建账户，订阅湾区房源。",
  alternates: null,
  robots: { index: false, follow: false },
};

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return <SiteDocument zh>{children}</SiteDocument>;
}
