import { pageMetadata } from "@/lib/site-metadata";

export const metadata = pageMetadata({
  title: "Share Feedback",
  description:
    "Send April Zhao private feedback about your experience buying or selling a home.",
  path: "/testimonials",
});

export default function TestimonialsLayout({ children }: { children: React.ReactNode }) {
  return children;
}
