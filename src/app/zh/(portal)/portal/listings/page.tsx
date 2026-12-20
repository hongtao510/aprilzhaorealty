import { MatchingListings } from "@/app/(portal)/portal/listings/MatchingListings";

export default function Page({ searchParams }: { searchParams: Promise<{ sort?: string; welcome?: string }> }) {
  return <MatchingListings zh searchParams={searchParams} />;
}
