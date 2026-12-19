import FeedbackPage from "@/components/public/Feedback";
import { pageMetadata } from "@/lib/site-metadata";

export const metadata = pageMetadata({
  title: "客户反馈",
  description: "向 April Zhao 私下分享您的购房或卖房体验。",
  path: "/testimonials",
  zh: true,
});

export default function Page() {
  return <FeedbackPage />;
}
