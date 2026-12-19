import AboutPage from "@/components/public/About";
import { pageMetadata } from "@/lib/site-metadata";

export const metadata = pageMetadata({
  title: "关于 April Zhao",
  description: "了解 April Zhao 的专业背景和旧金山半岛房产买卖经验。",
  path: "/about",
  zh: true,
});

export default function Page() {
  return <AboutPage zh />;
}
