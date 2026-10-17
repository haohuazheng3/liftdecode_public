import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { LIFT_INFO, STALL_MIN_DAYS, compare, daysBetween, formatValue, getCheckById, getCheckByToken, history } from "@/lib/stall-check";
import { CheckInForm } from "./CheckInForm";
import { CheckVerdict } from "./CheckVerdict";

export const metadata: Metadata = { title: "Stall check", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

function day(d: Date): string {
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
}

export default async function CheckPage(props: PageProps<"/check/[token]">) {
  const { token } = await props.params;
  const check = await getCheckByToken(token);
  if (!check) notFound();
  const info = LIFT_INFO[check.lift];
  const now = new Date();
  const days = daysBetween(check.createdAt, now);
  const past = await history(check);
  const due = now >= check.checkAfter;
  const next = check.nextId ? await getCheckById(check.nextId) : null;

  return (
    <div className="px-3 sm:px-5 py-6 sm:py-10">
      <div className="mx-auto max-w-2xl space-y-4">
        <header className="slab p-6 sm:p-8 animate-rise">
          <div className="eyebrow mb-2">Stall check · {info.label}</div>
          <h1 className="display text-4xl sm:text-5xl">
            Did your {info.noun} <em>move</em>?
          </h1>
          <p className="mt-4 text-ink-2 leading-relaxed">
            On {day(check.createdAt)} you saved{" "}
            <strong className="text-ink">
              {formatValue(check.value, check.unit)}
            </strong>{" "}
            ({check.basis}). That was {days === 0 ? "today" : days === 1 ? "yesterday" : `${days} days ago`}.
            {!check.checkedAt &&
              (due ? (
                <> Four weeks are up: enter today&rsquo;s number.</>
              ) : (
                <> Your check-in date is {day(check.checkAfter)}, when four weeks are up.</>
              ))}
          </p>
        </header>

        {check.checkedAt && check.checkedValue !== null ? (
          <CheckVerdict
            lift={check.lift}
            unit={check.unit}
            baseline={check.value}
            value={check.checkedValue}
            days={daysBetween(check.createdAt, check.checkedAt)}
            result={compare(check.value, check.checkedValue)}
            nextToken={next?.token ?? null}
            nextCheckAfter={next?.checkAfter.toISOString() ?? null}
          />
        ) : (
          <CheckInForm token={check.token} lift={check.lift} unit={check.unit} basis={check.basis} baseline={check.value} days={days} />
        )}

        {past.length > 0 && (
          <section className="slab p-5 sm:p-6" aria-labelledby="history-title">
            <h2 id="history-title" className="eyebrow mb-3">
              Earlier check-ins
            </h2>
            <ul className="divide-y divide-line">
              {past.map((c) => (
                <li key={c.id} className="flex items-baseline justify-between gap-3 py-2.5 text-sm">
                  <span className="text-ink-2">{day(c.createdAt)}</span>
                  <span className="tabular-nums text-ink">
                    {formatValue(c.value, c.unit)}
                    {c.checkedValue !== null && (
                      <span className={c.verdict === "up" ? "text-clear" : "text-ink-3"}>
                        {" "}
                        → {formatValue(c.checkedValue, c.unit)}
                      </span>
                    )}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        )}

        <section className="slab-inset p-5 text-sm leading-relaxed text-ink-3">
          <p>
            How it works: anything within 2% counts as flat, because estimates of the same max from different sets differ by
            about that much. A lift that stays flat for {STALL_MIN_DAYS}+ days of honest training has stalled, and the cause is
            usually specific: progression, recovery, food or the dose.
          </p>
          <p className="mt-2">
            No account and no email: this page is the only record, and anyone with the link can open it. Bookmark it, or keep
            the calendar reminder. <Link href="/privacy" className="underline underline-offset-2 hover:text-ink">Privacy</Link>
          </p>
        </section>
      </div>
    </div>
  );
}
