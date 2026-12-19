export interface Listing {
  id: string;
  address: string;
  city: string;
  price: number;
  bedrooms: number;
  bathrooms: number;
  sqft: number;
  status: "active" | "contingent" | "sold" | "pending";
  represented?: "Buyer" | "Seller";
  images: string[];
  description: string;
  yearBuilt?: number;
  soldDate?: string;
  propertyType?: string;
  mlsLink?: string;
  mlsNumber?: string;
  brokerage?: string;
  videoLink?: string;
  zillowLink?: string;
  hoaFees?: number;
  garage?: string;
  heating?: string;
  cooling?: string;
  features?: string[];
  appliances?: string[];
  schools?: {
    elementary?: string;
    highSchool?: string;
  };
}

export interface Comment {
  id: string;
  listingId: string;
  author: string;
  content: string;
  createdAt: string;
}

export interface Testimonial {
  id: string;
  name: string;
  email?: string;
  rating: number;
  content: string;
  createdAt: string;
}

export interface Profile {
  id: string;
  email: string;
  full_name: string;
  phone: string | null;
  role: "admin" | "client";
  created_at: string;
  updated_at: string;
}

export interface Material {
  id: string;
  client_id: string;
  file_name: string;
  file_path: string;
  file_size: number;
  file_type: string;
  description: string | null;
  created_at: string;
  updated_at: string;
}

export interface Message {
  id: string;
  client_id: string;
  sender_id: string;
  content: string;
  is_read: boolean;
  created_at: string;
  updated_at: string;
}

export interface SavedHome {
  id: string;
  client_id: string;
  url: string;
  title: string | null;
  image_url: string | null;
  address: string | null;
  price: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface SavedHomePreview {
  title: string | null;
  image_url: string | null;
  address: string | null;
  price: string | null;
}

export interface CandidateHome {
  id: string;
  url: string;
  title: string | null;
  image_url: string | null;
  address: string | null;
  price: string | null;
  price_numeric: number | null;
  beds: number | null;
  baths: number | null;
  sqft: number | null;
  lot_sqft: number | null;
  year_built: number | null;
  property_type: string | null;
  latitude: number | null;
  longitude: number | null;
  valuation: number | null;
  valuation_low: number | null;
  valuation_high: number | null;
  status: "new" | "saved" | "sent" | "dismissed";
  source: "redfin" | "manual";
  search_criteria_id: string | null;
  sent_to_client_id: string | null;
  sent_at: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface SearchCriteria {
  id: string;
  label: string;
  region_id: string;
  region_type: number;
  min_price: number | null;
  max_price: number | null;
  property_types: string[] | null;
  min_beds: number | null;
  min_baths: number | null;
  is_active: boolean;
}

export interface CompHome {
  address: string;
  sold_price: number;
  sold_date: string;
  sqft: number;
  beds: number;
  baths: number;
  lot_sqft: number;
  similarity_score: number;
  price_per_sqft: number;
  reason: string;
  redfin_url?: string;
  distance_miles?: number;
}

/** Raw comp data scraped from Redfin before model analysis */
export interface RawComp {
  address: string;
  zip_code?: string | null;
  sold_price: number;
  sold_date: string;       // YYYY-MM-DD
  sqft: number;
  beds: number;
  baths: number;
  lot_sqft: number | null; // may not be available from search results
  redfin_url: string;
  latitude?: number | null;
  longitude?: number | null;
  property_type?: string | null;
  year_built?: number | null;
  city?: string | null;
  // Enriched from per-property page scrape (1C/1D)
  neighborhood?: string | null;
  elementary_school_rating?: number | null;
  renovation_tier?: 0 | 1 | 2 | 3 | 4 | null;
}

/** Comp after deterministic similarity + recency scoring (1A pipeline). */
export interface ScoredComp extends RawComp {
  size_score: number;
  bedbath_score: number;
  lot_score: number;        // 0 if subject lot unknown (weight redistributed)
  era_score: number;        // year-built similarity (condition proxy); 1.0 if either side missing
  distance_miles: number;   // haversine; 0 if either side missing geo
  distance_known: boolean;  // false when either subject or comp coordinates are missing
  distance_score: number;
  tier_score: number;       // 1.0 (neutral) if insufficient data
  neighborhood_score: number; // 1.0 same, 0.5 differ, 1.0 if either null
  city_score: number;       // 1.0 same (or adjacent allowlist), 0.5 differ, 1.0 if either null
  location_score: number;   // weighted blend of distance + tier + neighborhood + city
  school_score: number;     // 1.0 if either side missing rating
  renovation_score: number; // 1.0 if either side missing tier
  similarity: number;       // 0..1, sum of weighted criteria
  recency: number;          // 0..1, exp decay
  total_score: number;      // similarity * recency
  price_per_sqft: number;
}

/** Result from the scraping pipeline */
export interface ScrapeResult {
  comps: RawComp[];
  source: "redfin-api" | "playwright" | "model-knowledge";
}

export interface CompsEstimate {
  weighted_price_per_sqft: number;
  /** $/sqft after applying the latest same-ZIP transaction signal. */
  current_price_per_sqft?: number;
  comp_based: number;
  trend_adjusted: number;
  market_temperature: "hot" | "warm" | "cool";
  trend_adjustment_pct: number;
  /** Evidence behind the deterministic price calculation. Optional for cached legacy reports. */
  pricing_methodology?: {
    version: number;
    baseline_source: "nearby_0_5_miles" | "recent_zip_14_days" | "selected_comps";
    nearby_radius_miles: number;
    nearby_lookback_days: number;
    nearby_transaction_count: number;
    nearby_price_per_sqft: number | null;
    recent_zip: string | null;
    recent_zip_lookback_days: number;
    recent_zip_transaction_count: number;
    recent_zip_price_per_sqft: number | null;
    recent_zip_weight_pct: number;
    fallback_reason: string | null;
  };
  range: {
    most_likely: [number, number];
    likely: [number, number];
    possible: [number, number];
    unlikely_below: number;
    unlikely_above: number;
  };
}

export interface CompsMarketSignals {
  sale_to_list_ratio: string;
  days_on_market: number;
  yoy_change: string;
  mom_change: string;
}

export interface CompHomeWithGeo extends CompHome {
  zip_code?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  city?: string | null;
  total_score?: number;
  // Optional richer signals — populated when the per-property enrichment ran
  year_built?: number | null;
  neighborhood?: string | null;
  elementary_school_rating?: number | null;
  renovation_tier?: 0 | 1 | 2 | 3 | 4 | null;
}

export interface CompsResult {
  comps: CompHome[];
  /** All candidate comps surfaced to the UI for manual map-picking. Larger pool than `comps`. */
  candidates?: CompHomeWithGeo[];
  subject: {
    address: string;
    sqft: number;
    beds: number;
    baths: number;
    lot_sqft: number;
    latitude?: number | null;
    longitude?: number | null;
    city?: string | null;
  };
  estimate: CompsEstimate;
  market_signals: CompsMarketSignals;
  reasoning: string;
}

export interface CandidateComp {
  id: string;
  candidate_home_id: string;
  comps: CompsResult;
  price_estimate: number | null;
  price_range_low: number | null;
  price_range_high: number | null;
  market_temperature: "hot" | "warm" | "cool" | null;
  reasoning: string | null;
  raw_response: string | null;
  created_at: string;
}
