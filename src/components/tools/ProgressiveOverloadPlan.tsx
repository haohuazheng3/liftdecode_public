"use client";

import { useId, useState } from "react";
import { StallCheckSave } from "@/components/check/StallCheckSave";
import type { CheckLift } from "@/lib/stall-check-shared";
import { epley, headlineOneRepMax } from "@/lib/tools/formulas";
import { DELOAD_WEEK, overloadPlan, strengthPace, type LiftKind, type OverloadMode, type PlanWeek, type TrainingAge } from "@/lib/tools/programs";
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
  Stepper,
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

const LIFTS: Record<string, { label: string; kind: LiftKind; check: CheckLift }> = {
  squat: { label: "Squat", kind: "lower", check: "squat" },
  deadlift: { label: "Deadlift", kind: "lower", check: "deadlift" },
  bench: { label: "Bench press", kind: "upper", check: "bench" },
  press: { label: "Overhead press", kind: "upper", check: "press" },
  row: { label: "Barbell row", kind: "upper", check: "other" },
  hipthrust: { label: "Hip thrust", kind: "lower", check: "other" },
  dbpress: { label: "Dumbbell press", kind: "dumbbell", check: "dbbench" },
  dbother: { label: "Other dumbbell lift", kind: "dumbbell", check: "other" },
  legpress: { label: "Leg press", kind: "machine", check: "legpress" },
  machine: { label: "Machine or cable", kind: "machine", check: "other" },
};
const LIFT_IDS = Object.keys(LIFTS);
const MODES = ["strength", "muscle"] as const;
const AGES = ["new", "some", "long"] as const;
const RANGES = ["5-8", "6-10", "8-12", "12-15"] as const;

const KEY = "ld_tool_overload_v1";
const DEFAULTS = { units: "us", lift: "squat", mode: "strength", weight: "225", reps: "5", sets: "3", range: "8-12", age: "some" };
type State = typeof DEFAULTS;
const sanitize = (s: State): State => ({
  ...s,
  units: oneOf(s.units, UNIT_SYSTEMS, "us"),
  lift: LIFT_IDS.includes(s.lift) ? s.lift : "squat",
  mode: oneOf(s.mode, MODES, "strength"),
  range: oneOf(s.range, RANGES, "8-12"),
  age: oneOf(s.age, AGES, "some"),
});

const MAX_LOAD = { lb: 1500, kg: 700 } as const;

export function ProgressiveOverloadPlan() {
  const [s, set] = useStoredState(KEY, DEFAULTS, sanitize);
  const system = s.units as UnitSystem;
  const unit = weightUnitOf(system);
  const lift = LIFTS[s.lift];
  const mode = s.mode as OverloadMode;
  const age = s.age as TrainingAge;
  const [lo, hi] = s.range.split("-").map(Number) as [number, number];

  const weight = checkRange(s.weight, 1, MAX_LOAD[unit]);
  const reps = checkRange(s.reps, 1, 20, true);
  const sets = checkRange(s.sets, 1, 8, true);
  const plan =
    weight.value !== null && reps.value !== null && sets.value !== null
      ? overloadPlan({ weight: weight.value, reps: reps.value, sets: sets.value, kind: lift.kind, mode, range: [lo, hi], age, unit })
      : [];
  const last = plan.at(-1);
  const startMax = weight.value !== null && reps.value !== null ? estMax(weight.value, reps.value) : null;
  const endMax = last ? estMax(last.weight, last.reps) : null;
  const pace = strengthPace(lift.kind, age, unit);

  const switchUnits = (to: UnitSystem) => {
    if (to === system) return;
    set((prev) => ({ ...convertWeightFields(prev, ["weight"], to), units: to }));
  };

  return (
    <CalcShell label="Progressive overload plan generator" eyebrow="Today's hard set" toggle={<UnitToggle value={system} onChange={switchUnits} />}>
      <FieldGrid>
        <LiftSelect value={s.lift} onChange={(v) => set({ lift: v })} />
        <Segmented
          label="Goal for this lift"
          value={mode}
          onChange={(v) => set({ mode: v })}
          options={[
            { value: "strength", label: "Strength" },
            { value: "muscle", label: "Muscle" },
          ]}
        />
        <NumberField
          label="Weight on your last hard set"
          unit={lift.kind === "dumbbell" ? `${unit} each` : unit}
          value={s.weight}
          onChange={(v) => set({ weight: v })}
          placeholder={unit === "lb" ? "225" : "100"}
          invalid={weight.bad}
          hint={weight.bad ? `Enter a weight between 1 and ${MAX_LOAD[unit]} ${unit}.` : "A set you finished with 1–2 reps left."}
        />
        <Stepper label="Reps you got" value={s.reps} onChange={(v) => set({ reps: v })} min={1} max={20} invalid={reps.bad} />
        <Stepper label="Sets per session" value={s.sets} onChange={(v) => set({ sets: v })} min={1} max={8} invalid={sets.bad} />
        {mode === "muscle" ? (
          <Segmented
            label="Rep range"
            value={s.range as (typeof RANGES)[number]}
            onChange={(v) => set({ range: v })}
            options={RANGES.map((r) => ({ value: r, label: r.replace("-", "–") }))}
          />
        ) : (
          <Segmented
            label="How long you've trained this lift"
            value={age}
            onChange={(v) => set({ age: v })}
            options={[
              { value: "new", label: "< 6 mo" },
              { value: "some", label: "6 mo–2 yr" },
              { value: "long", label: "2 yr +" },
            ]}
          />
        )}
      </FieldGrid>
      {mode === "strength" && reps.value !== null && reps.value > 8 && (
        <Caution>Strength plans work best with sets of 3–8 reps. For sets of {reps.value}, switch the goal to Muscle.</Caution>
      )}

      <ResultPanel label="Twelve-week plan">
        {!plan.length || !last ? (
          <ResultHint>Enter the weight, reps and sets of your last hard set to get twelve weeks of targets.</ResultHint>
        ) : (
          <>
            <BigStat
              label="Week 12 target"
              value={`${fmt(last.weight, 1)} × ${last.reps}`}
              unit={lift.kind === "dumbbell" ? `${unit} each` : unit}
              sub={
                <>
                  {last.sets} sets. {mode === "strength" ? (
                    <>Starts at 90% of today&apos;s weight and adds {fmt(pace.add, 1)} {unit} {pace.everyWeeks === 1 ? "every week" : `every ${pace.everyWeeks} weeks`}.</>
                  ) : (
                    <>One more rep per set each week; at {hi} reps, add weight and drop back to {lo}.</>
                  )}{" "}
                  {startMax && endMax && endMax > startMax && (
                    <>Hit every week and your estimated max goes from {fmt(startMax, 0)} to {fmt(endMax, 0)} {unit}.</>
                  )}
                </>
              }
            />
            <SubHeading>Week by week</SubHeading>
            <DataTable
              caption="Weekly targets"
              head={["Week", "Target", "What changes"]}
              align={["left", "right", "left"]}
              highlightRow={DELOAD_WEEK - 1}
              rows={plan.map((w) => [
                String(w.week),
                <span key="t" className="whitespace-nowrap">
                  {fmt(w.weight, 1)} · {w.sets}×{w.reps}
                </span>,
                <span key="c" className="text-ink-3">
                  {changeLabel(w)}
                </span>,
              ])}
            />
            <Note>Weights in {lift.kind === "dumbbell" ? `${unit} per dumbbell` : unit}. Week 7 is a lighter week on purpose: half the sets at 90% of week 6.</Note>
            <SubHeading>When a week goes wrong</SubHeading>
            <ul className="flex flex-col gap-1.5 text-sm leading-relaxed text-ink-2">
              <li>Missed a target: repeat that week. Don&apos;t skip ahead.</li>
              <li>Missed the same target twice: take 10% off and climb again.</li>
              <li>Week 1 felt hard: you started too heavy. Restart 10% lighter.</li>
            </ul>
            <CopyPlan plan={plan} label={lift.label} unit={lift.kind === "dumbbell" ? `${unit} each` : unit} />
            {startMax !== null && (
              <StallCheckSave lift={lift.check} value={startMax} unit={unit} basis="estimated max" source="progressive-overload-plan" />
            )}
          </>
        )}
        <Sources
          items={[
            { label: "ACSM 2009 progression models (add 2–10% when you beat the target)", href: "https://pubmed.ncbi.nlm.nih.gov/19204579/" },
            { label: "Plotkin et al. 2022 (adding reps or load built similar muscle)", href: "https://pubmed.ncbi.nlm.nih.gov/36199287/" },
          ]}
        />
        <DiagnoseLink detail={`overload:${s.lift}:${mode}`}>Missing targets week after week? Find out why</DiagnoseLink>
      </ResultPanel>
    </CalcShell>
  );
}

function estMax(weight: number, reps: number): number {
  return headlineOneRepMax(weight, reps) ?? epley(weight, reps);
}

function changeLabel(w: PlanWeek): string {
  switch (w.change) {
    case "start":
      return "Start";
    case "weight":
      return `Add weight`;
    case "reps":
      return "One more rep a set";
    case "deload":
      return "Lighter week";
    case "resume":
      return "Pick up after week 6";
    default:
      return "Repeat";
  }
}

function LiftSelect({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const id = useId();
  return (
    <div className="min-w-0">
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium text-ink-2">
        Lift
      </label>
      <select id={id} className="input min-h-12 py-2 text-[0.95rem]" value={value} onChange={(e) => onChange(e.target.value)}>
        {LIFT_IDS.map((k) => (
          <option key={k} value={k}>
            {LIFTS[k].label}
          </option>
        ))}
      </select>
    </div>
  );
}

function CopyPlan({ plan, label, unit }: { plan: PlanWeek[]; label: string; unit: string }) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");
  const copy = async () => {
    const text = [`${label}: 12-week progressive overload plan (${unit})`, ...plan.map((w) => `Week ${w.week}: ${w.weight} × ${w.reps}, ${w.sets} sets${w.deload ? " (lighter week)" : ""}`)].join("\n");
    try {
      await navigator.clipboard.writeText(text);
      setState("copied");
    } catch (e) {
      console.warn("[tools] could not copy the plan", e);
      setState("failed");
    }
  };
  return (
    <div className="mt-5">
      <button type="button" className="btn btn-ghost btn-sm" onClick={copy}>
        {state === "copied" ? "Copied ✓" : "Copy the plan"}
      </button>
      {state === "failed" && <p className="mt-2 text-xs text-alert">Copy is blocked in this browser; select the table instead.</p>}
    </div>
  );
}
