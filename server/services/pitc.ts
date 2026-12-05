import type { ReferenceLookup } from "../../shared/types.ts";

export const PITC_BILL_PORTAL = "https://bill.pitc.com.pk/";

export function lookupReference(referenceNumber: string): ReferenceLookup {
  const reference = referenceNumber.trim();
  return {
    retrieved: false,
    referenceNumber: reference,
    portalUrl: PITC_BILL_PORTAL,
    message: "HaqGuard does not retrieve bill data by reference number. Open the official portal, download your bill, then upload it or paste its text here.",
  };
}
