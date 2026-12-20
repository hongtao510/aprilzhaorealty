import { MatchingListings } from "./MatchingListings";

export default function Page({ searchParams }: { searchParams: Promise<{ sort?: string; welcome?: string }> }) {
  return <MatchingListings searchParams={searchParams} />;
}
