import SimilarHomes from "@/components/portal/SimilarHomes";
import { getListing } from "@/lib/data";

export default function Page() {
  const examples = ["29", "31", "35"].map(id => {
    const home = getListing(id)!;
    const [city, region] = home.city.split(", ");
    return {
      address: home.address, image: home.images[0], city, zip: region.slice(-5), property_type: home.propertyType!,
      beds: home.bedrooms, baths: home.bathrooms, sqft: home.sqft, year_built: home.yearBuilt ?? null,
      latitude: null, longitude: null, lot_sqft: null,
    };
  });
  return <SimilarHomes examples={examples} />;
}
