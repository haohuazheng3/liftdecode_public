"use client";

import { KCAL_PER_KG, maintenanceFromLog } from "@/lib/tools/body";
import { ACTIVITY_PAL, maintenanceCalories, mifflinStJeor, type ActivityLevel, type Sex } from "@/lib/tools/formulas";
import { lbToKg } from "@/lib/tools/units";
import {
  ACTIVITY_OPTIONS,
  AGE_RANGE,
  BODYWEIGHT_RANGE,
  BigStat,
  CalcShell,
  Caution,
  ChoiceList,
  DiagnoseLink,
  FieldGrid,
  HeightField,
  MiniStat,
  MiniStats,
  NumberField,
  ResultHint,
  ResultPanel,
  SEX_OPTIONS,
  Segmented,
  Sources,
  Stepper,
  SubHeading,
  UNIT_SYSTEMS,
  UnitToggle,
  checkHeight,
  checkRange,
  convertHeightFields,
  convertWeightFields,
  fmt,
  fmtKcal,
  oneOf,
  useStoredState,
  weightUnitOf,
  type UnitSystem,
} from "./shared";

const SEXES = ["male", "female"] as const;
const ACTS = Object.keys(ACTIVITY_PAL) as ActivityLevel[];
const KEY = "ld_tool_maintenance_v1";
const DEFAULTS = {
  units: "us",
  intake: "2600",
  start: "181.5",
  end: "180.2",
  weeks: "3",
  sex: "male",
  age: "30",
  ft: "5",
  inch: "10",
  cm: "178",
  activity: "sedentary",
};
type State = typeof DEFAULTS;
const sanitize = (s: State): State => ({
  ...s,
  units: oneOf(s.units, UNIT_SYSTEMS, "us"),
  sex: oneOf(s.sex, SEXES, "male"),
  activity: oneOf(s.activity, ACTS, "sedentary"),
});

export function MaintenanceCaloriesCalculator() {
  const [s, set] = useStoredState(KEY, DEFAULTS, sanitize);
  const system = s.units as UnitSystem;
  const unit = weightUnitOf(system);
  const toKg = (v: number) => (unit === "kg" ? v : lbToKg(v));

  const intake = checkRange(s.intake, 800, 8000);
  const start = checkRange(s.start, ...BODYWEIGHT_RANGE[unit]);
  const end = checkRange(s.end, ...BODYWEIGHT_RANGE[unit]);
  const weeks = checkRange(s.weeks, 1, 12, true);
  const ready = intake.value !== null && start.value !== null && end.value !== null && weeks.value !== null;
  const changeKg = ready ? toKg((end.value as number) - (start.value as number)) : 0;
  const maint = ready ? maintenanceFromLog(intake.value as number, changeKg, weeks.value as number) : null;
  const perWeek = ready ? ((end.value as number) - (start.value as number)) / (weeks.value as number) : 0;
  const balance = maint !== null && intake.value !== null ? intake.value - maint : 0;
  const nowKg = end.value !== null ? toKg(end.value) : null;
  const cut = maint !== null && nowKg !== null ? maint - (0.005 * nowKg * KCAL_PER_KG) / 7 : null;

  const age = checkRange(s.age, ...AGE_RANGE, true);
  const height = checkHeight(system, s);
  const formula =
    nowKg !== null && age.value !== null && height.value !== null
      ? maintenanceCalories(mifflinStJeor(s.sex as Sex, nowKg, height.value, age.value), s.activity as ActivityLevel)
      : null;

  const switchUnits = (to: UnitSystem) => {
    if (to === system) return;
    set((prev) => ({ ...convertWeightFields(prev, ["start", "end"], to), ...convertHeightFields(system, to, prev), units: to }));
  };

  return (
    <CalcShell label="Maintenance calories from your own data" eyebrow="Your last few weeks" toggle={<UnitToggle value={system} onChange={switchUnits} withHeight />}>
      <FieldGrid>
        <NumberField
          label="Average calories a day"
          unit="kcal"
          value={s.intake}
          onChange={(v) => set({ intake: v })}
          invalid={intake.bad}
          hint={intake.bad ? "Enter 800–8,000 kcal." : "From your food log, averaged over the same weeks."}
        />
        <Stepper label="Weeks of logging" value={s.weeks} onChange={(v) => set({ weeks: v })} min={1} max={12} unit="wk" invalid={weeks.bad} />
        <NumberField
          label="Average weight, first week"
          unit={unit}
          value={s.start}
          onChange={(v) => set({ start: v })}
          invalid={start.bad}
          hint="Average of that week's morning weigh-ins."
        />
        <NumberField
          label="Average weight, last week"
          unit={unit}
          value={s.end}
          onChange={(v) => set({ end: v })}
          invalid={end.bad}
          hint="Same scale, same time of day."
        />
      </FieldGrid>
      {weeks.value !== null && weeks.value < 2 && (
        <Caution>One week is too short: water and food in the gut can move the scale more than fat does. Log two to four weeks.</Caution>
      )}

      <ResultPanel label="Your maintenance calories">
        {maint === null ? (
          <ResultHint>Enter your average intake and two weekly-average weights to see your real maintenance.</ResultHint>
        ) : (
          <>
            <BigStat
              label="Your maintenance"
              value={fmtKcal(maint)}
              unit="kcal / day"
              sub={
                Math.abs(perWeek) < (unit === "lb" ? 0.1 : 0.05) ? (
                  <>Your weight held steady, so what you have been eating is your maintenance.</>
                ) : (
                  <>
                    You ate {fmtKcal(intake.value as number)} and {perWeek < 0 ? "lost" : "gained"} {fmt(Math.abs(perWeek), 2)} {unit} a week:
                    a {balance < 0 ? "deficit" : "surplus"} of about {fmtKcal(Math.abs(balance))} kcal a day.
                  </>
                )
              }
            />
            <MiniStats>
              <MiniStat label="Weekly change" value={`${perWeek > 0 ? "+" : perWeek < 0 ? "−" : ""}${fmt(Math.abs(perWeek), 2)}`} unit={unit} />
              {cut !== null && <MiniStat label="Cut at 0.5% a week" value={fmtKcal(cut)} unit="kcal" />}
              <MiniStat label="Lean bulk" value={`${fmtKcal(maint * 1.05)}–${fmtKcal(maint * 1.1)}`} unit="kcal" note="5–10% over" />
            </MiniStats>

            <details className="group mt-5 rounded-2xl border border-line bg-white/[0.02] p-3.5">
              <summary className="flex min-h-10 cursor-pointer list-none items-center justify-between gap-3 text-sm font-semibold text-ink">
                Compare with a formula
                <span aria-hidden="true" className="text-ink-3 transition-transform group-open:rotate-45">
                  +
                </span>
              </summary>
              <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Segmented label="Sex" value={s.sex as Sex} onChange={(v) => set({ sex: v })} options={SEX_OPTIONS} />
                <NumberField label="Age" unit="yrs" value={s.age} onChange={(v) => set({ age: v })} integer invalid={age.bad} />
                <HeightField system={system} value={s} onChange={(p) => set(p)} invalid={height.bad} />
                <ChoiceList label="Day-to-day activity" value={s.activity as ActivityLevel} onChange={(v) => set({ activity: v })} options={ACTIVITY_OPTIONS} />
              </div>
              {formula !== null && (
                <p className="mt-4 text-sm leading-relaxed text-ink-2">
                  The formula guesses <span className="font-semibold text-ink">{fmtKcal(formula)} kcal</span>, {fmtKcal(Math.abs(formula - maint))} kcal{" "}
                  {formula > maint ? "above" : "below"} what your own numbers show. Trust your numbers: the formula only knows your size, not how
                  you live.
                </p>
              )}
            </details>
            <SubHeading>Why this beats a formula</SubHeading>
            <p className="text-sm leading-relaxed text-ink-2">
              It uses what actually happened to your weight. The math counts {unit === "lb" ? "about 3,500 kcal per lb" : "7,700 kcal per kg"}{" "}
              of change, an average that runs a little high for lean people, so a small trend is read as slightly larger than it is.
            </p>
          </>
        )}
        <Sources
          items={[
            { label: "Hall 2008, energy per unit of weight change", href: "https://pmc.ncbi.nlm.nih.gov/articles/PMC2376744/" },
            { label: "Helms et al. 2014 (lose 0.5–1% a week)", href: "https://pubmed.ncbi.nlm.nih.gov/24864135/" },
            { label: "Mifflin et al. 1990", href: "https://pubmed.ncbi.nlm.nih.gov/2305711/" },
          ]}
        />
        <DiagnoseLink detail={`maint:${balance < 0 ? "deficit" : "surplus"}`}>Eating at maintenance and still not growing? Find out why</DiagnoseLink>
      </ResultPanel>
    </CalcShell>
  );
}

