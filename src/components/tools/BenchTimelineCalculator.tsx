"use client";

import { StallCheckSave } from "@/components/check/StallCheckSave";
import { benchTimeline, monthsForBench, typicalBenchAt, LEVEL_MONTHS } from "@/lib/tools/body";
import type { Sex } from "@/lib/tools/formulas";
import { kgToLb, lbToKg, type WeightUnit } from "@/lib/tools/units";
import {
  BODYWEIGHT_RANGE,
  BigStat,
  CalcShell,
  DataTable,
  DiagnoseLink,
  FieldGrid,
  Note,
  NumberField,
  ResultHint,
  ResultPanel,
  SEX_OPTIONS,
  Segmented,
  Sources,
  SubHeading,
  UNIT_SYSTEMS,
  UnitToggle,
  checkRange,
  convertWeightFields,
  fmt,
  oneOf,
  useStoredState,
  weightUnitOf,
  type UnitSystem,
} from "./shared";

const TARGETS = { lb: [135, 185, 225, 275, 315], kg: [60, 80, 100, 120, 140] } as const;
const TARGET_KEYS = ["0", "1", "2", "3", "4"] as const;
/** Months of benching (midpoints) and their labels, in display order. */
const TRAINED_OPTIONS = [
  { value: "2", label: "< 3 mo" },
  { value: "4.5", label: "3–6 mo" },
  { value: "9", label: "6–12 mo" },
  { value: "18", label: "1–2 yr" },
  { value: "36", label: "2–4 yr" },
  { value: "60", label: "4 yr +" },
] as const;
const TRAINED_KEYS = TRAINED_OPTIONS.map((o) => o.value);
const SEXES = ["male", "female"] as const;

const KEY = "ld_tool_benchtime_v1";
const DEFAULTS = { units: "us", sex: "male", bodyweight: "180", bench: "185", target: "2", trained: "9" };
type State = typeof DEFAULTS;
const sanitize = (s: State): State => ({
  ...s,
  units: oneOf(s.units, UNIT_SYSTEMS, "us"),
  sex: oneOf(s.sex, SEXES, "male"),
  target: oneOf(s.target, TARGET_KEYS, "2"),
  trained: oneOf(s.trained, TRAINED_KEYS, "9"),
});
const MAX_BENCH = { lb: 800, kg: 360 } as const;

export function BenchTimelineCalculator() {
  const [s, set] = useStoredState(KEY, DEFAULTS, sanitize);
  const system = s.units as UnitSystem;
  const unit = weightUnitOf(system);
  const sex = s.sex as Sex;
  const toLb = (v: number) => (unit === "lb" ? v : kgToLb(v));
  const fromLb = (v: number) => (unit === "lb" ? v : lbToKg(v));

  const bw = checkRange(s.bodyweight, ...BODYWEIGHT_RANGE[unit]);
  const bench = checkRange(s.bench, 20, MAX_BENCH[unit]);
  const target = TARGETS[unit][Number(s.target)];
  const trained = Number(s.trained);
  const ready = bw.value !== null && bench.value !== null;
  const bwLb = ready ? toLb(bw.value as number) : 0;
  const t = ready ? benchTimeline(sex, bwLb, toLb(bench.value as number), toLb(target), trained) : null;

  const switchUnits = (to: UnitSystem) => {
    if (to === system) return;
    set((prev) => ({ ...convertWeightFields(prev, ["bodyweight", "bench"], to), units: to }));
  };

  return (
    <CalcShell label="How long to bench 225 calculator" eyebrow="Where you are now" toggle={<UnitToggle value={system} onChange={switchUnits} />}>
      <FieldGrid>
        <Segmented label="Sex" value={sex} onChange={(v) => set({ sex: v })} options={SEX_OPTIONS} />
        <NumberField
          label="Bodyweight"
          unit={unit}
          value={s.bodyweight}
          onChange={(v) => set({ bodyweight: v })}
          invalid={bw.bad}
          hint={bw.bad ? `Enter ${BODYWEIGHT_RANGE[unit][0]}–${BODYWEIGHT_RANGE[unit][1]} ${unit}.` : undefined}
        />
        <NumberField
          label="Bench max today"
          unit={unit}
          value={s.bench}
          onChange={(v) => set({ bench: v })}
          invalid={bench.bad}
          hint={bench.bad ? `Enter 20–${MAX_BENCH[unit]} ${unit}.` : "A tested single, or an estimate from a hard set."}
        />
        <Segmented
          label="Goal"
          value={s.target as (typeof TARGET_KEYS)[number]}
          onChange={(v) => set({ target: v })}
          options={TARGETS[unit].map((v, i) => ({ value: String(i) as (typeof TARGET_KEYS)[number], label: String(v) }))}
        />
      </FieldGrid>
      <div className="mt-4">
        <Segmented
          label="How long you have been benching"
          value={s.trained as (typeof TRAINED_KEYS)[number]}
          onChange={(v) => set({ trained: v })}
          columns={3}
          options={TRAINED_OPTIONS}
        />
      </div>

      <ResultPanel label="Your bench timeline">
        {!t || !ready ? (
          <ResultHint>Enter your bodyweight and today&apos;s bench to see the timeline.</ResultHint>
        ) : (
          <>
            <BigStat
              label={`Time to bench ${target} ${unit}`}
              value={t.typicalMonths === 0 ? "Done" : t.typicalMonths === null ? "5 yr +" : duration(t.typicalMonths)}
              sub={headline(t, target, unit)}
            />
            <TimelineChart sex={sex} bwLb={bwLb} currentLb={toLb(bench.value as number)} targetLb={toLb(target)} eq={t.equivalentMonths} months={t.typicalMonths} fromLb={fromLb} unit={unit} />
            <SubHeading>Every milestone at a typical pace</SubHeading>
            <DataTable
              caption="Months to each bench milestone"
              head={[`Bench (${unit})`, "From today"]}
              rows={TARGETS[unit].map((v) => {
                const m = monthsForBench(sex, bwLb, toLb(v));
                const left = m === null ? null : Math.max(0, m - t.equivalentMonths);
                return [String(v), (bench.value as number) >= v ? "Done" : left === null ? "5+ years, if ever" : duration(left)];
              })}
              highlightRow={Number(s.target)}
            />
            <Note>
              The typical pace runs through Strength Level&apos;s levels at your bodyweight: beginner after about a month, novice around six
              months, intermediate around two years, advanced after five. Gaining bodyweight shortens every line; dieting stretches it.
            </Note>
            <StallCheckSave lift="bench" value={bench.value as number} unit={unit} basis="estimated max" source="how-long-to-bench-225" />
          </>
        )}
        <Sources
          items={[
            { label: "Strength Level bench standards (10.9M lifts)", href: "https://strengthlevel.com/strength-standards/bench-press/lb" },
            { label: "Strength Level FAQ (levels and training age)", href: "https://strengthlevel.com/faq" },
            { label: "Latella et al. 2020 (progress slows as lifters get stronger)", href: "https://pubmed.ncbi.nlm.nih.gov/32865942/" },
          ]}
        />
        <DiagnoseLink detail={`benchtime:${t?.pace ? Math.round(t.pace * 100) : "na"}`}>Slower than typical? Find out what is holding your bench</DiagnoseLink>
      </ResultPanel>
    </CalcShell>
  );
}

function duration(months: number): string {
  if (months < 1) return "< 1 mo";
  if (months < 24) return `${Math.round(months)} mo`;
  return `${fmt(months / 12, 1)} yr`;
}

function durationWords(months: number): string {
  if (months < 1) return "under a month";
  if (months < 24) return `${Math.round(months)} months`;
  return `${fmt(months / 12, 1)} years`;
}

function headline(t: NonNullable<ReturnType<typeof benchTimeline>>, target: number, unit: WeightUnit) {
  if (t.typicalMonths === 0) return <>You already bench {target} {unit}. Pick the next goal to see how far that one is.</>;
  if (t.typicalMonths === null)
    return <>{target} {unit} is above the advanced standard at your bodyweight. Most lifters who get there train five years or more, and many gain weight on the way.</>;
  const pace = t.pace;
  return (
    <>
      At a typical pace from where you are now.
      {t.yourMonths !== null && pace !== null && (
        <>
          {" "}
          At your own pace so far, about {durationWords(t.yourMonths)}
          {pace < 0.7 ? ": slower than typical, which usually means something specific is limiting you." : pace > 1.4 ? ": faster than typical." : "."}
        </>
      )}
    </>
  );
}

function TimelineChart({
  sex,
  bwLb,
  currentLb,
  targetLb,
  eq,
  months,
  fromLb,
  unit,
}: {
  sex: Sex;
  bwLb: number;
  currentLb: number;
  targetLb: number;
  eq: number;
  months: number | null;
  fromLb: (v: number) => number;
  unit: WeightUnit;
}) {
  const W = 340;
  const H = 170;
  const pad = { l: 34, r: 12, t: 12, b: 24 };
  const maxM = 72;
  const curve = Array.from({ length: 49 }, (_, i) => {
    const m = (i / 48) * maxM;
    return [m, typicalBenchAt(sex, bwLb, m)] as const;
  });
  const top = Math.max(targetLb, currentLb, curve[curve.length - 1][1]) * 1.08;
  const bottom = Math.min(curve[0][1], currentLb) * 0.85;
  const x = (m: number) => pad.l + (Math.min(m, maxM) / maxM) * (W - pad.l - pad.r);
  const y = (lb: number) => pad.t + (1 - (lb - bottom) / (top - bottom)) * (H - pad.t - pad.b);
  const path = curve.map(([m, v], i) => `${i ? "L" : "M"}${x(m).toFixed(1)},${y(v).toFixed(1)}`).join(" ");
  const arrive = months !== null && months > 0 ? eq + months : null;
  return (
    <figure className="mt-5">
      <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label="Typical bench progress over six years, with your bench today and your goal">
        <line x1={pad.l} x2={W - pad.r} y1={y(targetLb)} y2={y(targetLb)} stroke="var(--color-signal)" strokeDasharray="4 4" strokeWidth={1} opacity={0.7} />
        <text x={W - pad.r} y={y(targetLb) - 5} textAnchor="end" fontSize={10} fill="var(--color-signal)">
          goal {fmt(fromLb(targetLb), 0)} {unit}
        </text>
        {LEVEL_MONTHS.map((m) => (
          <line key={m} x1={x(m)} x2={x(m)} y1={pad.t} y2={H - pad.b} stroke="currentColor" opacity={0.08} />
        ))}
        <path d={path} fill="none" stroke="var(--color-ink-3)" strokeWidth={2} />
        <circle cx={x(eq)} cy={y(currentLb)} r={5} fill="var(--color-ink)" />
        <text x={x(eq) + 8} y={y(currentLb) + 14} fontSize={10} fill="var(--color-ink-2)">
          you today
        </text>
        {arrive !== null && arrive <= maxM && <circle cx={x(arrive)} cy={y(targetLb)} r={5} fill="var(--color-signal)" />}
        {[0, 12, 24, 36, 48, 60, 72].map((m) => (
          <text key={m} x={x(m)} y={H - 8} fontSize={9.5} textAnchor="middle" fill="var(--color-ink-3)">
            {m === 0 ? "0" : `${m / 12}y`}
          </text>
        ))}
      </svg>
      <figcaption className="mt-1 text-xs text-ink-3">Grey line: a typical lifter of your sex and bodyweight, by years of training.</figcaption>
    </figure>
  );
}
