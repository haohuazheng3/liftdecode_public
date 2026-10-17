"use client";

import { useState } from "react";
import { track } from "@/components/Analytics";
import { headlineOneRepMax } from "@/lib/tools/formulas";
import { compare, type CheckLift, type CheckUnit, type Verdict } from "@/lib/stall-check-shared";
import { CheckVerdict } from "./CheckVerdict";

type Done = {
  verdict: Verdict;
  change: number;
  pct: number;
  days: number;
  value: number;
  next: { token: string; checkAfter: string };
};

function num(s: string): number | null {
  const n = Number(s.replace(",", "."));
  return Number.isFinite(n) && n > 0 ? n : null;
}

/** Today's number, typed directly or as a set (weight × reps → the same estimate the calculators use). */
export function CheckInForm({
  token,
  lift,
  unit,
  basis,
  baseline,
  days,
}: {
  token: string;
  lift: CheckLift;
  unit: CheckUnit;
  basis: string;
  baseline: number;
  days: number;
}) {
  const canUseSet = basis === "estimated max" && unit !== "reps";
  const [mode, setMode] = useState<"set" | "number">(canUseSet ? "set" : "number");
  const [direct, setDirect] = useState("");
  const [weight, setWeight] = useState("");
  const [reps, setReps] = useState("5");
  const [status, setStatus] = useState<"idle" | "saving" | "error">("idle");
  const [error, setError] = useState("");
  const [done, setDone] = useState<Done | null>(null);

  const w = num(weight);
  const r = num(reps);
  const fromSet = w !== null && r !== null && r >= 1 && r <= 12 && Number.isInteger(r) ? headlineOneRepMax(w, r) : null;
  const value = mode === "set" ? fromSet : num(direct);
  const preview = value !== null ? compare(baseline, value) : null;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (value === null || status === "saving") return;
    setStatus("saving");
    setError("");
    try {
      const res = await fetch(`/api/check/${token}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ value: Math.round(value * 10) / 10 }),
      });
      const body = await res.json().catch(() => null);
      if (!res.ok || !body?.next) throw new Error(body?.error || "Could not save right now. Please try again.");
      track("stall_check_result", { lift, verdict: body.verdict, days: body.days });
      setDone({ ...body, value: Math.round(value * 10) / 10 });
    } catch (err) {
      console.warn("[check] check-in failed", err);
      setError(err instanceof Error ? err.message : "Could not save right now. Please try again.");
      setStatus("error");
    }
  }

  if (done) {
    return (
      <CheckVerdict
        lift={lift}
        unit={unit}
        baseline={baseline}
        value={done.value}
        days={done.days}
        result={{ verdict: done.verdict, change: done.change, pct: done.pct }}
        nextToken={done.next.token}
        nextCheckAfter={done.next.checkAfter}
      />
    );
  }

  return (
    <form onSubmit={submit} className="slab p-6 sm:p-8" noValidate>
      <div className="eyebrow mb-3">Today&rsquo;s number</div>
      {canUseSet && (
        <div className="mb-4 inline-flex rounded-full border border-line p-1" role="group" aria-label="How to enter today's number">
          {(["set", "number"] as const).map((m) => (
            <button
              key={m}
              type="button"
              aria-pressed={mode === m}
              onClick={() => setMode(m)}
              className={`min-h-10 rounded-full px-4 text-sm font-semibold transition-colors ${mode === m ? "bg-signal text-void" : "text-ink-2 hover:text-ink"}`}
            >
              {m === "set" ? "From a set" : "I know my max"}
            </button>
          ))}
        </div>
      )}

      {mode === "set" ? (
        <div className="grid grid-cols-2 gap-3">
          <label className="block">
            <span className="mb-1.5 block text-sm text-ink-2">Weight ({unit})</span>
            <input className="input w-full" inputMode="decimal" value={weight} onChange={(e) => setWeight(e.target.value)} placeholder={unit === "kg" ? "100" : "225"} />
          </label>
          <label className="block">
            <span className="mb-1.5 block text-sm text-ink-2">Clean reps (1–12)</span>
            <input className="input w-full" inputMode="numeric" value={reps} onChange={(e) => setReps(e.target.value)} placeholder="5" />
          </label>
        </div>
      ) : (
        <label className="block">
          <span className="mb-1.5 block text-sm text-ink-2">
            {unit === "reps" ? "Strict reps today" : `${basis[0].toUpperCase()}${basis.slice(1)} today (${unit})`}
          </span>
          <input className="input w-full" inputMode="decimal" value={direct} onChange={(e) => setDirect(e.target.value)} placeholder={String(baseline)} />
        </label>
      )}

      <p className="mt-3 min-h-6 text-sm text-ink-3 tabular-nums">
        {mode === "set" && fromSet !== null && <>Estimated max: {Math.round(fromSet * 10) / 10} {unit}. </>}
        {preview && <>That is {preview.pct >= 0 ? "+" : "−"}{Math.abs(preview.pct * 100).toFixed(1)}% on the saved number.</>}
      </p>

      {days < 21 && (
        <p className="mt-1 text-sm text-ink-3">
          It has only been {days === 1 ? "1 day" : `${days} days`}; a fair verdict needs about four weeks. You can still check now.
        </p>
      )}

      <button type="submit" className="btn btn-primary mt-5 w-full sm:w-auto" disabled={value === null || status === "saving"}>
        {status === "saving" ? "Checking…" : "Check my number"}
      </button>
      {status === "error" && <p className="mt-3 text-sm text-alert">{error}</p>}
    </form>
  );
}
