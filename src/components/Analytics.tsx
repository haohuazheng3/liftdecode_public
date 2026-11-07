"use client";

import { useEffect, useState } from "react";
import { useUser } from "@clerk/nextjs";

declare global {
  interface Window {
    fw?: (...args: unknown[]) => void;
  }
}

const SITE = process.env.NEXT_PUBLIC_FLOWGLANCE_SITE;
export const CONSENT_COOKIE = "ld_consent";
/** Fired on window once the snippet has been injected, so identify() can run without a reload. */
const LOADED_EVENT = "ld:analytics-loaded";

export function readConsent(): "all" | "essential" | null {
  if (typeof document === "undefined") return null;
  const m = document.cookie.match(/(?:^|;\s*)ld_consent=([^;]+)/);
  if (!m) return null;
  return m[1] === "essential" ? "essential" : "all";
}

/** First-party cookie for 180 days (Secure on https only, so local http dev still works). */
export function writeCookie(name: string, value: string) {
  const secure = location.protocol === "https:" ? "; Secure" : "";
  document.cookie = `${name}=${value}; Path=/; Max-Age=${180 * 24 * 3600}; SameSite=Lax${secure}`;
}

export function writeConsent(value: "all" | "essential") {
  writeCookie(CONSENT_COOKIE, value);
}

/** The visitor turned analytics off (banner "Essential only" or the footer "Do not track me"). */
export function analyticsDeclined(): boolean {
  return readConsent() === "essential";
}

/** The browser sends Global Privacy Control: treated as an opt-out wherever analytics would load by default. */
export function gpcEnabled(): boolean {
  return typeof navigator !== "undefined" && (navigator as Navigator & { globalPrivacyControl?: boolean }).globalPrivacyControl === true;
}

/**
 * Turn analytics off from now on. FlowGlance cannot be unloaded from a running page, so if it
 * is already running the page reloads and the reloaded page runs without it.
 */
export function declineAnalytics() {
  writeConsent("essential");
  if (SITE && document.querySelector('script[data-site="' + SITE + '"]')) window.location.reload();
}

/** Fire a FlowGlance business event (no-op when the snippet is not loaded or analytics were declined). */
export function track(name: string, props?: Record<string, unknown>) {
  if (typeof window === "undefined" || analyticsDeclined()) return;
  try {
    window.fw?.("event", name, props ?? {});
  } catch (e) {
    console.warn("[analytics] event failed", e);
  }
}

/**
 * Inject the FlowGlance snippet once. Called when analytics are allowed: after "Accept" in the
 * EU/EEA, UK and Switzerland (opt-in), or by default everywhere else unless the visitor opted out
 * (CookieConsent decides; the privacy policy describes both).
 */
export function loadFlowGlance(): void {
  if (!SITE || typeof document === "undefined") return;
  if (document.querySelector('script[data-site="' + SITE + '"]')) return;
  const s = document.createElement("script");
  s.defer = true;
  s.src = "https://flowglance.com/fw.js";
  s.setAttribute("data-site", SITE);
  document.head.appendChild(s);
  window.dispatchEvent(new Event(LOADED_EVENT));
}

/**
 * Loads FlowGlance for visitors who accepted it (CookieConsent handles the regions where it runs
 * by default), and identifies signed-in users so the owner's own traffic can be filtered out of
 * the numbers.
 */
export function Analytics() {
  const { user, isLoaded } = useUser();
  const [loads, setLoads] = useState(0);

  useEffect(() => {
    const onLoaded = () => setLoads((n) => n + 1);
    window.addEventListener(LOADED_EVENT, onLoaded);
    if (readConsent() === "all") loadFlowGlance();
    return () => window.removeEventListener(LOADED_EVENT, onLoaded);
  }, []);

  // re-runs when the banner's "Accept" injects the snippet mid-session (`loads`)
  useEffect(() => {
    if (!isLoaded || !user) return;
    const email = user.primaryEmailAddress?.emailAddress;
    let tries = 0;
    const timer = setInterval(() => {
      tries += 1;
      if (window.fw) {
        try {
          window.fw("identify", { userRef: user.id, email });
        } catch (e) {
          console.warn("[analytics] identify failed", e);
        }
        clearInterval(timer);
      } else if (tries > 40) {
        clearInterval(timer);
      }
    }, 250);
    return () => clearInterval(timer);
  }, [isLoaded, user, loads]);

  return null;
}
