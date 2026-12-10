import Image from "next/image";
import { brokerage } from "@/lib/brokerage";

export default function BrokerageInfo() {
  return (
    <div className="flex flex-wrap items-center gap-5">
      <a href={brokerage.website} target="_blank" rel="noopener noreferrer">
        <Image
          src={brokerage.logo}
          alt={brokerage.name}
          width={104}
          height={118}
          className="h-auto w-[88px] object-contain"
        />
      </a>
      <div className="text-sm text-neutral-600">
        <p className="font-medium text-neutral-900">{brokerage.legalName}</p>
        <p className="mt-1">CA DRE #{brokerage.licenseNumber}</p>
        <address className="mt-2 not-italic leading-relaxed">
          {brokerage.address.streetAddress}
          <br />
          {brokerage.address.addressLocality}, {brokerage.address.addressRegion} {brokerage.address.postalCode}
        </address>
      </div>
    </div>
  );
}
