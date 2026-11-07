"use client";

import { CREATINE_FULL_DAY, CREATINE_LOAD_DAYS, creatinePlan, creatineSaturation } from "@/lib/tools/body";
import { lbToKg } from "@/lib/tools/units";
import {
  BODYWEIGHT_RANGE,
  BigStat,
  CalcShell,
  DiagnoseLink,
  FieldGrid,
  MiniStat,
  MiniStats,
  Note,
  NumberField,
  ResultHint,
  ResultPanel,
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

const APPROACHES = ["steady", "load"] as const;
const DIETS = ["omni", "veg"] as const;
const KEY = "ld_tool_creatine_v1";
const DEFAULTS = { units: "us", weight: "180", approach: "steady", diet: "omni" };
type State = typeof DEFAULTS;
const sanitize = (s: State): State => ({
  ...s,
  units: oneOf(s.units, UNIT_SYSTEMS, "us"),
  approach: oneOf(s.approach, APPROACHES, "steady"),
  diet: oneOf(s.diet, DIETS, "omni"),
});

export function CreatineCalculator() {
  const [s, set] = useStoredState(KEY, DEFAULTS, sanitize);
  const system = s.units as UnitSystem;
  const unit = weightUnitOf(system);
  const weight = checkRange(s.weight, ...BODYWEIGHT_RANGE[unit]);
  const kg = weight.value !== null ? (unit === "kg" ? weight.value : lbToKg(weight.value)) : null;
  const plan = kg !== null ? creatinePlan(kg) : null;
  const load = s.approach === "load";
  const veg = s.diet === "veg";
  const daily = plan ? (plan.daily[0] === plan.daily[1] ? `${plan.daily[0]}` : `${plan.daily[0]}–${plan.daily[1]}`) : "";

  const switchUnits = (to: UnitSystem) => {
    if (to === system) return;
    set((prev) => ({ ...convertWeightFields(prev, ["weight"], to), units: to }));
  };

  return (
    <CalcShell label="Creatine dose calculator" eyebrow="Your body weight" toggle={<UnitToggle value={system} onChange={switchUnits} />}>
      <FieldGrid>
        <NumberField
          label="Bodyweight"
          unit={unit}
          value={s.weight}
          onChange={(v) => set({ weight: v })}
          placeholder={unit === "lb" ? "180" : "80"}
          invalid={weight.bad}
          hint={weight.bad ? `Enter ${BODYWEIGHT_RANGE[unit][0]}–${BODYWEIGHT_RANGE[unit][1]} ${unit}.` : undefined}
        />
        <Segmented
          label="How to start"
          value={s.approach as (typeof APPROACHES)[number]}
          onChange={(v) => set({ approach: v })}
          options={[
            { value: "steady", label: "Same dose daily" },
            { value: "load", label: "Load first" },
          ]}
        />
        <Segmented
          label="Diet"
          value={s.diet as (typeof DIETS)[number]}
          onChange={(v) => set({ diet: v })}
          options={[
            { value: "omni", label: "Eat meat or fish" },
            { value: "veg", label: "Vegetarian or vegan" },
          ]}
        />
      </FieldGrid>

      <ResultPanel label="Your creatine dose">
        {!plan ? (
          <ResultHint>Enter your bodyweight to see your dose.</ResultHint>
        ) : (
          <>
            <BigStat
              label={load ? `After ${CREATINE_LOAD_DAYS[0]}–${CREATINE_LOAD_DAYS[1]} days of loading` : "Every day"}
              value={daily}
              unit="g creatine monohydrate"
              sub={
                plan.daily[1] >= 10 ? (
                  <>At your size, 5 g holds most people; heavier lifters training hard may need up to 10 g to keep stores full.</>
                ) : (
                  <>Any time of day, with or without food. Taking it daily matters far more than timing.</>
                )
              }
            />
            <MiniStats>
              {load ? (
                <>
                  <MiniStat label="Loading, per day" value={String(plan.loadDaily)} unit="g" note={`For ${CREATINE_LOAD_DAYS[0]}–${CREATINE_LOAD_DAYS[1]} days`} />
                  <MiniStat label="Split into" value={`4 × ${fmt(plan.loadDose, 1)}`} unit="g" note="Spread across the day" />
                </>
              ) : (
                <MiniStat label="Muscles full by" value={`day ${CREATINE_FULL_DAY.steady}`} note="About four weeks" />
              )}
              <MiniStat
                label="Early water weight"
                value={load ? (unit === "lb" ? "1–2" : "0.5–1") : "Smaller"}
                unit={load ? unit : undefined}
                note={load ? "In the loading week; it is water inside the muscle" : "Spread over a month"}
              />
            </MiniStats>
            <SubHeading>How fast your muscles fill up</SubHeading>
            <FillChart load={load} />
            {veg && (
              <Note>
                Vegetarians start with lower creatine stores, so they usually see a bigger rise: in one 8-week trial, vegetarians on creatine
                gained more muscle creatine and lean tissue than meat-eaters on the same dose.
              </Note>
            )}
            <Note>
              Monohydrate is the form the research uses. Most scoops hold 3 or 5 g; check your label. If you have kidney disease or take
              medication for it, ask your doctor first.
            </Note>
          </>
        )}
        <Sources
          items={[
            { label: "ISSN position stand, Kreider et al. 2017", href: "https://pmc.ncbi.nlm.nih.gov/articles/PMC5469049/" },
            { label: "Hultman et al. 1996 (loading vs 3 g/day)", href: "https://pubmed.ncbi.nlm.nih.gov/8828669/" },
            { label: "Burke et al. 2003 (vegetarians)", href: "https://pubmed.ncbi.nlm.nih.gov/14600563/" },
          ]}
        />
        <DiagnoseLink detail={`creatine:${s.approach}`}>A month in and nothing has changed? Find out why</DiagnoseLink>
      </ResultPanel>
    </CalcShell>
  );
}

/** Both approaches over 30 days: loading fills in about 6 days, 3–5 g a day in about 28. */
function FillChart({ load }: { load: boolean }) {
  const W = 340;
  const H = 120;
  const pad = { l: 30, r: 10, t: 10, b: 22 };
  const days = 30;
  const x = (d: number) => pad.l + (d / days) * (W - pad.l - pad.r);
  const y = (f: number) => pad.t + (1 - f) * (H - pad.t - pad.b);
  const line = (a: "load" | "steady") =>
    Array.from({ length: days + 1 }, (_, d) => `${d ? "L" : "M"}${x(d).toFixed(1)},${y(creatineSaturation(d, a)).toFixed(1)}`).join(" ");
  return (
    <figure>
      <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label="Muscle creatine fills in about 6 days with loading and about 28 days at 3 to 5 grams a day">
        <line x1={pad.l} x2={W - pad.r} y1={y(1)} y2={y(1)} stroke="currentColor" opacity={0.12} />
        <text x={pad.l - 4} y={y(1) + 3} textAnchor="end" fontSize={9.5} fill="var(--color-ink-3)">
          full
        </text>
        <text x={pad.l - 4} y={y(0) + 3} textAnchor="end" fontSize={9.5} fill="var(--color-ink-3)">
          start
        </text>
        <path d={line("steady")} fill="none" stroke={load ? "var(--color-ink-3)" : "var(--color-signal)"} strokeWidth={load ? 1.5 : 2.5} />
        <path d={line("load")} fill="none" stroke={load ? "var(--color-signal)" : "var(--color-ink-3)"} strokeWidth={load ? 2.5 : 1.5} strokeDasharray={load ? undefined : "4 3"} />
        {[0, 7, 14, 21, 28].map((d) => (
          <text key={d} x={x(d)} y={H - 6} textAnchor="middle" fontSize={9.5} fill="var(--color-ink-3)">
            {d === 0 ? "day 0" : `${d}`}
          </text>
        ))}
      </svg>
      <figcaption className="mt-1 text-xs text-ink-3">
        {load ? "Amber: loading, full in about a week. Grey: the same dose daily, full in about four." : "Amber: the same dose daily, full in about four weeks. Grey: loading, about one."} Both end at
        the same level.
      </figcaption>
    </figure>
  );
}
