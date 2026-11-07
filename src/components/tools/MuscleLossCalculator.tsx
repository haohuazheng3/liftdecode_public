"use client";

import { detraining, type BreakKind } from "@/lib/tools/body";
import {
  BigStat,
  CalcShell,
  ChoiceList,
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
  checkRange,
  oneOf,
  useStoredState,
} from "./shared";

const UNITS = ["days", "weeks", "months"] as const;
const KINDS = ["rest", "immobilized"] as const;
const AGES = ["under65", "over65"] as const;
const DAYS_PER = { days: 1, weeks: 7, months: 30.44 } as const;
const MAX = { days: 730, weeks: 104, months: 24 } as const;

const KEY = "ld_tool_detrain_v1";
const DEFAULTS = { amount: "3", per: "weeks", kind: "rest", age: "under65" };
type State = typeof DEFAULTS;
const sanitize = (s: State): State => ({
  ...s,
  per: oneOf(s.per, UNITS, "weeks"),
  kind: oneOf(s.kind, KINDS, "rest"),
  age: oneOf(s.age, AGES, "under65"),
});

/** Where each stage sits on the bar, in days (log-ish spacing for readability). */
const STAGES = [
  { key: "none", label: "0–2 wk", until: 14 },
  { key: "little", label: "2–4 wk", until: 28 },
  { key: "some", label: "1–3 mo", until: 84 },
  { key: "noticeable", label: "3–6 mo", until: 182 },
  { key: "large", label: "6 mo +", until: Infinity },
] as const;

export function MuscleLossCalculator() {
  const [s, set] = useStoredState(KEY, DEFAULTS, sanitize);
  const per = s.per as (typeof UNITS)[number];
  const amount = checkRange(s.amount, 1, MAX[per], true);
  const days = amount.value !== null ? Math.round(amount.value * DAYS_PER[per]) : null;
  const kind = s.kind as BreakKind;
  const older = s.age === "over65";
  const est = days !== null ? detraining(days, kind, older) : null;
  const [lo, hi] = est?.regainWeeks ?? [0, 0];

  return (
    <CalcShell label="Muscle loss calculator" eyebrow="Your time off">
      <FieldGrid>
        <NumberField
          label="Time off"
          value={s.amount}
          onChange={(v) => set({ amount: v })}
          integer
          invalid={amount.bad}
          hint={amount.bad ? `Enter 1–${MAX[per]} ${per}.` : "Planned or already taken."}
        />
        <Segmented label="Counted in" value={per} onChange={(v) => set({ per: v })} options={UNITS.map((u) => ({ value: u, label: u[0].toUpperCase() + u.slice(1) }))} />
      </FieldGrid>
      <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
        <ChoiceList
          label="What kind of break"
          value={kind}
          onChange={(v) => set({ kind: v })}
          options={[
            { value: "rest", label: "Not lifting, otherwise moving", detail: "Holiday, busy month, burnout, a cold" },
            { value: "immobilized", label: "Injured limb in a cast or brace", detail: "The muscle is barely used at all" },
          ]}
        />
        <Segmented
          label="Age"
          value={s.age as (typeof AGES)[number]}
          onChange={(v) => set({ age: v })}
          options={[
            { value: "under65", label: "Under 65" },
            { value: "over65", label: "65 or older" },
          ]}
        />
      </div>

      <ResultPanel label="What the break costs you">
        {!est || days === null ? (
          <ResultHint>Enter how long you are off to see what you keep and how fast it comes back.</ResultHint>
        ) : (
          <>
            <BigStat
              label="Back to your old numbers"
              value={hi === 0 ? "1st week" : `${lo}–${hi}`}
              unit={hi === 0 ? undefined : "weeks of training"}
              sub={
                kind === "rest" ? (
                  <>
                    {days <= 14
                      ? "A break this short costs nothing measurable. The first session may feel rusty; the second will not."
                      : "Muscle you have built once comes back faster than it took to build: retrained muscle regrows quickly."}
                  </>
                ) : (
                  <>Disuse is far faster than a normal break. Follow your physio&apos;s plan for when to load the limb again.</>
                )
              }
            />
            <MiniStats>
              <MiniStat label="Muscle" value={est.measured ? `−${Math.round(est.measured.musclePct)}%` : stageWord(est.stage)} note={est.muscle} />
              <MiniStat label="Strength" value={est.measured ? `−${Math.round(est.measured.strengthPct)}%` : stageWord(est.stage)} note={est.strength} />
              <MiniStat label="Days off" value={String(days)} note={older && kind === "rest" ? "Counted as two weeks longer at 65+" : undefined} />
            </MiniStats>
            {kind === "rest" && (
              <>
                <SubHeading>Where your break sits</SubHeading>
                <ol className="grid grid-cols-5 gap-1" aria-label="Break length stages">
                  {STAGES.map((st) => {
                    const active = st.key === est.stage;
                    return (
                      <li key={st.key} className="min-w-0">
                        <div className={`h-2.5 rounded-full ${active ? "bg-signal" : "bg-white/[0.08]"}`} />
                        <div className={`mt-1.5 text-center text-[0.7rem] leading-tight ${active ? "font-semibold text-ink" : "text-ink-3"}`}>{st.label}</div>
                      </li>
                    );
                  })}
                </ol>
              </>
            )}
            <Note>
              The scale often drops in the first week off. Most of that is stored carbohydrate and the water it holds leaving the muscle,
              not muscle tissue, and it comes back within days of training again.
            </Note>
          </>
        )}
        <Sources
          items={[
            { label: "Hwang et al. 2017 (strength kept after 2 weeks off)", href: "https://pubmed.ncbi.nlm.nih.gov/28328712/" },
            { label: "Ogasawara et al. 2013 (3-week breaks)", href: "https://pubmed.ncbi.nlm.nih.gov/23053130/" },
            { label: "Wall et al. 2014 (5 and 14 days in a cast)", href: "https://pubmed.ncbi.nlm.nih.gov/24168489/" },
            { label: "Staron et al. 1991 (30 weeks off, 6 weeks back)", href: "https://pubmed.ncbi.nlm.nih.gov/1827108/" },
            { label: "Bosquet et al. 2013 (103 studies)", href: "https://pubmed.ncbi.nlm.nih.gov/23347054/" },
          ]}
        />
        <DiagnoseLink detail={`detrain:${est?.stage ?? "na"}`}>Back training and still not growing? Find out why</DiagnoseLink>
      </ResultPanel>
    </CalcShell>
  );
}

function stageWord(stage: string): string {
  return { none: "None", little: "Little", some: "Some", noticeable: "Noticeable", large: "Large" }[stage] ?? stage;
}
