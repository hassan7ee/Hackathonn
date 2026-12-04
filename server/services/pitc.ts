import type { ReferenceLookup } from "../../shared/types.ts";

export const PITC_BILL_PORTAL = "https://bill.pitc.com.pk/";

export function lookupReference(referenceNumber: string): ReferenceLookup {
  const reference = referenceNumber.trim();
  return {
    retrieved: false,
    referenceNumber: reference,
    portalUrl: PITC_BILL_PORTAL,
    message: "Authorized automatic retrieval is not available. Open the official bill portal, then paste or upload the bill here.",
  };
}
