import ContactPage from "@/components/public/Contact";
import { pageMetadata } from "@/lib/site-metadata";

export const metadata = pageMetadata({
  title: "联系 April Zhao",
  description: "向 April 咨询湾区购房、售房或房屋估价。",
  path: "/contact",
  zh: true,
});

export default function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  return <ContactPage searchParams={searchParams} zh />;
}
