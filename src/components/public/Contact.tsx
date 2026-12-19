import { saleDate } from "@/lib/language";
import ContactForm from "@/components/ContactForm";
import { getListing } from "@/lib/data";

export default async function ContactPage({
  searchParams,
  zh = false,
}: {
  zh?: boolean;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  if (params.intent === "sell") return <ContactForm key="sell" intent="sell" />;

  const listing = typeof params.listing === "string" ? getListing(params.listing) : undefined;
  if (!listing) return <ContactForm key="general" intent="general" />;

  return (
    <ContactForm
      key={listing.id}
      intent={listing.status === "sold" ? "similar" : "property"}
      property={`${listing.address}, ${listing.city}${listing.soldDate ? " (" + saleDate(listing.soldDate, zh) + ")" : ""}`}
    />
  );
}
