"use client";

import { BERKHAN_BF, berkhanStageKg, caseyButtMaxLbmLb, kouriMaxFfmKg, weightAtBodyFat, yearsToGain } from "@/lib/tools/body";
import { cmToIn, inToCm, kgToLb, lbToKg, parseNumber, roundTo } from "@/lib/tools/units";
import {
  BODYWEIGHT_RANGE,
  BigStat,
  CalcShell,
  DataTable,
  DiagnoseLink,
  FieldGrid,
  HeightField,
  MiniStat,
  MiniStats,
  Note,
  NumberField,
  ProgressBar,
  ResultHint,
  ResultPanel,
  Segmented,
  Sources,
  SubHeading,
  UNIT_SYSTEMS,
  UnitToggle,
  checkHeight,
  checkRange,
  convertHeightFields,
  convertWeightFields,
  fmt,
  oneOf,
  useStoredState,
  weightUnitOf,
  type UnitSystem,
} from "./shared";

const BF_SHOW = ["10", "12", "15"] as const;
const YEARS = ["0", "1", "2", "3"] as const;
const KEY = "ld_tool_potential_v1";
const DEFAULTS = { units: "us", ft: "5", inch: "10", cm: "178", weight: "175", bf: "15", wrist: "7", ankle: "9", show: "10", years: "1" };
type State = typeof DEFAULTS;
const sanitize = (s: State): State => ({ ...s, units: oneOf(s.units, UNIT_SYSTEMS, "us"), show: oneOf(s.show, BF_SHOW, "10"), years: oneOf(s.years, YEARS, "1") });

/** Wrist and ankle ranges, in the unit shown. */
const WRIST: Record<UnitSystem, [number, number]> = { us: [5, 9], metric: [12.5, 23] };
const ANKLE: Record<UnitSystem, [number, number]> = { us: [6.5, 12], metric: [16.5, 30] };

export function MusclePotentialCalculator() {
  const [s, set] = useStoredState(KEY, DEFAULTS, sanitize);
  const system = s.units as UnitSystem;
  const unit = weightUnitOf(system);
  const lenUnit = system === "us" ? "in" : "cm";
  const toKg = (v: number) => (unit === "kg" ? v : lbToKg(v));
  const fromKg = (v: number) => (unit === "kg" ? v : kgToLb(v));

  const height = checkHeight(system, s);
  const weight = checkRange(s.weight, ...BODYWEIGHT_RANGE[unit]);
  const bf = checkRange(s.bf, 3, 50);
  const wrist = checkRange(s.wrist, ...WRIST[system]);
  const ankle = checkRange(s.ankle, ...ANKLE[system]);
  const show = Number(s.show);

  const hCm = height.value;
  const methods: { name: string; leanKg: number; note: string }[] = [];
  if (hCm !== null) {
    if (wrist.value !== null && ankle.value !== null) {
      const hIn = cmToIn(hCm);
      const wIn = system === "us" ? wrist.value : cmToIn(wrist.value);
      const aIn = system === "us" ? ankle.value : cmToIn(ankle.value);
      methods.push({ name: "Casey Butt", leanKg: lbToKg(caseyButtMaxLbmLb(hIn, wIn, aIn, show)), note: "height, wrist, ankle" });
    }
    methods.push({ name: "Berkhan", leanKg: berkhanStageKg(hCm) * (1 - BERKHAN_BF / 100), note: "height − 100" });
    methods.push({ name: "FFMI 25", leanKg: kouriMaxFfmKg(hCm), note: "Kouri ceiling" });
  }
  const avgLean = methods.length ? methods.reduce((t, m) => t + m.leanKg, 0) / methods.length : null;
  const nowLean = weight.value !== null && bf.value !== null ? toKg(weight.value) * (1 - bf.value / 100) : null;
  const share = avgLean && nowLean ? nowLean / avgLean : null;
  const left = avgLean && nowLean ? avgLean - nowLean : null;
  const years = left !== null && left > 0 ? yearsToGain(left, Number(s.years)) : null;

  const switchUnits = (to: UnitSystem) => {
    if (to === system) return;
    const conv = (raw: string) => {
      const n = parseNumber(raw);
      if (n === null) return raw;
      return String(roundTo(to === "metric" ? inToCm(n) : cmToIn(n), 1));
    };
    set((prev) => ({
      ...convertWeightFields(prev, ["weight"], to),
      ...convertHeightFields(system, to, prev),
      wrist: conv(prev.wrist),
      ankle: conv(prev.ankle),
      units: to,
    }));
  };

  return (
    <CalcShell label="Muscle potential calculator" eyebrow="Your frame and your build" toggle={<UnitToggle value={system} onChange={switchUnits} withHeight />}>
      <FieldGrid>
        <HeightField system={system} value={s} onChange={(p) => set(p)} invalid={height.bad} hint={height.bad ? "Enter a height between 120 and 230 cm." : undefined} />
        <NumberField label="Bodyweight" unit={unit} value={s.weight} onChange={(v) => set({ weight: v })} invalid={weight.bad} />
        <NumberField label="Body fat" unit="%" value={s.bf} onChange={(v) => set({ bf: v })} invalid={bf.bad} hint={bf.bad ? "Enter 3–50%." : "A good estimate is fine."} />
        <Segmented
          label="Years of serious training"
          value={s.years as (typeof YEARS)[number]}
          onChange={(v) => set({ years: v })}
          options={[
            { value: "0", label: "< 1" },
            { value: "1", label: "1–2" },
            { value: "2", label: "2–3" },
            { value: "3", label: "3 +" },
          ]}
        />
        <NumberField
          label="Wrist"
          unit={lenUnit}
          value={s.wrist}
          onChange={(v) => set({ wrist: v })}
          optional
          invalid={wrist.bad}
          hint="Smallest point, on the hand side of the wrist bone."
        />
        <NumberField label="Ankle" unit={lenUnit} value={s.ankle} onChange={(v) => set({ ankle: v })} optional invalid={ankle.bad} hint="Smallest point, above the ankle bone." />
      </FieldGrid>

      <ResultPanel label="Your natural muscle potential">
        {avgLean === null ? (
          <ResultHint>Enter your height to see your natural maximum.</ResultHint>
        ) : (
          <>
            <Segmented
              label="Show body weight at"
              value={s.show as (typeof BF_SHOW)[number]}
              onChange={(v) => set({ show: v })}
              options={BF_SHOW.map((v) => ({ value: v, label: `${v}% fat` }))}
            />
            <div className="mt-5">
              <BigStat
                label={`Natural max at ${show}% body fat`}
                value={fmt(fromKg(weightAtBodyFat(avgLean, show)), 0)}
                unit={unit}
                sub={
                  <>
                    About {fmt(fromKg(avgLean), 0)} {unit} of lean mass, the average of {methods.length} methods. Built from drug-free men;
                    women carry less lean mass at the same height.
                  </>
                }
              />
            </div>
            <SubHeading>Each method</SubHeading>
            <DataTable
              caption="Natural maximum by method"
              head={["Method", `Lean mass (${unit})`, `At ${show}% fat`]}
              rows={methods.map((m) => [
                <span key="m">
                  {m.name} <span className="text-xs text-ink-3">({m.note})</span>
                </span>,
                fmt(fromKg(m.leanKg), 0),
                fmt(fromKg(weightAtBodyFat(m.leanKg, show)), 0),
              ])}
            />
            {methods.length < 3 && <Note>Add your wrist and ankle to include Casey Butt&apos;s formula, the only one that reads your frame.</Note>}
            {share !== null && left !== null && (
              <>
                <SubHeading>How far you are</SubHeading>
                <ProgressBar value={share} label="Share of your natural lean mass reached" />
                <MiniStats>
                  <MiniStat label="Reached" value={`${fmt(Math.min(share, 1.2) * 100, 0)}%`} note="of the average max" />
                  <MiniStat label="Lean mass left" value={left > 0 ? fmt(fromKg(left), 0) : "0"} unit={unit} />
                  <MiniStat label="At a typical pace" value={years === null ? "—" : years >= 15 ? "15 +" : fmt(years, 1)} unit="years" />
                </MiniStats>
                <Note>
                  {left <= 0
                    ? "You are at or past these estimates: from here, progress is measured in pounds per year."
                    : "Years assume typical gains for your training age: about 20–25 lb of lean mass in year one, half that in year two, then a few pounds a year."}
                </Note>
              </>
            )}
          </>
        )}
        <Sources
          items={[
            { label: "Casey Butt, maximum muscular bodyweight (archived)", href: "https://web.archive.org/web/2020/http://www.weightrainer.net/potential.html" },
            { label: "Berkhan, maximum muscular potential", href: "https://leangains.com/maximum-muscular-potential/" },
            { label: "Kouri et al. 1995 (FFMI 25)", href: "https://pubmed.ncbi.nlm.nih.gov/7496846/" },
          ]}
        />
        <DiagnoseLink detail={`potential:${share ? Math.round(share * 100) : "na"}`}>Far from your max and still not growing? Find out why</DiagnoseLink>
      </ResultPanel>
    </CalcShell>
  );
}
