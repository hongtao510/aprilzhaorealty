import ContactPage from "@/components/public/Contact";

export default function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  return <ContactPage searchParams={searchParams} />;
}
