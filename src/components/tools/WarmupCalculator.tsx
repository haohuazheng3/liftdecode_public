"use client";

import { BAR_PRESETS, PLATE_SETS, solvePlates } from "@/lib/tools/formulas";
import { warmupLadder, warmupSets, type SetBlock } from "@/lib/tools/programs";
import { LOAD_STEP, convertWeight, parseNumber, roundToStep, type WeightUnit } from "@/lib/tools/units";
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
  Stepper,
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

const KEY = "ld_tool_warmup_v1";
type BarKey = "45" | "35" | "20" | "15";
const DEFAULTS = { units: "us", weight: "315", reps: "5", bar: "45" };
type State = typeof DEFAULTS;
const sanitize = (s: State): State => {
  const units = oneOf(s.units, UNIT_SYSTEMS, "us");
  const allowed = BAR_PRESETS[weightUnitOf(units)].map(String);
  return { ...s, units, bar: allowed.includes(s.bar) ? s.bar : allowed[0] };
};
const MAX_LOAD = { lb: 1200, kg: 550 } as const;
const BAR_SWAP: Record<string, string> = { "45": "20", "35": "15", "20": "45", "15": "35" };

export function WarmupCalculator() {
  const [s, set] = useStoredState(KEY, DEFAULTS, sanitize);
  const system = s.units as UnitSystem;
  const unit = weightUnitOf(system);
  const bar = parseNumber(s.bar) ?? BAR_PRESETS[unit][0];
  const weight = checkRange(s.weight, 1, MAX_LOAD[unit]);
  const reps = checkRange(s.reps, 1, 20, true);
  const sets = weight.value !== null && reps.value !== null ? warmupSets(weight.value, reps.value, bar, unit) : [];
  const ladder = reps.value !== null ? warmupLadder(reps.value) : "heavy";

  const switchUnits = (to: UnitSystem) => {
    if (to === system) return;
    const next = weightUnitOf(to);
    set((prev) => {
      const n = parseNumber(prev.weight);
      return {
        units: to,
        weight: n === null ? prev.weight : String(roundToStep(convertWeight(n, unit, next), LOAD_STEP[next])),
        bar: BAR_SWAP[prev.bar] ?? String(BAR_PRESETS[next][0]),
      };
    });
  };

  return (
    <CalcShell label="Warm-up sets calculator" eyebrow="Your working set" toggle={<UnitToggle value={system} onChange={switchUnits} />}>
      <FieldGrid>
        <NumberField
          label="Working weight"
          unit={unit}
          value={s.weight}
          onChange={(v) => set({ weight: v })}
          placeholder={unit === "lb" ? "315" : "140"}
          invalid={weight.bad}
          hint={weight.bad ? `Enter a weight between 1 and ${MAX_LOAD[unit]} ${unit}.` : "The weight of your first working set."}
        />
        <Stepper label="Reps per working set" value={s.reps} onChange={(v) => set({ reps: v })} min={1} max={20} invalid={reps.bad} />
        <Segmented
          label="Bar"
          value={s.bar as BarKey}
          onChange={(v) => set({ bar: v })}
          options={BAR_PRESETS[unit].map((b) => ({ value: String(b) as BarKey, label: `${b} ${unit} bar` }))}
        />
      </FieldGrid>

      <ResultPanel label="Warm-up sets">
        {weight.value === null || reps.value === null ? (
          <ResultHint>Enter your working weight and reps to see the warm-up.</ResultHint>
        ) : weight.value <= bar ? (
          <ResultHint>That is the empty bar: a set of 10 with it is all the warm-up you need.</ResultHint>
        ) : (
          <>
            <div className="eyebrow">
              {sets.length} warm-up {sets.length === 1 ? "set" : "sets"}, then {fmt(weight.value, 1)} {unit} × {reps.value}
            </div>
            <ol className="mt-3 flex flex-col gap-2" aria-label="Warm-up sets in order">
              {sets.map((b, i) => (
                <WarmupRow key={i} n={i + 1} block={b} bar={bar} unit={unit} />
              ))}
              <li className="flex min-w-0 items-center justify-between gap-3 rounded-2xl border border-signal/40 bg-signal/[0.07] px-3.5 py-3">
                <span className="text-sm font-semibold text-signal">Working sets</span>
                <span className="tabular-nums">
                  <span className="display text-2xl font-extrabold text-ink">{fmt(weight.value, 1)}</span>
                  <span className="ml-1.5 font-mono text-sm text-ink-2">× {reps.value}</span>
                </span>
              </li>
            </ol>
            <SubHeading>Rest between them</SubHeading>
            <p className="text-sm leading-relaxed text-ink-2">
              {ladder === "heavy"
                ? "Just long enough to change plates on the early sets; one to two minutes before the last single and before your first working set."
                : "Just long enough to change plates; about a minute before your first working set."}
            </p>
            <Note>
              Steps are {ladder === "heavy" ? "40, 55, 70 and 80%" : ladder === "medium" ? "50, 70 and 85%" : "55 and 80%"} of the working weight
              {ladder === "heavy" && reps.value <= 3 ? ", plus a 90% single" : ""}, rounded to {unit === "lb" ? "5 lb" : "2.5 kg"}. Reps
              drop as the weight climbs, so the warm-up never tires you.
            </Note>
          </>
        )}
        <Sources
          items={[
            { label: "Abad et al. 2011 (8 reps at ~50%, 3 at ~70% before a max)", href: "https://pubmed.ncbi.nlm.nih.gov/21544000/" },
            { label: "NSCA training load chart", href: "https://www.nsca.com/contentassets/61d813865e264c6e852cadfe247eae52/nsca_training_load_chart.pdf" },
          ]}
        />
        <DiagnoseLink detail={`warmup:${ladder}`}>Warm-ups feel heavy and the lift won&apos;t move? Find out why</DiagnoseLink>
      </ResultPanel>
    </CalcShell>
  );
}

function WarmupRow({ n, block, bar, unit }: { n: number; block: SetBlock; bar: number; unit: WeightUnit }) {
  const sol = block.pct === null ? null : solvePlates(block.weight, bar, 0, PLATE_SETS[unit]);
  const plates = sol && sol.kind === "exact" ? sol.load.perSide.flatMap((p) => Array.from({ length: p.count }, () => p.plate)) : [];
  return (
    <li className="flex min-w-0 items-center justify-between gap-3 rounded-2xl border border-line bg-white/[0.02] px-3.5 py-3">
      <div className="min-w-0">
        <div className="font-mono text-[0.68rem] uppercase tracking-[0.12em] text-ink-3">
          Set {n}
          {block.pct !== null ? ` · ${Math.round(block.pct * 100)}%` : " · empty bar"}
        </div>
        <div className="mt-0.5 truncate text-xs text-ink-3">{block.pct === null ? "Just the bar" : plates.length ? `Each side: ${plates.join(" + ")}` : ""}</div>
      </div>
      <span className="flex-none tabular-nums">
        <span className="display text-2xl font-extrabold text-ink">{fmt(block.weight, 1)}</span>
        <span className="ml-1.5 font-mono text-sm text-ink-2">× {block.reps}</span>
      </span>
    </li>
  );
}
