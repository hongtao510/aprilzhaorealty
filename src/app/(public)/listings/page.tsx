import ListingsPage from "@/components/public/Listings";

export default function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  return <ListingsPage searchParams={searchParams} />;
}
