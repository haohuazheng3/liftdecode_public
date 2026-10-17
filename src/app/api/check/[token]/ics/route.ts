import { captureFromUnknown } from "@/lib/errors";
import { absoluteUrl } from "@/lib/seo";
import { getCheckByToken, icsFor } from "@/lib/stall-check";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** The check-in as a calendar event, so the reminder lives in the visitor's own calendar. */
export async function GET(_req: Request, ctx: RouteContext<"/api/check/[token]/ics">) {
  try {
    const { token } = await ctx.params;
    const check = await getCheckByToken(token);
    if (!check) return new Response("Not found", { status: 404 });
    return new Response(icsFor(check, absoluteUrl(`/check/${check.token}`)), {
      headers: {
        "content-type": "text/calendar; charset=utf-8",
        "content-disposition": 'attachment; filename="liftdecode-check-in.ics"',
        "cache-control": "private, no-store",
        "x-robots-tag": "noindex",
      },
    });
  } catch (e) {
    await captureFromUnknown(e, "api:check:ics");
    return new Response("Could not build the calendar file.", { status: 500 });
  }
}
