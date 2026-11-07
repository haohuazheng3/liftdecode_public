"use client";

import { useState } from "react";
import { StallCheckSave } from "@/components/check/StallCheckSave";
import { headlineOneRepMax } from "@/lib/tools/formulas";
import { BENCH_ATTEMPT_PCT, BENCH_BLOCK, BENCH_TEST_STEPS, benchWeek, type BenchDay } from "@/lib/tools/programs";
import { LOAD_STEP, roundToStep, type WeightUnit } from "@/lib/tools/units";
import {
  BigStat,
  CalcShell,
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

const INPUTS = ["max", "set"] as const;
const DAY_COUNTS = ["2", "3"] as const;
const WEEKS = ["0", "1", "2", "3", "4", "5", "6", "7"] as const;
const DAY_INFO: Record<BenchDay, { name: string; how: string }> = {
  heavy: { name: "Heavy day", how: "Leave about two reps in the tank on every set." },
  volume: { name: "Volume day", how: "Smooth reps, two or three left in the tank." },
  paused: { name: "Paused day", how: "Pause each rep on the chest for a full second." },
};

const KEY = "ld_tool_benchprog_v1";
const DEFAULTS = { units: "us", input: "max", max: "225", weight: "185", reps: "5", days: "3", week: "0" };
type State = typeof DEFAULTS;
const sanitize = (s: State): State => ({
  ...s,
  units: oneOf(s.units, UNIT_SYSTEMS, "us"),
  input: oneOf(s.input, INPUTS, "max"),
  days: oneOf(s.days, DAY_COUNTS, "3"),
  week: oneOf(s.week, WEEKS, "0"),
});
const MAX_LOAD = { lb: 1000, kg: 450 } as const;

export function BenchProgramCalculator() {
  const [s, set] = useStoredState(KEY, DEFAULTS, sanitize);
  const system = s.units as UnitSystem;
  const unit = weightUnitOf(system);
  const days = Number(s.days) as 2 | 3;
  const week = Number(s.week);

  const maxField = checkRange(s.max, 20, MAX_LOAD[unit]);
  const w = checkRange(s.weight, 20, MAX_LOAD[unit]);
  const r = checkRange(s.reps, 1, 12, true);
  const oneRm = s.input === "max" ? maxField.value : w.value !== null && r.value !== null ? headlineOneRepMax(w.value, r.value) : null;
  const sessions = oneRm !== null ? benchWeek(oneRm, week, days, unit) : [];
  const attempt = oneRm !== null ? roundToStep(oneRm * BENCH_ATTEMPT_PCT, LOAD_STEP[unit]) : null;

  const switchUnits = (to: UnitSystem) => {
    if (to === system) return;
    set((prev) => ({ ...convertWeightFields(prev, ["max", "weight"], to), units: to }));
  };

  return (
    <CalcShell label="Bench press program generator" eyebrow="Your bench today" toggle={<UnitToggle value={system} onChange={switchUnits} />}>
      <FieldGrid>
        <Segmented
          label="Enter"
          value={s.input as (typeof INPUTS)[number]}
          onChange={(v) => set({ input: v })}
          options={[
            { value: "max", label: "My 1RM" },
            { value: "set", label: "A hard set" },
          ]}
        />
        <Segmented
          label="Bench days a week"
          value={s.days as (typeof DAY_COUNTS)[number]}
          onChange={(v) => set({ days: v })}
          options={[
            { value: "2", label: "2 days" },
            { value: "3", label: "3 days" },
          ]}
        />
        {s.input === "max" ? (
          <NumberField
            label="One-rep max"
            unit={unit}
            value={s.max}
            onChange={(v) => set({ max: v })}
            placeholder={unit === "lb" ? "225" : "100"}
            invalid={maxField.bad}
            hint={maxField.bad ? `Enter a max between 20 and ${MAX_LOAD[unit]} ${unit}.` : "A recent, clean single, not a hope."}
          />
        ) : (
          <>
            <NumberField label="Weight" unit={unit} value={s.weight} onChange={(v) => set({ weight: v })} invalid={w.bad} />
            <Stepper label="Reps" value={s.reps} onChange={(v) => set({ reps: v })} min={1} max={12} invalid={r.bad} />
          </>
        )}
      </FieldGrid>

      <ResultPanel label="Eight-week bench program">
        {oneRm === null || attempt === null ? (
          <ResultHint>Enter your max, or a hard set, to build the eight weeks.</ResultHint>
        ) : (
          <>
            <BigStat
              label="Week 8 attempt"
              value={fmt(attempt, 1)}
              unit={unit}
              sub={
                <>
                  2.5% over your {s.input === "max" ? "" : "estimated "}max of {fmt(oneRm, 0)} {unit}. Build for three weeks, back off in
                  week 4, push in weeks 5–7, test in week 8.
                </>
              }
            />
            <div className="mt-5">
              <Segmented
                label="Week"
                value={s.week as (typeof WEEKS)[number]}
                onChange={(v) => set({ week: v })}
                columns={4}
                options={WEEKS.map((k) => ({ value: k, label: `Wk ${Number(k) + 1}` }))}
              />
            </div>
            <SubHeading>
              Week {week + 1} · {BENCH_BLOCK[week].label}
            </SubHeading>
            {week === 7 ? (
              <TestWeek oneRm={oneRm} attempt={attempt} unit={unit} light={sessions[0]?.block.weight ?? null} />
            ) : (
              <ul className="flex flex-col gap-2.5">
                {sessions.map(({ day, block }) => (
                  <li key={day} className="min-w-0 rounded-2xl border border-line bg-white/[0.02] p-3.5">
                    <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                      <span className="font-semibold text-ink">{DAY_INFO[day].name}</span>
                      <span className="tabular-nums">
                        <span className="display text-2xl font-extrabold text-ink">{fmt(block.weight, 1)}</span>
                        <span className="ml-1 font-mono text-xs uppercase text-ink-3">{unit}</span>
                        <span className="ml-2 font-mono text-sm text-ink-2">
                          {block.sets} × {block.reps}
                        </span>
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-ink-3">
                      {Math.round((block.pct ?? 0) * 1000) / 10}% of max. {DAY_INFO[day].how}
                    </p>
                  </li>
                ))}
              </ul>
            )}
            <Note>
              Two days a week: heavy and volume, at least two days apart. Three: add the paused day. Add rows, pull-ups and triceps work
              after benching.
            </Note>
            <CopyProgram oneRm={oneRm} days={days} unit={unit} attempt={attempt} />
            <StallCheckSave lift="bench" value={oneRm} unit={unit} basis="estimated max" source="bench-press-program" />
          </>
        )}
        <Sources
          items={[
            { label: "NSCA training load chart", href: "https://www.nsca.com/contentassets/61d813865e264c6e852cadfe247eae52/nsca_training_load_chart.pdf" },
            { label: "Grgic et al. 2018, training frequency and strength", href: "https://pubmed.ncbi.nlm.nih.gov/29470825/" },
            { label: "Williams et al. 2017, periodised vs. unvaried training", href: "https://pubmed.ncbi.nlm.nih.gov/28497285/" },
          ]}
        />
        <DiagnoseLink detail={`benchprog:week${week + 1}`}>Bench still stuck after eight weeks? Find out why</DiagnoseLink>
      </ResultPanel>
    </CalcShell>
  );
}

function TestWeek({ oneRm, attempt, unit, light }: { oneRm: number; attempt: number; unit: WeightUnit; light: number | null }) {
  return (
    <div className="min-w-0 rounded-2xl border border-signal/30 bg-signal/[0.05] p-3.5">
      {light !== null && (
        <p className="text-sm text-ink-2">
          Early in the week: 3 × 3 at <span className="font-semibold text-ink tabular-nums">{fmt(light, 1)} {unit}</span>, nothing else
          heavy. Two or three days later, test:
        </p>
      )}
      <ol className="mt-3 flex flex-col gap-1.5 tabular-nums">
        {BENCH_TEST_STEPS.map((st, i) => (
          <li key={i} className="flex items-baseline justify-between gap-3 text-sm">
            <span className="text-ink-3">{Math.round(st.pct * 1000) / 10}%</span>
            <span className="text-ink">
              {fmt(roundToStep(oneRm * st.pct, LOAD_STEP[unit]), 1)} {unit} × {st.reps}
            </span>
          </li>
        ))}
        <li className="flex items-baseline justify-between gap-3 border-t border-line pt-1.5 text-sm">
          <span className="font-semibold text-signal">New max attempt</span>
          <span className="font-semibold text-ink">
            {fmt(attempt, 1)} {unit} × 1
          </span>
        </li>
      </ol>
      <p className="mt-2 text-xs text-ink-3">Rest three to five minutes between the heavy singles. If 92.5% moved slowly, repeat your old max instead.</p>
    </div>
  );
}

function CopyProgram({ oneRm, days, unit, attempt }: { oneRm: number; days: 2 | 3; unit: WeightUnit; attempt: number }) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");
  const copy = async () => {
    const lines = [`8-week bench program from a ${fmt(oneRm, 0)} ${unit} max`];
    BENCH_BLOCK.forEach((wk, i) => {
      if (i === 7) {
        lines.push(`Week 8 (test): work up to ${fmt(attempt, 1)} ${unit}`);
        return;
      }
      const parts = benchWeek(oneRm, i, days, unit).map(({ day, block }) => `${DAY_INFO[day].name.split(" ")[0]} ${block.sets}×${block.reps} @ ${block.weight}`);
      lines.push(`Week ${i + 1} (${wk.label}): ${parts.join("; ")}`);
    });
    try {
      await navigator.clipboard.writeText(lines.join("\n"));
      setState("copied");
    } catch (e) {
      console.warn("[tools] could not copy the program", e);
      setState("failed");
    }
  };
  return (
    <div className="mt-4">
      <button type="button" className="btn btn-ghost btn-sm" onClick={copy}>
        {state === "copied" ? "Copied ✓" : "Copy all eight weeks"}
      </button>
      {state === "failed" && <p className="mt-2 text-xs text-alert">Copy is blocked in this browser.</p>}
    </div>
  );
}
