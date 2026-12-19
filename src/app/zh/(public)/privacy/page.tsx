import PrivacyPage from "@/components/public/Privacy";
import { pageMetadata } from "@/lib/site-metadata";

export const metadata = pageMetadata({
  title: "隐私政策",
  description: "了解 April Zhao Realty 如何处理您的个人信息。",
  path: "/privacy",
  zh: true,
});

export default function Page() {
  return <PrivacyPage zh />;
}
