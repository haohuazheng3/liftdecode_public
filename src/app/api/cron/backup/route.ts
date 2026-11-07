import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { runBackup } from "@/lib/backup";
import { sendErrorDigest } from "@/lib/error-digest";
import { captureFromUnknown } from "@/lib/errors";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 300;

const ROUTE = "/api/cron/backup";
const NO_CACHE = { "cache-control": "no-store", "x-robots-tag": "noindex" };

/** Vercel Cron sends `Authorization: Bearer <CRON_SECRET>`; a manual curl may send the same. */
function cronAuthorized(req: Request): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const header = req.headers.get("authorization") ?? "";
  const presented = header.startsWith("Bearer ") ? header.slice(7).trim() : "";
  if (!presented) return false;
  const a = Buffer.from(presented);
  const b = Buffer.from(secret);
  return a.length === b.length && timingSafeEqual(a, b);
}

/**
 * Daily 03:15 UTC — full table export to R2 (see src/lib/backup.ts), then the
 * error-inbox digest (src/lib/error-digest.ts). The digest runs whatever the
 * backup's outcome, so a failed backup shows up in the same night's email.
 */
export async function GET(req: Request) {
  if (!process.env.CRON_SECRET) {
    return NextResponse.json({ error: "CRON_SECRET is not configured" }, { status: 503, headers: NO_CACHE });
  }
  if (!cronAuthorized(req)) return NextResponse.json({ error: "unauthorized" }, { status: 401, headers: NO_CACHE });

  const started = Date.now();
  let body: Record<string, unknown>;
  let status = 200;
  try {
    const result = await runBackup();
    body = { ok: true, ms: Date.now() - started, ...result };
  } catch (e) {
    await captureFromUnknown(e, ROUTE);
    body = { ok: false, ms: Date.now() - started, error: e instanceof Error ? e.message : "backup failed" };
    status = 500;
  }
  const digest = await sendErrorDigest();
  return NextResponse.json({ ...body, digest }, { status, headers: NO_CACHE });
}
