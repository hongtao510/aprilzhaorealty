import ListingsPage from "@/components/public/Listings";
import { pageMetadata } from "@/lib/site-metadata";

export const metadata = pageMetadata({
  title: "湾区房源与成交",
  description: "查看 April Zhao 在湾区的在售房源与近期成交，按城市、年份和代理角色筛选。",
  path: "/listings",
  zh: true,
});

export default function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  return <ListingsPage searchParams={searchParams} zh />;
}
