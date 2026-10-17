import { NextResponse } from "next/server";
import { z } from "zod";
import { captureFromUnknown } from "@/lib/errors";
import { clientIp, rateLimit } from "@/lib/ratelimit";
import { checkIn, compare, daysBetween, getCheckByToken } from "@/lib/stall-check";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const Body = z.object({ value: z.number().positive().max(3000) });

/** Record today's number against a saved check; returns the verdict and the next four-week check. */
export async function POST(req: Request, ctx: RouteContext<"/api/check/[token]">) {
  try {
    const rl = await rateLimit(`check:in:${clientIp(req.headers)}`, 30, 3600);
    if (!rl.ok) return NextResponse.json({ error: "Too many check-ins in the last hour. Try again later." }, { status: 429 });
    const { token } = await ctx.params;
    const check = await getCheckByToken(token);
    if (!check) return NextResponse.json({ error: "This check-in link is not valid." }, { status: 404 });
    const parsed = Body.safeParse(await req.json().catch(() => null));
    if (!parsed.success) return NextResponse.json({ error: "Enter a number above zero." }, { status: 400 });
    const now = new Date();
    const { check: done, next } = await checkIn(check, Math.round(parsed.data.value * 100) / 100, now);
    const result = compare(done.value, done.checkedValue ?? parsed.data.value);
    return NextResponse.json({
      verdict: done.verdict ?? result.verdict,
      change: result.change,
      pct: result.pct,
      days: daysBetween(done.createdAt, done.checkedAt ?? now),
      next: { token: next.token, checkAfter: next.checkAfter.toISOString() },
    });
  } catch (e) {
    await captureFromUnknown(e, "api:check:in");
    return NextResponse.json({ error: "Could not save right now. Please try again." }, { status: 500 });
  }
}
