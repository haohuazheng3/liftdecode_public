export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** EU + EEA + UK + Switzerland: FlowGlance needs opt-in consent there. */
const OPT_IN = new Set([
  "AT", "BE", "BG", "HR", "CY", "CZ", "DK", "EE", "FI", "FR", "DE", "GR", "HU", "IE", "IT", "LV", "LT", "LU", "MT", "NL",
  "PL", "PT", "RO", "SK", "SI", "ES", "SE", "IS", "LI", "NO", "GB", "CH",
]);

/**
 * Where the visitor is, for the analytics consent decision in src/components/CookieConsent.tsx.
 * Vercel sets `x-vercel-ip-country` on every request (a client cannot override it). An unknown
 * location (local dev, privacy relays) counts as opt-in: the conservative default.
 */
export async function GET(req: Request) {
  const country = req.headers.get("x-vercel-ip-country")?.toUpperCase() ?? "";
  const consentRequired = !country || OPT_IN.has(country);
  return Response.json(
    { consentRequired, country: country || null },
    // per browser only, never at the CDN: the answer depends on the visitor's IP
    { headers: { "Cache-Control": "private, max-age=86400" } },
  );
}
