import { NextResponse } from "next/server";
import { z } from "zod";
import { captureFromUnknown } from "@/lib/errors";
import { clientIp, rateLimit } from "@/lib/ratelimit";
import { CHECK_LIFTS, CHECK_UNITS, createCheck } from "@/lib/stall-check";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const Body = z.object({
  lift: z.enum(CHECK_LIFTS),
  value: z.number().positive().max(3000),
  unit: z.enum(CHECK_UNITS),
  basis: z.enum(["estimated max", "best set", "total", "max reps"]),
  source: z.string().regex(/^[a-z0-9:-]{2,60}$/),
});

/** Save a calculator result for a four-week check-in. Anonymous: the random token is the only key. */
export async function POST(req: Request) {
  try {
    const rl = await rateLimit(`check:create:${clientIp(req.headers)}`, 20, 3600);
    if (!rl.ok) return NextResponse.json({ error: "You've saved a lot of numbers in the last hour. Try again later." }, { status: 429 });
    const parsed = Body.safeParse(await req.json().catch(() => null));
    if (!parsed.success) return NextResponse.json({ error: "That number could not be saved." }, { status: 400 });
    const { lift, value, unit, basis, source } = parsed.data;
    if (unit === "reps" ? lift !== "pullups" : lift === "pullups") {
      return NextResponse.json({ error: "That unit does not fit this lift." }, { status: 400 });
    }
    const check = await createCheck({ lift, value: Math.round(value * 100) / 100, unit, basis, source });
    return NextResponse.json({ token: check.token, checkAfter: check.checkAfter.toISOString() });
  } catch (e) {
    await captureFromUnknown(e, "api:check:create");
    return NextResponse.json({ error: "Could not save right now. Please try again." }, { status: 500 });
  }
}
