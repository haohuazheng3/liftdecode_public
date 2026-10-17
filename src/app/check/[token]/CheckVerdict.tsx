import Link from "next/link";
import { TrackedCta } from "@/components/cta/TrackedCta";
import { LIFT_INFO, STALL_MIN_DAYS, formatValue, type CheckLift, type CheckUnit, type Verdict } from "@/lib/stall-check-shared";
import { CopyLink } from "@/components/check/CopyLink";

function day(iso: string): string {
  return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
}

/** The result of a check-in: moving, too early to call, or stalled (with the way into the diagnosis). */
export function CheckVerdict({
  lift,
  unit,
  baseline,
  value,
  days,
  result,
  nextToken,
  nextCheckAfter,
}: {
  lift: CheckLift;
  unit: CheckUnit;
  baseline: number;
  value: number;
  days: number;
  result: { verdict: Verdict; change: number; pct: number };
  nextToken: string | null;
  nextCheckAfter: string | null;
}) {
  const info = LIFT_INFO[lift];
  const pct = `${result.pct >= 0 ? "+" : "−"}${Math.abs(result.pct * 100).toFixed(1)}%`;
  const change = `${result.change >= 0 ? "+" : "−"}${formatValue(Math.abs(Math.round(result.change * 10) / 10), unit)}`;
  const early = result.verdict !== "up" && days < STALL_MIN_DAYS;
  const stalled = result.verdict !== "up" && !early;
  const span = days === 1 ? "1 day" : `${days} days`;

  return (
    <section className="slab relative overflow-hidden p-6 sm:p-8 animate-rise" aria-live="polite">
      <div className="absolute -right-12 -top-12 h-40 w-40 rounded-full bg-signal/10 blur-3xl" aria-hidden="true" />
      <span className={`tag ${result.verdict === "up" ? "tag-clear" : stalled ? "tag-alert" : "tag-signal"}`}>
        {result.verdict === "up" ? "Moving" : stalled ? "Stalled" : "Too early to call"}
      </span>
      <p className="display mt-4 text-3xl sm:text-4xl tabular-nums">
        {formatValue(baseline, unit)} → <em>{formatValue(value, unit)}</em>
      </p>
      <p className="mt-2 text-ink-2 tabular-nums">
        {change} ({pct}) in {span}.
      </p>

      {result.verdict === "up" && (
        <p className="mt-4 leading-relaxed text-ink-2">
          Your {info.noun} is still climbing. Keep the program that got you here, and check again in four weeks: progress usually
          slows long before it stops, and the check catches the moment it does.
        </p>
      )}
      {early && (
        <p className="mt-4 leading-relaxed text-ink-2">
          {span} is too short to call a stall: one off day moves a number by a few percent. Give it until four weeks have passed and
          check again.
        </p>
      )}
      {stalled && (
        <>
          <p className="mt-4 leading-relaxed text-ink-2">
            {span} without a gain is a stall. It is rarely the {info.noun} itself: the usual causes are a progression rule that stopped
            forcing the weight up, too few hard sets, recovery spent on short sleep or a diet, or a dose that never changed. Which one is
            yours depends on how you train, eat and sleep.
          </p>
          <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center">
            <TrackedCta place="check" detail={`${lift}:${result.verdict}`} className="btn btn-primary">
              Find out why it stopped
            </TrackedCta>
            <Link href={info.guide.href} className="btn btn-quiet btn-sm">
              {info.guide.label}
            </Link>
          </div>
        </>
      )}

      {nextToken && nextCheckAfter && (
        <div className="slab-inset mt-6 p-4 sm:p-5">
          <div className="eyebrow mb-1.5">Next check-in</div>
          <p className="text-sm leading-relaxed text-ink-2">
            Starts from today&rsquo;s {formatValue(value, unit)}. Due {day(nextCheckAfter)}.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <a href={`/api/check/${nextToken}/ics`} className="btn btn-ghost btn-sm" data-check-calendar>
              Add to calendar
            </a>
            <Link href={`/check/${nextToken}`} className="btn btn-quiet btn-sm">
              Open next check-in
            </Link>
            <CopyLink path={`/check/${nextToken}`} />
          </div>
        </div>
      )}
    </section>
  );
}
