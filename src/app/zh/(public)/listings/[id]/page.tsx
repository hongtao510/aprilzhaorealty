import ListingPage, { listingMetadata } from "@/components/public/Listing";

export { generateStaticParams } from "@/components/public/Listing";

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props) {
  return listingMetadata((await params).id, true);
}

export default async function Page({ params }: Props) {
  return <ListingPage id={(await params).id} zh />;
}
