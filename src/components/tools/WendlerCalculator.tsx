"use client";

import { useState } from "react";
import { headlineOneRepMax } from "@/lib/tools/formulas";
import {
  LIFTS_531,
  W531_WEEKS,
  repsToBeat,
  supplemental531,
  tmIncrement,
  trainingMax,
  wendlerWeek,
  type Lift531,
  type Supplemental531,
} from "@/lib/tools/programs";
import { convertWeightInput, type WeightUnit } from "@/lib/tools/units";
import {
  CalcShell,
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
  fmt,
  oneOf,
  useStoredState,
  weightUnitOf,
  type UnitSystem,
} from "./shared";

const LABEL: Record<Lift531, string> = { squat: "Squat", bench: "Bench press", deadlift: "Deadlift", press: "Overhead press" };
const INPUTS = ["max", "set"] as const;
const TMS = ["0.9", "0.85"] as const;
const SUPPS = ["bbb", "fsl", "none"] as const;
const BBB = ["0.5", "0.6"] as const;
const WEEKS = ["0", "1", "2", "3"] as const;

const KEY = "ld_tool_531_v1";
const DEFAULTS = {
  units: "us",
  input: "max",
  squatMax: "315",
  benchMax: "225",
  deadliftMax: "405",
  pressMax: "135",
  squatW: "275",
  squatR: "5",
  benchW: "195",
  benchR: "5",
  deadliftW: "355",
  deadliftR: "5",
  pressW: "115",
  pressR: "5",
  tm: "0.9",
  supp: "bbb",
  bbb: "0.5",
  week: "0",
};
type State = typeof DEFAULTS;
const sanitize = (s: State): State => ({
  ...s,
  units: oneOf(s.units, UNIT_SYSTEMS, "us"),
  input: oneOf(s.input, INPUTS, "max"),
  tm: oneOf(s.tm, TMS, "0.9"),
  supp: oneOf(s.supp, SUPPS, "bbb"),
  bbb: oneOf(s.bbb, BBB, "0.5"),
  week: oneOf(s.week, WEEKS, "0"),
});
const WEIGHT_FIELDS = LIFTS_531.flatMap((l) => [`${l}Max`, `${l}W`] as (keyof State)[]);
const MAX_LOAD = { lb: 1500, kg: 700 } as const;

export function WendlerCalculator() {
  const [s, set] = useStoredState(KEY, DEFAULTS, sanitize);
  const system = s.units as UnitSystem;
  const unit = weightUnitOf(system);
  const tmPct = Number(s.tm);
  const week = Number(s.week);
  const supp = s.supp as Supplemental531;

  const maxes = Object.fromEntries(
    LIFTS_531.map((l) => {
      if (s.input === "max") return [l, checkRange(s[`${l}Max` as keyof State], 1, MAX_LOAD[unit])];
      const w = checkRange(s[`${l}W` as keyof State], 1, MAX_LOAD[unit]);
      const r = checkRange(s[`${l}R` as keyof State], 1, 12, true);
      const est = w.value !== null && r.value !== null ? headlineOneRepMax(w.value, r.value) : null;
      return [l, { value: est, bad: w.bad || r.bad }];
    }),
  ) as Record<Lift531, { value: number | null; bad: boolean }>;
  const ready = LIFTS_531.filter((l) => maxes[l].value !== null);

  const switchUnits = (to: UnitSystem) => {
    if (to === system) return;
    const from = unit;
    const next = weightUnitOf(to);
    set((prev) => {
      const patch: Partial<State> = { units: to };
      for (const f of WEIGHT_FIELDS) (patch as Record<string, string>)[f] = convertWeightInput(prev[f], from, next, 1);
      return patch;
    });
  };

  return (
    <CalcShell label="5/3/1 calculator" eyebrow="Your maxes" toggle={<UnitToggle value={system} onChange={switchUnits} />}>
      <Segmented
        label="Enter"
        value={s.input as (typeof INPUTS)[number]}
        onChange={(v) => set({ input: v })}
        options={[
          { value: "max", label: "One-rep maxes" },
          { value: "set", label: "A recent hard set" },
        ]}
      />
      <div className="mt-4">
        <FieldGrid>
          {LIFTS_531.map((l) =>
            s.input === "max" ? (
              <NumberField
                key={l}
                label={`${LABEL[l]} max`}
                unit={unit}
                value={s[`${l}Max` as keyof State]}
                onChange={(v) => set({ [`${l}Max`]: v } as Partial<State>)}
                invalid={maxes[l].bad}
                optional
              />
            ) : (
              <SetInput
                key={l}
                label={LABEL[l]}
                unit={unit}
                weight={s[`${l}W` as keyof State]}
                reps={s[`${l}R` as keyof State]}
                onWeight={(v) => set({ [`${l}W`]: v } as Partial<State>)}
                onReps={(v) => set({ [`${l}R`]: v } as Partial<State>)}
                invalid={maxes[l].bad}
              />
            ),
          )}
        </FieldGrid>
      </div>
      <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Segmented
          label="Training max"
          value={s.tm as (typeof TMS)[number]}
          onChange={(v) => set({ tm: v })}
          options={[
            { value: "0.9", label: "90% (original)" },
            { value: "0.85", label: "85% (lighter)" },
          ]}
        />
        <Segmented
          label="After the main sets"
          value={supp}
          onChange={(v) => set({ supp: v })}
          options={[
            { value: "bbb", label: "BBB 5×10" },
            { value: "fsl", label: "FSL 5×5" },
            { value: "none", label: "None" },
          ]}
        />
      </div>
      {supp === "bbb" && (
        <div className="mt-4 sm:w-1/2 sm:pr-2">
          <Segmented
            label="Boring But Big weight"
            value={s.bbb as (typeof BBB)[number]}
            onChange={(v) => set({ bbb: v })}
            options={[
              { value: "0.5", label: "50% of TM" },
              { value: "0.6", label: "60% of TM" },
            ]}
          />
        </div>
      )}

      <ResultPanel label="Your 5/3/1 weights">
        <Segmented
          label="Week"
          value={s.week as (typeof WEEKS)[number]}
          onChange={(v) => set({ week: v })}
          columns={4}
          options={W531_WEEKS.map((w, i) => ({ value: String(i) as (typeof WEEKS)[number], label: `Wk ${i + 1}` }))}
        />
        <p className="mt-3 text-sm text-ink-3">{W531_WEEKS[week].label}{week === 3 ? ": light sets, no + set, no supplemental work." : "."}</p>
        {ready.length === 0 ? (
          <ResultHint>Enter at least one lift to see its weights.</ResultHint>
        ) : (
          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
            {ready.map((l) => (
              <LiftCard key={l} lift={l} max={maxes[l].value as number} tmPct={tmPct} week={week} supp={supp} bbbPct={Number(s.bbb)} unit={unit} />
            ))}
          </div>
        )}
        <Note>
          Every weight is a percentage of the training max, rounded to {unit === "lb" ? "5 lb" : "2.5 kg"}. After week 4, raise the
          training max by {unit === "lb" ? "5 lb for bench and press, 10 lb" : "2.5 kg for bench and press, 5 kg"} for squat and
          deadlift, as long as every + set hit its minimum.
        </Note>
        {ready.length > 0 && <CopyCycle maxes={maxes} tmPct={tmPct} supp={supp} bbbPct={Number(s.bbb)} unit={unit} />}
        <Sources
          items={[
            { label: "Wendler, 5/3/1: How to Build Pure Strength", href: "https://t-nation.com/t/5-3-1-how-to-build-pure-strength/281694" },
            { label: "Wendler, Boring But Big (50–60% of TM)", href: "https://www.jimwendler.com/blogs/jimwendler-com/101077382-boring-but-big" },
            { label: "Wendler, The Training Max", href: "https://www.jimwendler.com/blogs/jimwendler-com/101082310-the-training-max-what-you-need-to-know" },
          ]}
        />
        <DiagnoseLink detail={`531:week${week + 1}`}>Training max stuck for two cycles? Find out why</DiagnoseLink>
      </ResultPanel>
    </CalcShell>
  );
}

function SetInput({
  label,
  unit,
  weight,
  reps,
  onWeight,
  onReps,
  invalid,
}: {
  label: string;
  unit: WeightUnit;
  weight: string;
  reps: string;
  onWeight: (v: string) => void;
  onReps: (v: string) => void;
  invalid: boolean;
}) {
  return (
    <fieldset className="min-w-0">
      <legend className="mb-1.5 block text-sm font-medium text-ink-2">{label}</legend>
      <div className="grid grid-cols-[1fr_6.5rem] gap-2">
        <NumberField label="Weight" unit={unit} value={weight} onChange={onWeight} invalid={invalid} />
        <NumberField label="Reps" value={reps} onChange={onReps} integer invalid={invalid} />
      </div>
    </fieldset>
  );
}

function LiftCard({
  lift,
  max,
  tmPct,
  week,
  supp,
  bbbPct,
  unit,
}: {
  lift: Lift531;
  max: number;
  tmPct: number;
  week: number;
  supp: Supplemental531;
  bbbPct: number;
  unit: WeightUnit;
}) {
  const tm = trainingMax(max, tmPct);
  const sets = wendlerWeek(tm, week, unit);
  const extra = supplemental531(supp, tm, week, unit, bbbPct);
  const top = sets.at(-1);
  const beat = top?.amrap ? repsToBeat(max, top.weight) : null;
  return (
    <div className="min-w-0 rounded-2xl border border-line bg-white/[0.02] p-3.5">
      <div className="flex items-baseline justify-between gap-2">
        <div className="font-semibold text-ink">{LABEL[lift]}</div>
        <div className="font-mono text-[0.68rem] uppercase tracking-[0.12em] text-ink-3">
          TM {fmt(tm, 1)} {unit}
        </div>
      </div>
      <ol className="mt-2.5 flex flex-col gap-1.5">
        {sets.map((b, i) => (
          <li key={i} className="flex items-baseline justify-between gap-3 tabular-nums">
            <span className="text-sm text-ink-3">{Math.round((b.pct ?? 0) * 100)}%</span>
            <span>
              <span className="display text-2xl font-extrabold text-ink">{fmt(b.weight, 1)}</span>
              <span className="ml-1.5 font-mono text-sm text-ink-2">
                × {b.reps}
                {b.amrap ? "+" : ""}
              </span>
            </span>
          </li>
        ))}
      </ol>
      {beat !== null && top && (
        <p className="mt-2.5 text-xs leading-relaxed text-ink-3">
          {beat <= top.reps ? (
            <>Hitting the minimum already beats your current max.</>
          ) : (
            <>
              <span className="font-semibold text-signal">{beat} reps</span> on the + set beats your current max of {fmt(max, 0)} {unit}.
            </>
          )}
        </p>
      )}
      {extra && (
        <p className="mt-2 border-t border-line pt-2 text-sm text-ink-2">
          Then {extra.sets} × {extra.reps} at <span className="font-semibold text-ink tabular-nums">{fmt(extra.weight, 1)} {unit}</span>
        </p>
      )}
      <p className="mt-2 text-xs text-ink-3">
        Next cycle TM: {fmt(tm + tmIncrement(lift, unit), 1)} {unit}
      </p>
    </div>
  );
}

function CopyCycle({
  maxes,
  tmPct,
  supp,
  bbbPct,
  unit,
}: {
  maxes: Record<Lift531, { value: number | null }>;
  tmPct: number;
  supp: Supplemental531;
  bbbPct: number;
  unit: WeightUnit;
}) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");
  const copy = async () => {
    const lines: string[] = [`5/3/1 cycle (${unit}), training max ${Math.round(tmPct * 100)}%`];
    for (const l of LIFTS_531) {
      const max = maxes[l].value;
      if (max === null) continue;
      const tm = trainingMax(max, tmPct);
      lines.push("", `${LABEL[l]} (TM ${fmt(tm, 1)})`);
      W531_WEEKS.forEach((w, i) => {
        const main = wendlerWeek(tm, i, unit).map((b) => `${b.weight}×${b.reps}${b.amrap ? "+" : ""}`).join(", ");
        const extra = supplemental531(supp, tm, i, unit, bbbPct);
        lines.push(`Week ${i + 1}: ${main}${extra ? `; then ${extra.sets}×${extra.reps} @ ${extra.weight}` : ""}`);
      });
    }
    try {
      await navigator.clipboard.writeText(lines.join("\n"));
      setState("copied");
    } catch (e) {
      console.warn("[tools] could not copy the cycle", e);
      setState("failed");
    }
  };
  return (
    <div className="mt-4">
      <SubHeading>Take it to the gym</SubHeading>
      <button type="button" className="btn btn-ghost btn-sm" onClick={copy}>
        {state === "copied" ? "Copied ✓" : "Copy all four weeks"}
      </button>
      {state === "failed" && <p className="mt-2 text-xs text-alert">Copy is blocked in this browser.</p>}
    </div>
  );
}
