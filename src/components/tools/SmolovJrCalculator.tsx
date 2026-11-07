"use client";

import Link from "next/link";
import { StallCheckSave } from "@/components/check/StallCheckSave";
import { SMOLOV_JR_WEEKLY_REPS, smolovJr, tonnage } from "@/lib/tools/programs";
import {
  BigStat,
  CalcShell,
  Caution,
  DataTable,
  DiagnoseLink,
  FieldGrid,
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

const LIFTS = ["squat", "bench"] as const;
const ADDS = ["small", "big"] as const;
const DAYS = ["Monday", "Wednesday", "Friday", "Saturday"];

const KEY = "ld_tool_smolovjr_v1";
const DEFAULTS = { units: "us", lift: "squat", max: "315", add2: "big", add3: "big" };
type State = typeof DEFAULTS;
const sanitize = (s: State): State => ({
  ...s,
  units: oneOf(s.units, UNIT_SYSTEMS, "us"),
  lift: oneOf(s.lift, LIFTS, "squat"),
  add2: oneOf(s.add2, ADDS, "big"),
  add3: oneOf(s.add3, ADDS, "big"),
});
const MAX_LOAD = { lb: 1200, kg: 550 } as const;
/** Weekly jumps: 5 or 10 lb, 2.5 or 5 kg (Legion's version of the program). */
const JUMP = { lb: { small: 5, big: 10 }, kg: { small: 2.5, big: 5 } } as const;

export function SmolovJrCalculator() {
  const [s, set] = useStoredState(KEY, DEFAULTS, sanitize);
  const system = s.units as UnitSystem;
  const unit = weightUnitOf(system);
  const max = checkRange(s.max, 20, MAX_LOAD[unit]);
  const add2 = JUMP[unit][s.add2 as (typeof ADDS)[number]];
  const add3 = JUMP[unit][s.add3 as (typeof ADDS)[number]];
  const weeks = max.value !== null ? smolovJr(max.value, add2, add3, unit) : [];
  const lift = s.lift as (typeof LIFTS)[number];
  const top = weeks.at(-1)?.at(-1);

  const switchUnits = (to: UnitSystem) => {
    if (to === system) return;
    set((prev) => ({ ...convertWeightFields(prev, ["max"], to), units: to }));
  };
  const addOptions = [
    { value: "small" as const, label: `+${JUMP[unit].small} ${unit}` },
    { value: "big" as const, label: `+${JUMP[unit].big} ${unit}` },
  ];

  return (
    <CalcShell label="Smolov Jr calculator" eyebrow="Your current max" toggle={<UnitToggle value={system} onChange={switchUnits} />}>
      <FieldGrid>
        <Segmented
          label="Lift"
          value={lift}
          onChange={(v) => set({ lift: v })}
          options={[
            { value: "squat", label: "Squat" },
            { value: "bench", label: "Bench press" },
          ]}
        />
        <NumberField
          label="One-rep max"
          unit={unit}
          value={s.max}
          onChange={(v) => set({ max: v })}
          placeholder={unit === "lb" ? "315" : "140"}
          invalid={max.bad}
          hint={
            max.bad ? (
              `Enter a max between 20 and ${MAX_LOAD[unit]} ${unit}.`
            ) : (
              <>
                A recent, honest max. No max? Estimate it in the{" "}
                <Link href="/tools/1rm-calculator" className="underline decoration-ink-4 underline-offset-2 hover:text-ink-2">
                  1RM calculator
                </Link>
                .
              </>
            )
          }
        />
        <Segmented label="Add in week 2" value={s.add2 as (typeof ADDS)[number]} onChange={(v) => set({ add2: v })} options={addOptions} />
        <Segmented label="Add again in week 3" value={s.add3 as (typeof ADDS)[number]} onChange={(v) => set({ add3: v })} options={addOptions} />
      </FieldGrid>
      <Note>Pick the bigger jump only if the week before felt manageable; the smaller one if it was a grind{lift === "bench" ? ", which on the bench is most people" : ""}.</Note>

      <ResultPanel label="Smolov Jr weights">
        {!weeks.length || !top || max.value === null ? (
          <ResultHint>Enter your one-rep max to see all twelve sessions.</ResultHint>
        ) : (
          <>
            <BigStat
              label="Heaviest session: week 3, 10 × 3"
              value={fmt(top.weight, 1)}
              unit={unit}
              sub={
                <>
                  {fmt((top.weight / max.value) * 100, 0)}% of your max for ten triples. Each week is {SMOLOV_JR_WEEKLY_REPS} reps of {lift === "squat" ? "squats" : "bench"}
                  , four days out of seven.
                </>
              }
            />
            {weeks.map((days, w) => (
              <div key={w}>
                <SubHeading>
                  Week {w + 1}
                  {w > 0 ? ` · +${fmt(w === 1 ? add2 : add2 + add3, 1)} ${unit}` : ""} · {fmt(tonnage(days) / 1000, 1)}k {unit} moved
                </SubHeading>
                <DataTable
                  caption={`Smolov Jr week ${w + 1}`}
                  head={["Day", "Sets × reps", `Weight (${unit})`]}
                  rows={days.map((d, i) => [DAYS[i], `${d.sets} × ${d.reps}`, fmt(d.weight, 1)])}
                />
              </div>
            ))}
            <Caution>
              Rest at least four days after week 3 before testing. If you fail a set, keep the same weights next week instead of
              adding.
            </Caution>
            <StallCheckSave lift={lift} value={max.value} unit={unit} basis="estimated max" source="smolov-jr-calculator" />
          </>
        )}
        <Sources
          items={[
            { label: "Smolov Jr program (smolovjr.com)", href: "https://www.smolovjr.com/smolov-squat-program/" },
            { label: "Legion Athletics, Smolov Jr", href: "https://legionathletics.com/smolov-jr/" },
          ]}
        />
        <DiagnoseLink detail={`smolovjr:${lift}`}>Back at the same max after the block? Find out why</DiagnoseLink>
      </ResultPanel>
    </CalcShell>
  );
}
