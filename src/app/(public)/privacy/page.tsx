import PrivacyPage from "@/components/public/Privacy";
import { pageMetadata } from "@/lib/site-metadata";

export const metadata = pageMetadata({
  title: "Privacy Policy",
  description: "How April Zhao Realty handles your information.",
  path: "/privacy",
});

export default function Page() {
  return <PrivacyPage />;
}
