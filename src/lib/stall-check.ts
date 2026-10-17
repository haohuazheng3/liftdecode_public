import { eq, lt } from "drizzle-orm";
import { db } from "@/lib/db";
import { stallChecks } from "@/lib/db/schema";
import { newId, newToken } from "@/lib/ids";
import {
  CHECK_AFTER_DAYS,
  CHECK_LIFTS,
  CHECK_UNITS,
  LIFT_INFO,
  compare,
  formatValue,
  type CheckLift,
  type CheckUnit,
  type Verdict,
} from "@/lib/stall-check-shared";

export * from "@/lib/stall-check-shared";

/**
 * Free stall checks, server side: storage, check-ins and the calendar file. Labels, thresholds and the
 * comparison live in stall-check-shared.ts so the client widget can use them without the database.
 */

export type StallCheck = {
  id: string;
  token: string;
  lift: CheckLift;
  value: number;
  unit: CheckUnit;
  basis: string;
  source: string;
  parentId: string | null;
  checkAfter: Date;
  checkedAt: Date | null;
  checkedValue: number | null;
  verdict: Verdict | null;
  nextId: string | null;
  createdAt: Date;
};

type Row = typeof stallChecks.$inferSelect;

function toCheck(r: Row): StallCheck {
  return {
    id: r.id,
    token: r.token,
    lift: (CHECK_LIFTS as readonly string[]).includes(r.lift) ? (r.lift as CheckLift) : "other",
    value: Number(r.value),
    unit: (CHECK_UNITS as readonly string[]).includes(r.unit) ? (r.unit as CheckUnit) : "lb",
    basis: r.basis,
    source: r.source,
    parentId: r.parentId,
    checkAfter: r.checkAfter,
    checkedAt: r.checkedAt,
    checkedValue: r.checkedValue === null ? null : Number(r.checkedValue),
    verdict: r.verdict === "up" || r.verdict === "flat" || r.verdict === "down" ? r.verdict : null,
    nextId: r.nextId,
    createdAt: r.createdAt,
  };
}

export async function createCheck(input: {
  lift: CheckLift;
  value: number;
  unit: CheckUnit;
  basis: string;
  source: string;
  parentId?: string | null;
  now?: Date;
}): Promise<StallCheck> {
  const now = input.now ?? new Date();
  const rows = await db
    .insert(stallChecks)
    .values({
      id: newId(),
      token: newToken(),
      lift: input.lift,
      value: input.value.toFixed(2),
      unit: input.unit,
      basis: input.basis,
      source: input.source,
      parentId: input.parentId ?? null,
      checkAfter: new Date(now.getTime() + CHECK_AFTER_DAYS * 86_400_000),
      createdAt: now,
    })
    .returning();
  return toCheck(rows[0]);
}

export async function getCheckByToken(token: string): Promise<StallCheck | null> {
  if (!/^[0-9A-Za-z]{40}$/.test(token)) return null;
  const rows = await db.select().from(stallChecks).where(eq(stallChecks.token, token)).limit(1);
  return rows[0] ? toCheck(rows[0]) : null;
}

export async function getCheckById(id: string): Promise<StallCheck | null> {
  const rows = await db.select().from(stallChecks).where(eq(stallChecks.id, id)).limit(1);
  return rows[0] ? toCheck(rows[0]) : null;
}

/** Earlier checks in the chain, oldest first (at most 24, two years of check-ins). */
export async function history(check: StallCheck): Promise<StallCheck[]> {
  const out: StallCheck[] = [];
  let cur = check.parentId ? await getCheckById(check.parentId) : null;
  while (cur && out.length < 24) {
    out.unshift(cur);
    cur = cur.parentId ? await getCheckById(cur.parentId) : null;
  }
  return out;
}

/**
 * Record today's number. Idempotent per check: a second submit returns the first result. The next
 * four-week check starts from today's number. No transactions on the HTTP driver, so the child is
 * created first and linked after; a lost link leaves an orphan row, never a wrong result.
 */
export async function checkIn(check: StallCheck, value: number, now = new Date()): Promise<{ check: StallCheck; next: StallCheck }> {
  if (check.checkedAt && check.nextId) {
    const next = await getCheckById(check.nextId);
    if (next) return { check, next };
  }
  const { verdict } = compare(check.value, value);
  const next = await createCheck({
    lift: check.lift,
    value,
    unit: check.unit,
    basis: check.basis,
    source: check.source,
    parentId: check.id,
    now,
  });
  const rows = await db
    .update(stallChecks)
    .set({ checkedAt: now, checkedValue: value.toFixed(2), verdict, nextId: next.id })
    .where(eq(stallChecks.id, check.id))
    .returning();
  return { check: toCheck(rows[0]), next };
}

function icsDate(d: Date): string {
  return d.toISOString().slice(0, 10).replace(/-/g, "");
}

function icsText(s: string): string {
  return s.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
}

/** An all-day calendar event on the check-in date, with a morning reminder and the check-in link. */
export function icsFor(check: StallCheck, url: string): string {
  const info = LIFT_INFO[check.lift];
  const day = check.checkAfter;
  const end = new Date(day.getTime() + 86_400_000);
  const summary = `LiftDecode check-in: did your ${info.noun} move?`;
  const description = `Four weeks ago your ${info.noun} was ${formatValue(check.value, check.unit)} (${check.basis}). Enter today's number to see whether it moved: ${url}`;
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//LiftDecode//Stall check//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:${check.id}@liftdecode.com`,
    `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "")}`,
    `DTSTART;VALUE=DATE:${icsDate(day)}`,
    `DTEND;VALUE=DATE:${icsDate(end)}`,
    `SUMMARY:${icsText(summary)}`,
    `DESCRIPTION:${icsText(description)}`,
    `URL:${url}`,
    "BEGIN:VALARM",
    "ACTION:DISPLAY",
    `DESCRIPTION:${icsText(summary)}`,
    "TRIGGER:PT9H",
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR",
    "",
  ].join("\r\n");
}

/** Retention: stall checks are deleted 400 days after they were saved (stated in the privacy policy). */
export const CHECK_RETENTION_DAYS = 400;

export async function purgeOldChecks(now = new Date()): Promise<number> {
  const cutoff = new Date(now.getTime() - CHECK_RETENTION_DAYS * 86_400_000);
  const rows = await db.delete(stallChecks).where(lt(stallChecks.createdAt, cutoff)).returning({ id: stallChecks.id });
  return rows.length;
}
