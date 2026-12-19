import HomePage from "@/components/public/Home";
import { pageMetadata } from "@/lib/site-metadata";

export const metadata = pageMetadata({
  title: "April Zhao | 旧金山湾区房地产经纪人",
  description: "浏览 April Zhao 在旧金山半岛的房源与近期成交，了解买卖案例、订阅房源或申请房屋估价。",
  path: "/",
  zh: true,
});

export default function Page() {
  return <HomePage zh />;
}
