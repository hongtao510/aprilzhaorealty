import type { Metadata } from "next";
import { Inter, Playfair_Display } from "next/font/google";
import { Analytics } from "@vercel/analytics/next";
import { AgentStructuredData } from "@/components/StructuredData";
import { GoogleAnalytics } from "@/components/GoogleAnalytics";
import { AuthProvider } from "@/components/auth/AuthProvider";
import VisitTracker from "@/components/VisitTracker";
import { brokerage } from "@/lib/brokerage";
import "@/app/globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
});

const playfair = Playfair_Display({
  subsets: ["latin"],
  variable: "--font-playfair",
});

export const siteMetadata: Metadata = {
  metadataBase: new URL("https://aprilzhaohome.com"),
  title: {
    default: "April Zhao | Bay Area Real Estate Agent",
    template: "%s | April Zhao Realty",
  },
  description:
    "Explore April Zhao's listings and recent sales in Belmont, San Mateo and across the San Francisco Peninsula. Request a home valuation or find your next home.",
  keywords: [
    "Bay Area real estate",
    "San Jose realtor",
    "San Mateo homes for sale",
    "Belmont real estate agent",
    "Redwood City houses",
    "San Carlos real estate",
    "Palo Alto homes",
    "Silicon Valley realtor",
    "buy home Bay Area",
    "sell home Bay Area",
    "April Zhao realtor",
    brokerage.name,
  ],
  authors: [{ name: "April Zhao" }],
  creator: "April Zhao Realty",
  publisher: "April Zhao Realty",
  formatDetection: {
    email: false,
    address: false,
    telephone: false,
  },
  openGraph: {
    type: "website",
    locale: "en_US",
    url: "https://aprilzhaohome.com",
    siteName: "April Zhao Realty",
    title: "April Zhao | Bay Area Real Estate Agent",
    description:
      "Explore April Zhao's listings and recent sales in Belmont, San Mateo and across the San Francisco Peninsula.",
    images: [
      {
        url: "/images/neighborhoods/belmont.jpg",
        width: 1200,
        height: 630,
        alt: "April Zhao - Bay Area Real Estate Agent",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "April Zhao | Bay Area Real Estate Agent",
    description:
      "Your trusted real estate partner in the San Francisco Bay Area. Expert guidance for buying and selling homes.",
    images: ["/images/neighborhoods/belmont.jpg"],
    creator: "@aprilzhaohome",
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-video-preview": -1,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
  verification: {
    // Add your Google Search Console verification code here
    // google: "your-google-verification-code",
  },
  alternates: {
    canonical: "https://aprilzhaohome.com",
    languages: { en: "/", "zh-Hans": "/zh", "x-default": "/" },
  },
};

export default function SiteDocument({
  zh = false,
  privatePage = false,
  children,
}: Readonly<{
  children: React.ReactNode;
  zh?: boolean;
  privatePage?: boolean;
}>) {
  return (
    <html lang={zh ? "zh-Hans" : "en"}>
      <body
        className={`${inter.variable} ${playfair.variable} font-sans antialiased min-h-screen flex flex-col bg-white`}
      >
        <meta name="theme-color" content="#d4a012" />
        {privatePage ? children : <>
          <AgentStructuredData />
          <GoogleAnalytics />
          <AuthProvider><VisitTracker />{children}</AuthProvider>
          <Analytics />
        </>}
      </body>
    </html>
  );
}
