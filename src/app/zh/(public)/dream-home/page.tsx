import { pageMetadata } from "@/lib/site-metadata";

export const metadata = pageMetadata({
  title: "寻找理想房屋",
  description: "输入喜欢的房屋地址，在湾区在售房源中查找最相似的十套房屋。",
  path: "/dream-home",
  zh: true,
});

export { default } from "@/app/(portal)/portal/similar/page";
