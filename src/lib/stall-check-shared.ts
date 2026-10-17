/**
 * Free stall checks: a calculator result saved with a date and a random link. Four weeks later the
 * visitor enters today's number and the check says whether the lift moved. This file has no server
 * imports, so the save widget and the check-in form can share the labels and the comparison.
 */

export const CHECK_LIFTS = ["bench", "squat", "deadlift", "press", "total", "pullups", "dbbench", "legpress", "other"] as const;
export type CheckLift = (typeof CHECK_LIFTS)[number];
export const CHECK_UNITS = ["kg", "lb", "reps"] as const;
export type CheckUnit = (typeof CHECK_UNITS)[number];

/** Days until the check-in is due: four weeks, the span the site calls a stall. */
export const CHECK_AFTER_DAYS = 28;
/** Below this, a flat number is too early to call a stall (three weeks, as the member tracker uses). */
export const STALL_MIN_DAYS = 21;
/**
 * Inside ±2% counts as flat: estimates of the same max from different sets differ by a few percent
 * (LeSuer et al. 1997 found 1–2% average misses on the bench), so a smaller change is noise.
 */
export const FLAT_BAND = 0.02;

export const LIFT_INFO: Record<CheckLift, { label: string; noun: string; guide: { href: string; label: string } }> = {
  bench: { label: "Bench press", noun: "bench", guide: { href: "/blog/plateaus/bench-press-plateau", label: "Why a bench press stalls" } },
  squat: { label: "Squat", noun: "squat", guide: { href: "/blog/strength/how-to-get-stronger", label: "How to get stronger after year one" } },
  deadlift: { label: "Deadlift", noun: "deadlift", guide: { href: "/blog/strength/how-to-increase-deadlift", label: "When the deadlift won't budge" } },
  press: { label: "Overhead press", noun: "press", guide: { href: "/blog/strength/how-to-get-stronger", label: "How to get stronger after year one" } },
  total: { label: "Squat + bench + deadlift total", noun: "total", guide: { href: "/blog/strength/how-to-get-stronger", label: "How to get stronger after year one" } },
  pullups: { label: "Pull-ups", noun: "pull-ups", guide: { href: "/blog/strength/how-to-get-stronger", label: "How to get stronger after year one" } },
  dbbench: { label: "Dumbbell bench press", noun: "dumbbell press", guide: { href: "/blog/plateaus/bench-press-plateau", label: "Why a press stalls" } },
  legpress: { label: "Leg press", noun: "leg press", guide: { href: "/blog/plateaus/why-am-i-not-gaining-muscle", label: "Why muscle stops coming" } },
  other: { label: "Lift", noun: "lift", guide: { href: "/blog/strength/how-to-get-stronger", label: "How to get stronger after year one" } },
};

export type Verdict = "up" | "flat" | "down";

/** Up, flat or down against the baseline, with the change in units and percent. */
export function compare(baseline: number, now: number): { verdict: Verdict; change: number; pct: number } {
  const change = now - baseline;
  const pct = baseline > 0 ? change / baseline : 0;
  const verdict: Verdict = pct >= FLAT_BAND ? "up" : pct <= -FLAT_BAND ? "down" : "flat";
  return { verdict, change, pct };
}

export function daysBetween(from: Date, to: Date): number {
  return Math.max(0, Math.floor((to.getTime() - from.getTime()) / 86_400_000));
}

export function formatValue(value: number, unit: CheckUnit): string {
  const n = Number.isInteger(value) ? String(value) : value.toFixed(1).replace(/\.0$/, "");
  return unit === "reps" ? `${n} reps` : `${n} ${unit}`;
}
