"use client";

import Link from "next/link";
import { useState, useSyncExternalStore } from "react";
import { track } from "@/components/Analytics";
import { CHECK_AFTER_DAYS, LIFT_INFO, formatValue, type CheckLift, type CheckUnit } from "@/lib/stall-check-shared";
import { CopyLink } from "./CopyLink";

type Saved = { token: string; lift: CheckLift; value: number; unit: CheckUnit; savedAt: string; checkAfter: string; source: string };

const KEY = "ld_checks_v1";
const PICKABLE: CheckLift[] = ["bench", "squat", "deadlift", "press", "other"];

function readSaved(): Saved[] {
  try {
    const raw = window.localStorage.getItem(KEY);
    const list = raw ? (JSON.parse(raw) as Saved[]) : [];
    return Array.isArray(list) ? list.filter((x) => x && typeof x.token === "string") : [];
  } catch (e) {
    console.warn("[check] could not read saved checks", e);
    return [];
  }
}

function writeSaved(list: Saved[]) {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(list.slice(-20)));
  } catch (e) {
    console.warn("[check] could not store the check locally", e);
  }
  listeners.forEach((l) => l());
}

/** The raw stored list as the external-store snapshot (a string, so it is stable between reads). */
const listeners = new Set<() => void>();
function subscribe(onChange: () => void) {
  listeners.add(onChange);
  window.addEventListener("storage", onChange);
  return () => {
    listeners.delete(onChange);
    window.removeEventListener("storage", onChange);
  };
}
function snapshot(): string {
  try {
    return window.localStorage.getItem(KEY) ?? "";
  } catch {
    return "";
  }
}

function day(iso: string): string {
  return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

/**
 * "Save this number and check back in four weeks" under a calculator result. Creates an anonymous
 * stall check (no email), offers a calendar reminder and remembers the link in this browser, so a
 * returning visitor sees their saved number and the check-in waiting for them.
 */
export function StallCheckSave({
  lift: fixedLift,
  value,
  unit,
  basis,
  source,
}: {
  /** null lets the visitor pick the lift (generic calculators) */
  lift: CheckLift | null;
  value: number;
  unit: CheckUnit;
  basis: "estimated max" | "best set" | "total" | "max reps";
  source: string;
}) {
  const [picked, setPicked] = useState<CheckLift>(fixedLift ?? "bench");
  const lift = fixedLift ?? picked;
  const [state, setState] = useState<"idle" | "saving" | "error">("idle");
  const [error, setError] = useState("");
  const [saved, setSaved] = useState<Saved | null>(null);
  // Read once per render from the stored string; the server render (and a first paint) sees none.
  const stored = useSyncExternalStore(subscribe, snapshot, () => "");
  const mine = stored ? readSaved().filter((x) => x.source === source && (fixedLift === null || x.lift === fixedLift)) : [];
  const earlier = saved ? null : (mine[mine.length - 1] ?? null);
  // Due dates are whole days; comparing against the check-in date string avoids reading the clock in render.
  const [today] = useState(() => new Date().toISOString().slice(0, 10));
  const rounded = Math.round(value * 10) / 10;

  async function save() {
    if (state === "saving") return;
    setState("saving");
    setError("");
    try {
      const res = await fetch("/api/check", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ lift, value: rounded, unit, basis, source }),
      });
      const body = await res.json().catch(() => null);
      if (!res.ok || !body?.token) throw new Error(body?.error || "Could not save right now. Please try again.");
      const entry: Saved = { token: body.token, lift, value: rounded, unit, savedAt: new Date().toISOString(), checkAfter: body.checkAfter, source };
      setSaved(entry);
      writeSaved([...readSaved(), entry]);
      setState("idle");
      track("stall_check_saved", { lift, source });
    } catch (e) {
      console.warn("[check] save failed", e);
      setError(e instanceof Error ? e.message : "Could not save right now. Please try again.");
      setState("error");
    }
  }

  if (saved) {
    return (
      <div className="slab-inset mt-5 p-4 sm:p-5" aria-live="polite">
        <div className="eyebrow mb-1.5 text-clear">Saved</div>
        <p className="text-sm leading-relaxed text-ink-2">
          {LIFT_INFO[saved.lift].label}: <strong className="text-ink">{formatValue(saved.value, saved.unit)}</strong> today. Check-in due{" "}
          <strong className="text-ink">{day(saved.checkAfter)}</strong>: enter that day&rsquo;s number and see whether it moved. Put the
          reminder in your calendar, or keep the link.
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          <a href={`/api/check/${saved.token}/ics`} className="btn btn-ghost btn-sm" onClick={() => track("stall_check_calendar", { lift: saved.lift, source })}>
            Add to calendar
          </a>
          <Link href={`/check/${saved.token}`} className="btn btn-quiet btn-sm">
            Open check-in page
          </Link>
          <CopyLink path={`/check/${saved.token}`} />
        </div>
      </div>
    );
  }

  const due = earlier ? earlier.checkAfter.slice(0, 10) <= today : false;

  return (
    <div className="slab-inset mt-5 p-4 sm:p-5">
      {earlier && (
        <p className="mb-3 text-sm leading-relaxed text-ink-2">
          You saved <strong className="text-ink">{formatValue(earlier.value, earlier.unit)}</strong> on {day(earlier.savedAt)}.{" "}
          <Link href={`/check/${earlier.token}`} className="font-semibold text-signal underline-offset-2 hover:underline">
            {due ? "Your check-in is due: did it move?" : `Check-in due ${day(earlier.checkAfter)}`}
          </Link>
        </p>
      )}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm leading-snug text-ink-2">
          <strong className="text-ink">Will this number move?</strong> Save it and check back in {CHECK_AFTER_DAYS / 7} weeks: the check
          tells you whether it is still climbing or has stalled. No email needed.
        </p>
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          {fixedLift === null && (
            <label className="sr-only" htmlFor={`check-lift-${source}`}>
              Which lift
            </label>
          )}
          {fixedLift === null && (
            <select
              id={`check-lift-${source}`}
              className="input min-h-12 py-2 text-sm"
              value={picked}
              onChange={(e) => setPicked(e.target.value as CheckLift)}
            >
              {PICKABLE.map((l) => (
                <option key={l} value={l}>
                  {LIFT_INFO[l].label}
                </option>
              ))}
            </select>
          )}
          <button type="button" className="btn btn-primary btn-sm" onClick={save} disabled={state === "saving"}>
            {state === "saving" ? "Saving…" : `Save ${formatValue(rounded, unit)}`}
          </button>
        </div>
      </div>
      {state === "error" && <p className="mt-2 text-sm text-alert">{error}</p>}
    </div>
  );
}
