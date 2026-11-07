/**
 * Program calculators: warm-up ladders, Wendler 5/3/1, Smolov Jr, an eight-week bench block and a
 * twelve-week progressive overload plan. Pure functions, unit-agnostic except where a unit decides
 * the rounding step or the size of a jump. Checked by scripts/tools-check.ts.
 */
import { epley } from "./formulas";
import { LOAD_STEP, roundToStep, type WeightUnit } from "./units";

/** One prescribed block of work: `sets` × `reps` at `weight` (`pct` of the reference max). */
export interface SetBlock {
  sets: number;
  reps: number;
  /** fraction of the reference (1RM or training max); null for the empty bar */
  pct: number | null;
  weight: number;
  /** last set is "as many reps as possible" */
  amrap?: boolean;
}

const round = (v: number, unit: WeightUnit, step = LOAD_STEP[unit]) => roundToStep(v, step);

/* ================================================================== */
/* Warm-up sets                                                         */
/* ================================================================== */

/** Ladders as fractions of the working weight; null = the empty bar. */
const LADDERS: Record<"heavy" | "medium" | "light", { pct: number | null; reps: number }[]> = {
  /** working sets of 1–5 reps: more, smaller steps and singles near the top */
  heavy: [
    { pct: null, reps: 10 },
    { pct: 0.4, reps: 5 },
    { pct: 0.55, reps: 3 },
    { pct: 0.7, reps: 2 },
    { pct: 0.8, reps: 1 },
    { pct: 0.9, reps: 1 },
  ],
  /** 6–10 reps: the shape of Abad et al. 2011's specific warm-up (8 reps at ~50%, 3 at ~70%) plus one closer set */
  medium: [
    { pct: null, reps: 10 },
    { pct: 0.5, reps: 8 },
    { pct: 0.7, reps: 4 },
    { pct: 0.85, reps: 2 },
  ],
  /** 11+ reps: the working sets are light; two ramp sets are enough */
  light: [
    { pct: null, reps: 10 },
    { pct: 0.55, reps: 6 },
    { pct: 0.8, reps: 3 },
  ],
};

export function warmupLadder(workingReps: number): keyof typeof LADDERS {
  return workingReps <= 5 ? "heavy" : workingReps <= 10 ? "medium" : "light";
}

/**
 * Warm-up sets for a working weight. Each step is rounded to the plate step; steps that round to the
 * bar (or below), to the working weight (or above), or to the same load as the step before are
 * dropped, so a light working weight gets fewer sets. The 90% single is kept only for sets of 1–3.
 */
export function warmupSets(working: number, workingReps: number, bar: number, unit: WeightUnit): SetBlock[] {
  if (!(working > 0) || !(bar >= 0) || working <= bar) return [];
  const out: SetBlock[] = [];
  for (const step of LADDERS[warmupLadder(workingReps)]) {
    if (step.pct === 0.9 && workingReps > 3) continue;
    if (step.pct === null) {
      if (bar > 0) out.push({ sets: 1, reps: step.reps, pct: null, weight: bar });
      continue;
    }
    const w = round(working * step.pct, unit);
    if (w <= bar || w >= working) continue;
    if (out.length && out[out.length - 1].weight >= w) continue;
    out.push({ sets: 1, reps: step.reps, pct: step.pct, weight: w });
  }
  return out;
}

/* ================================================================== */
/* Wendler 5/3/1                                                        */
/* ================================================================== */

/** The four weeks, as fractions of the training max (Wendler, "5/3/1: How to Build Pure Strength"). */
export const W531_WEEKS: readonly { label: string; sets: readonly { pct: number; reps: number; amrap?: boolean }[] }[] = [
  { label: "5s week", sets: [{ pct: 0.65, reps: 5 }, { pct: 0.75, reps: 5 }, { pct: 0.85, reps: 5, amrap: true }] },
  { label: "3s week", sets: [{ pct: 0.7, reps: 3 }, { pct: 0.8, reps: 3 }, { pct: 0.9, reps: 3, amrap: true }] },
  { label: "5/3/1 week", sets: [{ pct: 0.75, reps: 5 }, { pct: 0.85, reps: 3 }, { pct: 0.95, reps: 1, amrap: true }] },
  { label: "Deload", sets: [{ pct: 0.4, reps: 5 }, { pct: 0.5, reps: 5 }, { pct: 0.6, reps: 5 }] },
];

export type Lift531 = "squat" | "bench" | "deadlift" | "press";
export const LIFTS_531: readonly Lift531[] = ["squat", "bench", "deadlift", "press"];
const LOWER_531 = new Set<Lift531>(["squat", "deadlift"]);

/** Training-max increase per cycle: 5 lb (2.5 kg) for bench and press, 10 lb (5 kg) for squat and deadlift. */
export function tmIncrement(lift: Lift531, unit: WeightUnit): number {
  const lower = LOWER_531.has(lift);
  return unit === "lb" ? (lower ? 10 : 5) : lower ? 5 : 2.5;
}

export function trainingMax(oneRm: number, tmPct: number): number {
  return oneRm * tmPct;
}

/** One week of main sets for a training max, rounded to the plate step. */
export function wendlerWeek(tm: number, week: number, unit: WeightUnit, step = LOAD_STEP[unit]): SetBlock[] {
  const w = W531_WEEKS[week];
  if (!w || !(tm > 0)) return [];
  return w.sets.map((s) => ({ sets: 1, reps: s.reps, pct: s.pct, weight: round(tm * s.pct, unit, step), amrap: s.amrap }));
}

/**
 * Reps on a "+" set that would beat an estimated max: the fewest reps whose Epley estimate exceeds
 * `e1rm` at `weight`. At or above the max itself, one rep is a new max.
 */
export function repsToBeat(e1rm: number, weight: number): number | null {
  if (!(e1rm > 0) || !(weight > 0)) return null;
  if (weight >= e1rm) return 1;
  let r = Math.floor(30 * (e1rm / weight - 1)) + 1;
  while (epley(weight, r) <= e1rm) r++;
  return Math.max(1, r);
}

/** Supplemental work after the main sets. */
export type Supplemental531 = "bbb" | "fsl" | "none";

/** Boring But Big: 5 × 10 at `bbbPct` of the training max; First Set Last: 5 × 5 at the week's first-set percentage. */
export function supplemental531(kind: Supplemental531, tm: number, week: number, unit: WeightUnit, bbbPct = 0.5, step = LOAD_STEP[unit]): SetBlock | null {
  if (kind === "none" || week === 3 || !(tm > 0)) return null;
  if (kind === "bbb") return { sets: 5, reps: 10, pct: bbbPct, weight: round(tm * bbbPct, unit, step) };
  const pct = W531_WEEKS[week].sets[0].pct;
  return { sets: 5, reps: 5, pct, weight: round(tm * pct, unit, step) };
}

/* ================================================================== */
/* Smolov Jr                                                            */
/* ================================================================== */

/** Four days a week, the same each week (smolovjr.com; Legion Athletics). */
export const SMOLOV_JR_DAYS: readonly { sets: number; reps: number; pct: number }[] = [
  { sets: 6, reps: 6, pct: 0.7 },
  { sets: 7, reps: 5, pct: 0.75 },
  { sets: 8, reps: 4, pct: 0.8 },
  { sets: 10, reps: 3, pct: 0.85 },
];

/** Reps in one Smolov Jr week: 36 + 35 + 32 + 30. */
export const SMOLOV_JR_WEEKLY_REPS = SMOLOV_JR_DAYS.reduce((n, d) => n + d.sets * d.reps, 0);

/**
 * Three weeks of Smolov Jr. Week 1 is the percentages of the max; week 2 adds `addWeek2`, week 3
 * adds `addWeek3` on top of that (5–10 lb or 2.5–5 kg each, chosen by how the week before felt).
 */
export function smolovJr(oneRm: number, addWeek2: number, addWeek3: number, unit: WeightUnit, step = LOAD_STEP[unit]): SetBlock[][] {
  if (!(oneRm > 0)) return [];
  const extra = [0, addWeek2, addWeek2 + addWeek3];
  return extra.map((add) =>
    SMOLOV_JR_DAYS.map((d) => ({ sets: d.sets, reps: d.reps, pct: d.pct, weight: round(oneRm * d.pct, unit, step) + add })),
  );
}

/** Total weight moved in a week (sets × reps × weight). */
export function tonnage(blocks: readonly SetBlock[]): number {
  return blocks.reduce((t, b) => t + b.sets * b.reps * b.weight, 0);
}

/* ================================================================== */
/* Eight-week bench block                                               */
/* ================================================================== */

type DayPlan = { sets: number; reps: number; pct: number } | null;

/**
 * Heavy, volume and paused days for eight weeks, as fractions of 1RM. Loads sit two to four reps
 * short of failure by the NSCA load chart (5RM ≈ 87%, 8RM ≈ 80%, 10RM ≈ 75%); week 4 drops the load
 * and the sets, week 7 trims volume before the test in week 8.
 */
export const BENCH_BLOCK: readonly { label: string; heavy: DayPlan; volume: DayPlan; paused: DayPlan }[] = [
  { label: "Build", heavy: { sets: 5, reps: 5, pct: 0.775 }, volume: { sets: 4, reps: 8, pct: 0.7 }, paused: { sets: 4, reps: 4, pct: 0.65 } },
  { label: "Build", heavy: { sets: 5, reps: 4, pct: 0.8 }, volume: { sets: 4, reps: 8, pct: 0.725 }, paused: { sets: 4, reps: 4, pct: 0.675 } },
  { label: "Build", heavy: { sets: 5, reps: 3, pct: 0.85 }, volume: { sets: 4, reps: 7, pct: 0.75 }, paused: { sets: 4, reps: 4, pct: 0.7 } },
  { label: "Deload", heavy: { sets: 3, reps: 3, pct: 0.725 }, volume: { sets: 2, reps: 8, pct: 0.625 }, paused: { sets: 3, reps: 3, pct: 0.6 } },
  { label: "Intensify", heavy: { sets: 4, reps: 3, pct: 0.875 }, volume: { sets: 4, reps: 6, pct: 0.775 }, paused: { sets: 4, reps: 3, pct: 0.725 } },
  { label: "Intensify", heavy: { sets: 4, reps: 2, pct: 0.9 }, volume: { sets: 4, reps: 5, pct: 0.8 }, paused: { sets: 4, reps: 3, pct: 0.75 } },
  { label: "Peak", heavy: { sets: 3, reps: 1, pct: 0.925 }, volume: { sets: 3, reps: 5, pct: 0.75 }, paused: { sets: 3, reps: 3, pct: 0.65 } },
  { label: "Test", heavy: null, volume: { sets: 3, reps: 3, pct: 0.7 }, paused: null },
];

/** The test-day climb in week 8, then the attempt at 102.5% of the starting max. */
export const BENCH_TEST_STEPS: readonly { reps: number; pct: number }[] = [
  { reps: 5, pct: 0.5 },
  { reps: 3, pct: 0.7 },
  { reps: 1, pct: 0.8 },
  { reps: 1, pct: 0.875 },
  { reps: 1, pct: 0.925 },
];
export const BENCH_ATTEMPT_PCT = 1.025;

export type BenchDay = "heavy" | "volume" | "paused";

export function benchWeek(oneRm: number, week: number, days: 2 | 3, unit: WeightUnit, step = LOAD_STEP[unit]): { day: BenchDay; block: SetBlock }[] {
  const w = BENCH_BLOCK[week];
  if (!w || !(oneRm > 0)) return [];
  const order: BenchDay[] = days === 3 ? ["heavy", "volume", "paused"] : ["heavy", "volume"];
  const out: { day: BenchDay; block: SetBlock }[] = [];
  for (const day of order) {
    const p = w[day];
    if (p) out.push({ day, block: { sets: p.sets, reps: p.reps, pct: p.pct, weight: round(oneRm * p.pct, unit, step) } });
  }
  return out;
}

/* ================================================================== */
/* Twelve-week progressive overload plan                                */
/* ================================================================== */

export type LiftKind = "lower" | "upper" | "dumbbell" | "machine";
export type OverloadMode = "strength" | "muscle";
export type TrainingAge = "new" | "some" | "long";

/** A weight jump per lift kind (dumbbells: one dumbbell; machines: one pin). */
export const OVERLOAD_JUMP: Record<LiftKind, Record<WeightUnit, number>> = {
  lower: { lb: 10, kg: 5 },
  upper: { lb: 5, kg: 2.5 },
  dumbbell: { lb: 5, kg: 2 },
  machine: { lb: 10, kg: 5 },
};

/**
 * Strength mode: how much to add and how often, by training age. New lifters add every week;
 * after six months the lower body adds half a jump a week, the upper body every other week;
 * after two years both slow by half again.
 */
export function strengthPace(kind: LiftKind, age: TrainingAge, unit: WeightUnit): { add: number; everyWeeks: number } {
  const step = LOAD_STEP[unit];
  if (kind === "lower") {
    if (age === "new") return { add: OVERLOAD_JUMP.lower[unit], everyWeeks: 1 };
    return { add: step, everyWeeks: age === "some" ? 1 : 2 };
  }
  if (kind === "upper") {
    if (age === "new") return { add: step, everyWeeks: 1 };
    return { add: step, everyWeeks: age === "some" ? 2 : 3 };
  }
  const jump = OVERLOAD_JUMP[kind][unit];
  return { add: jump, everyWeeks: age === "new" ? 2 : age === "some" ? 3 : 4 };
}

export interface PlanWeek {
  week: number;
  weight: number;
  sets: number;
  reps: number;
  deload: boolean;
  /** what changed from the week before */
  change: "start" | "weight" | "reps" | "same" | "deload" | "resume";
}

export const DELOAD_WEEK = 7;
export const PLAN_WEEKS = 12;

/**
 * Twelve weeks of targets. Strength mode keeps the reps and starts at 90% of today's working weight,
 * adding weight on the pace above. Muscle mode is double progression: one more rep per set each week
 * until the top of the range, then one jump and back to the bottom. Week 7 is a deload (90% of week 6,
 * half the sets); week 8 picks up where week 6 would have gone next.
 */
export function overloadPlan(opts: {
  weight: number;
  reps: number;
  sets: number;
  kind: LiftKind;
  mode: OverloadMode;
  range: readonly [number, number];
  age: TrainingAge;
  unit: WeightUnit;
}): PlanWeek[] {
  const { weight, reps, sets, kind, mode, range, age, unit } = opts;
  if (!(weight > 0) || !(reps >= 1) || !(sets >= 1)) return [];
  const step = kind === "dumbbell" && unit === "kg" ? 1 : LOAD_STEP[unit];
  const out: PlanWeek[] = [];

  // the progression without the deload: 11 working weeks
  const working: { weight: number; reps: number; change: PlanWeek["change"] }[] = [];
  if (mode === "strength") {
    const pace = strengthPace(kind, age, unit);
    const start = Math.max(step, roundToStep(weight * 0.9, step));
    for (let i = 0; i < PLAN_WEEKS - 1; i++) {
      const jumps = Math.floor(i / pace.everyWeeks);
      const w = start + jumps * pace.add;
      const prev = working[i - 1];
      working.push({ weight: w, reps, change: i === 0 ? "start" : prev && w > prev.weight ? "weight" : "same" });
    }
  } else {
    const [lo, hi] = range;
    const jump = OVERLOAD_JUMP[kind][unit];
    let w = weight;
    let r = Math.min(Math.max(reps, lo), hi);
    if (reps > hi) {
      w += jump;
      r = lo;
    }
    for (let i = 0; i < PLAN_WEEKS - 1; i++) {
      if (i === 0) {
        working.push({ weight: w, reps: r, change: "start" });
        continue;
      }
      if (r >= hi) {
        w += jump;
        r = lo;
        working.push({ weight: w, reps: r, change: "weight" });
      } else {
        r += 1;
        working.push({ weight: w, reps: r, change: "reps" });
      }
    }
  }

  for (let wk = 1, i = 0; wk <= PLAN_WEEKS; wk++) {
    if (wk === DELOAD_WEEK) {
      const last = working[i - 1];
      out.push({
        week: wk,
        weight: Math.max(step, roundToStep(last.weight * 0.9, step)),
        sets: Math.max(2, Math.ceil(sets / 2)),
        reps: last.reps,
        deload: true,
        change: "deload",
      });
      continue;
    }
    const w = working[i++];
    out.push({ week: wk, weight: w.weight, sets, reps: w.reps, deload: false, change: wk === DELOAD_WEEK + 1 ? "resume" : w.change });
  }
  return out;
}
