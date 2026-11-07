"use client";

import { useCallback, useSyncExternalStore } from "react";
import { analyticsDeclined, declineAnalytics } from "./Analytics";

/*
 * Footer opt-out for analytics. Writes ld_consent=essential, after which FlowGlance never loads
 * again in this browser (a running page reloads without it). Works in every region: outside the
 * EU/EEA, UK and Switzerland it is how you turn off analytics that run by default; inside, it
 * withdraws an earlier "Accept".
 */

const CHANGED = "ld:consent-changed";
const subscribe = (onChange: () => void) => {
  window.addEventListener(CHANGED, onChange);
  return () => window.removeEventListener(CHANGED, onChange);
};
const offOnServer = () => false;

export function DoNotTrack() {
  const off = useSyncExternalStore(subscribe, analyticsDeclined, offOnServer);
  const optOut = useCallback(() => {
    declineAnalytics();
    window.dispatchEvent(new Event(CHANGED));
  }, []);

  if (off) return <span className="text-sm text-ink-3">Tracking is off</span>;
  return (
    <button
      type="button"
      onClick={optOut}
      className="text-left text-sm text-ink-2 hover:text-ink transition-colors active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-signal"
    >
      Do not track me
    </button>
  );
}
