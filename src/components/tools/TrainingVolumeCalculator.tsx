"use client";

import { useId } from "react";
import {
  EXERCISES,
  EXERCISE_IDS,
  MUSCLES,
  MUSCLE_LABEL,
  volumeBand,
  weeklySets,
  type Muscle,
  type VolumeBand,
  type VolumeRow,
} from "@/lib/tools/body";
import { parseNumber } from "@/lib/tools/units";
import { BigStat, CalcShell, DiagnoseLink, Note, ResultPanel, Sources, Stepper, SubHeading, fmt, useStoredState } from "./shared";

const KEY = "ld_tool_volume_v1";
const MAX_ROWS = 16;
/** A common four-day upper/lower week: upper body in range, legs and delts short, the usual pattern. */
const EXAMPLE = ["bench|3|2", "incline|2|2", "row|3|2", "pullup|3|2", "ohp|3|1", "lateral|3|2", "curl|3|2", "triceps|3|2", "squat|3|2", "rdl|3|2", "calf|3|1"];
const DEFAULTS = { rows: EXAMPLE };
type State = typeof DEFAULTS;

function parseRow(raw: string): VolumeRow | null {
  const [exercise, sets, days] = raw.split("|");
  const s = parseNumber(sets);
  const d = parseNumber(days);
  if (!EXERCISE_IDS.includes(exercise) || s === null || d === null) return null;
  return { exercise, sets: Math.min(10, Math.max(1, Math.round(s))), days: Math.min(7, Math.max(1, Math.round(d))) };
}
const encode = (r: VolumeRow) => `${r.exercise}|${r.sets}|${r.days}`;
const sanitize = (s: State): State => ({ rows: s.rows.map(parseRow).filter((r): r is VolumeRow => r !== null).slice(0, MAX_ROWS).map(encode) });

const BAND: Record<VolumeBand, { label: string; bar: string; text: string }> = {
  none: { label: "Not trained", bar: "bg-white/[0.08]", text: "text-ink-4" },
  low: { label: "Very low", bar: "bg-alert", text: "text-alert" },
  below: { label: "Under 10", bar: "bg-signal", text: "text-signal" },
  target: { label: "10–20", bar: "bg-clear", text: "text-clear" },
  high: { label: "Over 20", bar: "bg-signal", text: "text-signal" },
};
/** The bar runs to 25 sets; markers at 10 and 20. */
const SCALE = 25;

export function TrainingVolumeCalculator() {
  const [s, set] = useStoredState(KEY, DEFAULTS, sanitize);
  const rows = s.rows.map(parseRow).filter((r): r is VolumeRow => r !== null);
  const totals = weeklySets(rows);
  const trained = MUSCLES.filter((m) => totals[m] > 0);
  const under = trained.filter((m) => totals[m] < 10);
  const untrained = MUSCLES.filter((m) => totals[m] === 0);
  const over = trained.filter((m) => totals[m] > 20);
  const names = (list: readonly Muscle[]) => list.map((m) => MUSCLE_LABEL[m].split(" (")[0].toLowerCase()).join(", ");

  const update = (i: number, patch: Partial<VolumeRow>) =>
    set((prev) => {
      const list = prev.rows.map(parseRow).filter((r): r is VolumeRow => r !== null);
      list[i] = { ...list[i], ...patch };
      return { rows: list.map(encode) };
    });
  const remove = (i: number) => set((prev) => ({ rows: prev.rows.filter((_, k) => k !== i) }));
  const add = () =>
    set((prev) => {
      if (prev.rows.length >= MAX_ROWS) return {};
      const used = new Set(prev.rows.map((r) => r.split("|")[0]));
      const next = EXERCISES.find((e) => !used.has(e.id))?.id ?? "curl";
      return { rows: [...prev.rows, `${next}|3|2`] };
    });

  return (
    <CalcShell label="Weekly sets per muscle calculator" eyebrow="Your training week">
      <p className="text-sm leading-relaxed text-ink-2">
        List what you do in a normal week. Count only hard sets: ones that end within about three reps of failure.
      </p>
      <ul className="mt-4 flex flex-col gap-3" aria-label="Exercises in your week">
        {rows.map((r, i) => (
          <ExerciseRow key={i} index={i} row={r} onChange={(p) => update(i, p)} onRemove={() => remove(i)} />
        ))}
      </ul>
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" className="btn btn-ghost btn-sm" onClick={add} disabled={rows.length >= MAX_ROWS}>
          + Add an exercise
        </button>
        <button type="button" className="btn btn-quiet btn-sm" onClick={() => set({ rows: EXAMPLE })}>
          Reset to the example week
        </button>
      </div>

      <ResultPanel label="Weekly hard sets per muscle">
        {trained.length === 0 ? (
          <p className="text-[0.98rem] text-ink-2">Add at least one exercise to see your weekly sets.</p>
        ) : (
          <>
            <BigStat
              label="Trained muscles under 10 hard sets a week"
              value={`${under.length} of ${trained.length}`}
              sub={
                <>
                  {under.length === 0
                    ? "Every muscle you train gets 10 or more. If one still is not growing, the sets may not be hard enough, or food and sleep are the limit."
                    : `Below 10: ${names(under)}.`}
                  {over.length > 0 && ` Over 20: ${names(over)}.`}
                  {untrained.length > 0 && ` Not trained at all: ${names(untrained)}.`}
                </>
              }
            />
            <SubHeading>Hard sets per week, indirect sets counted as half</SubHeading>
            <ul className="flex flex-col gap-2.5" aria-label="Weekly sets by muscle">
              {MUSCLES.map((m) => (
                <MuscleBar key={m} muscle={m} sets={totals[m]} />
              ))}
            </ul>
            <Note>
              Pressing counts half a set for triceps and front delts, rows and pulldowns half for biceps and rear delts, squats
              half for glutes. Markers at 10 and 20 sets.
            </Note>
          </>
        )}
        <Sources
          items={[
            { label: "Pelland et al. 2026, 67 studies (fractional counting)", href: "https://pubmed.ncbi.nlm.nih.gov/41343037/" },
            { label: "Schoenfeld et al. 2017 (10+ sets)", href: "https://pubmed.ncbi.nlm.nih.gov/27433992/" },
            { label: "ACSM 2026 position stand", href: "https://pmc.ncbi.nlm.nih.gov/articles/PMC12965823/" },
          ]}
        />
        <DiagnoseLink detail={`volume:${under.length}-of-${trained.length}-under`}>Enough sets and still not growing? Find out why</DiagnoseLink>
      </ResultPanel>
    </CalcShell>
  );
}

function ExerciseRow({
  index,
  row,
  onChange,
  onRemove,
}: {
  index: number;
  row: VolumeRow;
  onChange: (patch: Partial<VolumeRow>) => void;
  onRemove: () => void;
}) {
  const id = useId();
  return (
    <li className="min-w-0 rounded-2xl border border-line bg-white/[0.02] p-3 sm:p-4">
      <div className="flex items-end gap-2">
        <div className="min-w-0 flex-1">
          <label htmlFor={id} className="mb-1.5 block text-sm font-medium text-ink-2">
            Exercise {index + 1}
          </label>
          <select id={id} className="input min-h-12 py-2 text-[0.95rem]" value={row.exercise} onChange={(e) => onChange({ exercise: e.target.value })}>
            {EXERCISES.map((e) => (
              <option key={e.id} value={e.id}>
                {e.label}
              </option>
            ))}
          </select>
        </div>
        <button
          type="button"
          onClick={onRemove}
          aria-label={`Remove exercise ${index + 1}`}
          className="grid size-12 flex-none place-items-center rounded-2xl border border-line text-lg text-ink-3 transition-[scale,color] duration-100 hover:text-ink active:scale-[0.94] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-signal"
        >
          <span aria-hidden="true">×</span>
        </button>
      </div>
      <div className="mt-3 grid grid-cols-2 gap-3">
        <Stepper label="Hard sets" value={String(row.sets)} onChange={(v) => onChange({ sets: Math.max(1, Math.min(10, Number(v) || 1)) })} min={1} max={10} />
        <Stepper label="Times a week" value={String(row.days)} onChange={(v) => onChange({ days: Math.max(1, Math.min(7, Number(v) || 1)) })} min={1} max={7} />
      </div>
    </li>
  );
}

function MuscleBar({ muscle, sets }: { muscle: Muscle; sets: number }) {
  const band = volumeBand(sets);
  const style = BAND[band];
  const pct = Math.min(100, (sets / SCALE) * 100);
  return (
    <li className="min-w-0">
      <div className="flex items-baseline justify-between gap-3 text-sm">
        <span className="text-ink">{MUSCLE_LABEL[muscle]}</span>
        <span className="flex items-baseline gap-2 tabular-nums">
          <span className={`font-mono text-[0.68rem] uppercase tracking-[0.1em] ${style.text}`}>{style.label}</span>
          <span className="display text-xl font-extrabold text-ink">{fmt(sets, 1)}</span>
        </span>
      </div>
      <div className="relative mt-1.5 h-2.5 w-full overflow-hidden rounded-full bg-white/[0.06]" aria-hidden="true">
        <div className={`h-full rounded-full ${style.bar} transition-[width] duration-300 ease-out`} style={{ width: `${pct}%` }} />
        <span className="absolute inset-y-0 w-px bg-ink-3/60" style={{ left: `${(10 / SCALE) * 100}%` }} />
        <span className="absolute inset-y-0 w-px bg-ink-3/60" style={{ left: `${(20 / SCALE) * 100}%` }} />
      </div>
    </li>
  );
}
