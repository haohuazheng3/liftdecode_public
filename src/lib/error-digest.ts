import { and, count, desc, eq, isNull } from "drizzle-orm";
import { db } from "@/lib/db";
import { errorEvents } from "@/lib/db/schema";
import { APP_URL, BRAND } from "@/lib/env";
import { captureFromUnknown } from "@/lib/errors";
import { notifyOwner } from "@/lib/notify";
import { rateLimit } from "@/lib/ratelimit";

/**
 * Daily digest of the error inbox. Open errors no longer fail /api/health, so
 * this is how the owner hears about them: one email per UTC day while any
 * unresolved `error`-severity group exists (same filter as /api/health's
 * `checks.errors.unresolved`), none when the inbox is clear. Read-only on
 * error_events. Called from the daily backup cron; the per-day rate-limit key
 * keeps a duplicated cron delivery or a manual re-run from sending twice.
 * Never throws.
 */

const TOP_ITEMS = 5;

export type ErrorDigestResult =
  | { sent: true; unresolved: number }
  | { sent: false; unresolved: number | null; reason: "none" | "already-sent-today" | "notify-failed" | "failed" };

function utc(d: Date): string {
  return `${d.toISOString().slice(0, 16).replace("T", " ")} UTC`;
}

function oneLine(s: string, max: number): string {
  const flat = s.replace(/\s+/g, " ").trim();
  return flat.length > max ? `${flat.slice(0, max - 1)}…` : flat;
}

export async function sendErrorDigest(now = new Date()): Promise<ErrorDigestResult> {
  try {
    const open = and(isNull(errorEvents.resolvedAt), eq(errorEvents.severity, "error"));
    const [[total], top] = await Promise.all([
      db.select({ n: count() }).from(errorEvents).where(open),
      db
        .select({
          name: errorEvents.name,
          message: errorEvents.message,
          route: errorEvents.route,
          side: errorEvents.side,
          count: errorEvents.count,
          firstSeenAt: errorEvents.firstSeenAt,
          lastSeenAt: errorEvents.lastSeenAt,
        })
        .from(errorEvents)
        .where(open)
        .orderBy(desc(errorEvents.lastSeenAt))
        .limit(TOP_ITEMS),
    ]);
    const unresolved = total?.n ?? 0;
    if (unresolved === 0) return { sent: false, unresolved, reason: "none" };

    const day = now.toISOString().slice(0, 10);
    const claim = await rateLimit(`alarm:error-digest:${day}`, 1, 2 * 24 * 60 * 60);
    if (!claim.ok) return { sent: false, unresolved, reason: "already-sent-today" };

    const items = top.map((e, i) =>
      [
        `${i + 1}. ${oneLine(`${e.name}: ${e.message}`, 200)}`,
        `   ${e.route ?? "(no route)"} · ${e.side} · ${e.count}× · first ${utc(e.firstSeenAt)} · last ${utc(e.lastSeenAt)}`,
      ].join("\n"),
    );
    const more = unresolved - top.length;
    const text = [
      `${unresolved} unresolved error${unresolved === 1 ? "" : "s"} in the ${BRAND} error inbox (${day}, UTC).`,
      "The site is up: this is the once-a-day summary, not an outage alert.",
      "",
      "Most recent first:",
      "",
      ...items,
      ...(more > 0 ? ["", `…and ${more} more.`] : []),
      "",
      `Review and resolve: ${APP_URL.replace(/\/+$/, "")}/admin/errors`,
      "",
      "Sent at most once per UTC day, and only while unresolved errors exist.",
    ].join("\n");

    const sent = await notifyOwner({
      subject: `${BRAND}: ${unresolved} unresolved error${unresolved === 1 ? "" : "s"} (daily digest)`,
      text,
    });
    return sent ? { sent: true, unresolved } : { sent: false, unresolved, reason: "notify-failed" };
  } catch (e) {
    await captureFromUnknown(e, "error-digest");
    return { sent: false, unresolved: null, reason: "failed" };
  }
}
