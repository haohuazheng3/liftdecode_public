"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { gpcEnabled, loadFlowGlance, readConsent, writeConsent, writeCookie } from "./Analytics";

/*
 * Region-aware analytics consent. In the EU/EEA, UK and Switzerland — or anywhere /api/geo cannot
 * place the visitor — FlowGlance waits for "Accept" in this banner. Everywhere else there is no
 * banner: FlowGlance loads by default, and the footer's "Do not track me" (or a browser sending
 * Global Privacy Control) turns it off. A choice already made in ld_consent always wins.
 */

/** Where /api/geo placed the visitor, kept 180 days so the lookup runs once per browser. */
const REGION_COOKIE = "ld_region";
type Region = "notice" | "optin";

function readRegion(): Region | null {
  const m = document.cookie.match(/(?:^|;\s*)ld_region=(notice|optin)(?:;|$)/);
  return m ? (m[1] as Region) : null;
}

async function lookupRegion(): Promise<Region> {
  const known = readRegion();
  if (known) return known;
  try {
    const r = await fetch("/api/geo");
    if (!r.ok) throw new Error(`geo ${r.status}`);
    const g = (await r.json()) as { consentRequired?: boolean; country?: string | null };
    const region: Region = g.consentRequired === false ? "notice" : "optin";
    // remember only a placed visitor: an unknown location retries on the next visit
    if (g.country) writeCookie(REGION_COOKIE, region);
    return region;
  } catch (e) {
    // unknown location: ask, the conservative choice (not remembered, so the next visit retries)
    console.warn("[consent] geo lookup failed; asking for opt-in", e);
    return "optin";
  }
}

export function CookieConsent() {
  // Closed on the server and during hydration; opens only after the region lookup says so.
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (readConsent() !== null) return; // "all" is loaded by <Analytics/>; "essential" loads nothing
    let cancelled = false;
    void lookupRegion().then((region) => {
      if (cancelled) return;
      if (region === "optin") setOpen(true);
      else if (!gpcEnabled()) loadFlowGlance();
    });
    return () => {
      cancelled = true;
    };
  }, []);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-live="polite"
      aria-label="Cookie choices"
      className="fixed inset-x-3 bottom-3 z-50 sm:inset-x-auto sm:right-5 sm:bottom-5 sm:max-w-md animate-rise no-print"
      style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
    >
      <div className="slab p-4 sm:p-5">
        <p className="text-sm text-ink-2 leading-relaxed">
          We use cookies for sign-in and payments (essential), and FlowGlance analytics to see how the diagnostic is
          used — including text you type into forms. Details in our{" "}
          <Link href="/privacy" className="text-signal underline underline-offset-2">
            privacy policy
          </Link>
          .
        </p>
        <div className="mt-3 flex gap-2">
          <button
            type="button"
            className="btn btn-primary btn-sm flex-1"
            onClick={() => {
              writeConsent("all");
              setOpen(false);
              loadFlowGlance(); // opt-in: the snippet starts now, not before
            }}
          >
            Accept
          </button>
          <button
            type="button"
            className="btn btn-ghost btn-sm flex-1"
            onClick={() => {
              // nothing was loaded while the choice was open, so there is nothing to stop
              writeConsent("essential");
              setOpen(false);
            }}
          >
            Essential only
          </button>
        </div>
      </div>
    </div>
  );
}
