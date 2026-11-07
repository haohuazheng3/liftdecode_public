/**
 * Body and progress calculators: weekly sets per muscle, natural muscle potential, time off and
 * muscle loss, creatine dosing, maintenance calories from logged data, and a bench timeline built on
 * the strength standards. Pure functions; checked by scripts/tools-check.ts.
 */
import type { Sex } from "./formulas";
import { KOURI_HEIGHT_CORRECTION, KOURI_NONUSER_LIMIT, KOURI_REFERENCE_HEIGHT_M } from "./formulas";
import { thresholdsAt } from "./standards";

/* ================================================================== */
/* Weekly sets per muscle                                               */
/* ================================================================== */

export const MUSCLES = [
  "chest",
  "back",
  "frontDelts",
  "sideDelts",
  "rearDelts",
  "biceps",
  "triceps",
  "quads",
  "hamstrings",
  "glutes",
  "calves",
  "abs",
] as const;
export type Muscle = (typeof MUSCLES)[number];

export const MUSCLE_LABEL: Record<Muscle, string> = {
  chest: "Chest",
  back: "Back (lats, upper back)",
  frontDelts: "Front delts",
  sideDelts: "Side delts",
  rearDelts: "Rear delts",
  biceps: "Biceps",
  triceps: "Triceps",
  quads: "Quads",
  hamstrings: "Hamstrings",
  glutes: "Glutes",
  calves: "Calves",
  abs: "Abs",
};

/**
 * Exercises and the muscles they train: 1 = a direct set, 0.5 = an indirect set (the "fractional"
 * count that fitted the dose-response data best in Pelland et al. 2026).
 */
export const EXERCISES: readonly { id: string; label: string; hits: Partial<Record<Muscle, number>> }[] = [
  { id: "bench", label: "Bench press, push-ups", hits: { chest: 1, frontDelts: 0.5, triceps: 0.5 } },
  { id: "incline", label: "Incline press", hits: { chest: 1, frontDelts: 0.5, triceps: 0.5 } },
  { id: "dips", label: "Dips", hits: { chest: 1, triceps: 0.5, frontDelts: 0.5 } },
  { id: "fly", label: "Chest fly, pec deck", hits: { chest: 1 } },
  { id: "ohp", label: "Overhead press", hits: { frontDelts: 1, sideDelts: 0.5, triceps: 0.5 } },
  { id: "lateral", label: "Lateral raise", hits: { sideDelts: 1 } },
  { id: "reardelt", label: "Rear delt fly, face pull", hits: { rearDelts: 1 } },
  { id: "pullup", label: "Pull-up, lat pulldown", hits: { back: 1, biceps: 0.5, rearDelts: 0.5 } },
  { id: "row", label: "Row (any)", hits: { back: 1, rearDelts: 0.5, biceps: 0.5 } },
  { id: "curl", label: "Curl (any)", hits: { biceps: 1 } },
  { id: "triceps", label: "Triceps extension, pushdown", hits: { triceps: 1 } },
  { id: "squat", label: "Squat, leg press, hack squat", hits: { quads: 1, glutes: 0.5 } },
  { id: "lunge", label: "Lunge, split squat", hits: { quads: 1, glutes: 0.5 } },
  { id: "deadlift", label: "Deadlift", hits: { glutes: 0.5, hamstrings: 0.5, quads: 0.5, back: 0.5 } },
  { id: "rdl", label: "Romanian deadlift, good morning", hits: { hamstrings: 1, glutes: 0.5 } },
  { id: "legcurl", label: "Leg curl", hits: { hamstrings: 1 } },
  { id: "legext", label: "Leg extension", hits: { quads: 1 } },
  { id: "hipthrust", label: "Hip thrust, glute bridge", hits: { glutes: 1, hamstrings: 0.5 } },
  { id: "calf", label: "Calf raise", hits: { calves: 1 } },
  { id: "abs", label: "Crunch, leg raise, ab wheel", hits: { abs: 1 } },
];

export const EXERCISE_IDS = EXERCISES.map((e) => e.id);

export interface VolumeRow {
  exercise: string;
  /** hard sets each time you do it */
  sets: number;
  /** times per week */
  days: number;
}

/** Weekly hard sets per muscle, counting indirect sets as half. Unknown exercises are ignored. */
export function weeklySets(rows: readonly VolumeRow[]): Record<Muscle, number> {
  const out = Object.fromEntries(MUSCLES.map((m) => [m, 0])) as Record<Muscle, number>;
  for (const r of rows) {
    const ex = EXERCISES.find((e) => e.id === r.exercise);
    if (!ex || !(r.sets > 0) || !(r.days > 0)) continue;
    for (const [m, f] of Object.entries(ex.hits) as [Muscle, number][]) out[m] += r.sets * r.days * f;
  }
  return out;
}

export type VolumeBand = "none" | "low" | "below" | "target" | "high";

/**
 * Bands for weekly hard sets: ≥ 10 is where the dose-response meta-analyses put the largest gains
 * (Schoenfeld et al. 2017; ACSM 2026); past 20, returns keep shrinking (Pelland et al. 2026).
 */
export function volumeBand(sets: number): VolumeBand {
  if (sets <= 0) return "none";
  if (sets < 4) return "low";
  if (sets < 10) return "below";
  if (sets <= 20) return "target";
  return "high";
}

/* ================================================================== */
/* Natural muscle potential                                             */
/* ================================================================== */

/**
 * Casey Butt's maximum lean body mass (lb) for a drug-free man: H^1.5 × (√W / 22.6670 + √A / 17.0104)
 * × (%bf / 224 + 1), with height, wrist and ankle in inches (weightrainer.net, from about 300 drug-free
 * champions, 1947–2010).
 */
export function caseyButtMaxLbmLb(heightIn: number, wristIn: number, ankleIn: number, bodyFatPct: number): number {
  return heightIn ** 1.5 * (Math.sqrt(wristIn) / 22.667 + Math.sqrt(ankleIn) / 17.0104) * (bodyFatPct / 224 + 1);
}

/** Martin Berkhan's rule: stage weight (kg, about 5–6% body fat) = height in cm − 100. */
export function berkhanStageKg(heightCm: number): number {
  return heightCm - 100;
}
/** The body fat Berkhan's stage weight assumes (midpoint of 5–6%). */
export const BERKHAN_BF = 5.5;

/**
 * The fat-free mass at which a drug-free man's height-normalised FFMI reaches Kouri et al.'s
 * 25.0 ceiling: FFMI_norm = FFM / h² + 6.3 × (1.8 − h), solved for FFM.
 */
export function kouriMaxFfmKg(heightCm: number, ceiling = KOURI_NONUSER_LIMIT): number {
  const h = heightCm / 100;
  return (ceiling - KOURI_HEIGHT_CORRECTION * (KOURI_REFERENCE_HEIGHT_M - h)) * h * h;
}

/** Body weight that carries `leanKg` at `bodyFatPct`. */
export function weightAtBodyFat(leanKg: number, bodyFatPct: number): number {
  return leanKg / (1 - bodyFatPct / 100);
}

/**
 * Typical lean gains per year of proper training for men (Lyle McDonald's model, lb): 20–25, 10–12,
 * 5–6, then 2–3 a year. Midpoints, in kg.
 */
export const MCDONALD_YEARLY_KG = [22.5, 11, 5.5, 2.5].map((lb) => lb * 0.45359237);

/**
 * Years until `remainingKg` more lean mass at the model's pace, starting in training year
 * `yearIndex` (0 = first year). Capped at 15; null when nothing remains.
 */
export function yearsToGain(remainingKg: number, yearIndex: number): number | null {
  if (!(remainingKg > 0)) return null;
  let left = remainingKg;
  let years = 0;
  for (let y = yearIndex; years < 15; y++) {
    const rate = MCDONALD_YEARLY_KG[Math.min(y, MCDONALD_YEARLY_KG.length - 1)];
    if (left <= rate) return years + left / rate;
    left -= rate;
    years += 1;
  }
  return 15;
}

/* ================================================================== */
/* Time off: what you lose and how fast it comes back                   */
/* ================================================================== */

export type BreakKind = "rest" | "immobilized";

export interface DetrainingEstimate {
  /** which band of the evidence the break falls in */
  stage: "none" | "little" | "some" | "noticeable" | "large";
  muscle: string;
  strength: string;
  /** retraining time back to your old numbers, in weeks */
  regainWeeks: [number, number];
  /** measured losses, only where a study measured this situation */
  measured?: { musclePct: number; strengthPct: number };
}

/**
 * Wall et al. 2014: a full leg cast in young men cut quadriceps size 3.5% and strength 9.0% after
 * 5 days, 8.4% and 22.9% after 14. Linear between the points, from zero.
 */
export function immobilizedLoss(days: number): { musclePct: number; strengthPct: number } {
  const pts: [number, number, number][] = [
    [0, 0, 0],
    [5, 3.5, 9.0],
    [14, 8.4, 22.9],
  ];
  const d = Math.max(0, Math.min(days, 14));
  const i = d <= 5 ? 1 : 2;
  const [d0, m0, s0] = pts[i - 1];
  const [d1, m1, s1] = pts[i];
  const t = (d - d0) / (d1 - d0);
  return { musclePct: m0 + (m1 - m0) * t, strengthPct: s0 + (s1 - s0) * t };
}

/**
 * Bands for a break from lifting while otherwise moving normally. Older lifters (65+) lose more for
 * the same time off (Bosquet et al. 2013), so their break counts one band longer.
 */
export function detraining(days: number, kind: BreakKind, older: boolean): DetrainingEstimate {
  if (kind === "immobilized") {
    const m = immobilizedLoss(days);
    const weeks = Math.max(1, Math.round(days / 7));
    return {
      stage: days <= 3 ? "little" : days <= 7 ? "some" : days <= 14 ? "noticeable" : "large",
      muscle: days > 14 ? "More than 8% of the immobilised muscle, and still falling" : `About ${Math.round(m.musclePct)}% of the immobilised muscle`,
      strength: days > 14 ? "More than 20%, and still falling" : `About ${Math.round(m.strengthPct)}%`,
      regainWeeks: [weeks, weeks * 2 + 2],
      measured: days <= 14 ? m : undefined,
    };
  }
  const shift = older ? 14 : 0;
  const d = days + shift;
  if (d <= 14)
    return {
      stage: "none",
      muscle: "None you could measure",
      strength: "None: trained men kept their strength after two weeks off",
      regainWeeks: [0, 1],
    };
  if (d <= 28)
    return {
      stage: "little",
      muscle: "Little, if any",
      strength: "Little: a few sessions bring it back",
      regainWeeks: [1, 3],
    };
  if (d <= 84)
    return {
      stage: "some",
      muscle: "Some, but you keep most of it",
      strength: "Some loss starts; you are still well above where you began",
      regainWeeks: [3, 6],
    };
  if (d <= 182)
    return {
      stage: "noticeable",
      muscle: "Noticeable, though most of what you built is still there",
      strength: "Noticeably down, still above your starting point",
      regainWeeks: [5, 8],
    };
  return {
    stage: "large",
    muscle: "Much of the size you added, though not all",
    strength: "Well down, but rarely back to untrained levels",
    regainWeeks: [8, 16],
  };
}

/* ================================================================== */
/* Creatine                                                             */
/* ================================================================== */

/** ISSN (Kreider et al. 2017): load ~0.3 g/kg/day for 5–7 days; maintain with 3–5 g/day, 5–10 g in larger athletes. */
export const CREATINE_LOAD_G_PER_KG = 0.3;
export const CREATINE_LOAD_DAYS: [number, number] = [5, 7];
/** Hultman et al. 1996: 20 g/day raised muscle creatine ~20% in 6 days; 3 g/day reached the same in 28. */
export const CREATINE_FULL_DAY = { load: 6, steady: 28 } as const;

export interface CreatinePlan {
  /** daily maintenance, grams (range) */
  daily: [number, number];
  /** loading-phase total per day, grams (whole grams) */
  loadDaily: number;
  /** four equal doses */
  loadDose: number;
}

export function creatinePlan(weightKg: number): CreatinePlan | null {
  if (!(weightKg > 0)) return null;
  const daily: [number, number] = weightKg < 60 ? [3, 3] : weightKg <= 100 ? [3, 5] : [5, 10];
  const loadDaily = Math.round(weightKg * CREATINE_LOAD_G_PER_KG);
  return { daily, loadDaily, loadDose: Math.round((loadDaily / 4) * 2) / 2 };
}

/** Share of the eventual rise in muscle creatine reached by `day` (straight line to full, as an approximation). */
export function creatineSaturation(day: number, approach: "load" | "steady"): number {
  return Math.max(0, Math.min(1, day / CREATINE_FULL_DAY[approach]));
}

/* ================================================================== */
/* Maintenance calories from what you actually ate                      */
/* ================================================================== */

/** The classic energy content of body-weight change, 7,700 kcal per kg (≈ 3,500 per lb); Hall 2008 shows it is approximate. */
export const KCAL_PER_KG = 7700;

/**
 * Maintenance = average intake − (weight change × 7,700 kcal/kg ÷ days). `changeKg` is the change in
 * weekly-average weight between the first and last week of the log.
 */
export function maintenanceFromLog(avgIntakeKcal: number, changeKg: number, weeks: number): number | null {
  if (!(avgIntakeKcal > 0) || !(weeks > 0) || !Number.isFinite(changeKg)) return null;
  return avgIntakeKcal - (changeKg * KCAL_PER_KG) / (weeks * 7);
}

/* ================================================================== */
/* Bench timeline                                                       */
/* ================================================================== */

/**
 * Months of regular training behind each standards level, from Strength Level's descriptions:
 * beginner ≈ 1 month, novice ≈ 6, intermediate ≈ 24, advanced ≈ 60 (LEVEL_TRAINING in standards.ts).
 */
export const LEVEL_MONTHS = [1, 6, 24, 60] as const;

/** The bench (lb) a typical lifter of this sex and bodyweight reaches after `months`, straight lines in log-time. */
export function typicalBenchAt(sex: Sex, bodyweightLb: number, months: number): number {
  const v = thresholdsAt("bench", sex, bodyweightLb).values;
  const pts = LEVEL_MONTHS.map((m, i) => [m, v[i]] as const);
  if (months <= pts[0][0]) return pts[0][1] * (0.6 + 0.4 * Math.max(0, months) / pts[0][0]);
  if (months >= pts[pts.length - 1][0]) return pts[pts.length - 1][1];
  for (let i = 1; i < pts.length; i++) {
    if (months <= pts[i][0]) {
      const [m0, b0] = pts[i - 1];
      const [m1, b1] = pts[i];
      const t = (Math.log(months) - Math.log(m0)) / (Math.log(m1) - Math.log(m0));
      return b0 + (b1 - b0) * t;
    }
  }
  return pts[pts.length - 1][1];
}

/** Inverse of typicalBenchAt: the training months at which a typical lifter benches `lb`; null above advanced. */
export function monthsForBench(sex: Sex, bodyweightLb: number, lb: number): number | null {
  const v = thresholdsAt("bench", sex, bodyweightLb).values;
  const pts = LEVEL_MONTHS.map((m, i) => [m, v[i]] as const);
  if (lb > pts[pts.length - 1][1]) return null;
  if (lb <= pts[0][1]) {
    const start = pts[0][1] * 0.6;
    return lb <= start ? 0 : ((lb / pts[0][1] - 0.6) / 0.4) * pts[0][0];
  }
  for (let i = 1; i < pts.length; i++) {
    const [m0, b0] = pts[i - 1];
    const [m1, b1] = pts[i];
    if (lb <= b1) {
      const t = (lb - b0) / (b1 - b0);
      return Math.exp(Math.log(m0) + t * (Math.log(m1) - Math.log(m0)));
    }
  }
  return null;
}

export interface BenchTimeline {
  /** where today's bench sits on the typical curve, in months */
  equivalentMonths: number;
  /** months from now to the target at a typical pace; 0 if already there; null if above advanced */
  typicalMonths: number | null;
  /** months from now at your own pace so far; null if pace unknown or target above advanced */
  yourMonths: number | null;
  /** your pace relative to typical (1 = typical) */
  pace: number | null;
  /** target above the advanced standard at this bodyweight */
  beyondAdvanced: boolean;
}

export function benchTimeline(sex: Sex, bodyweightLb: number, currentLb: number, targetLb: number, trainedMonths: number | null): BenchTimeline | null {
  if (!(bodyweightLb > 0) || !(currentLb > 0) || !(targetLb > 0)) return null;
  const now = monthsForBench(sex, bodyweightLb, currentLb);
  const target = monthsForBench(sex, bodyweightLb, targetLb);
  const equivalentMonths = now ?? LEVEL_MONTHS[LEVEL_MONTHS.length - 1];
  const beyondAdvanced = target === null;
  if (currentLb >= targetLb) return { equivalentMonths, typicalMonths: 0, yourMonths: 0, pace: null, beyondAdvanced };
  const typicalMonths = target === null || now === null ? null : Math.max(0, target - now);
  const pace = trainedMonths && trainedMonths > 0 && now !== null && now > 0 ? Math.max(0.25, Math.min(3, now / trainedMonths)) : null;
  const yourMonths = typicalMonths !== null && pace ? typicalMonths / pace : null;
  return { equivalentMonths, typicalMonths, yourMonths, pace, beyondAdvanced };
}
