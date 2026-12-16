import { clerkMiddleware, createRouteMatcher } from "@clerk/nextjs/server";
import { NextResponse, type NextFetchEvent, type NextRequest } from "next/server";

// Exact segment matches only. A trailing "(.*)" would also catch sibling paths
// such as a dotted file under the same prefix, answering a redirect where the
// site must answer 404.
const isProtectedRoute = createRouteMatcher([
  "/dashboard",
  "/dashboard/(.*)",
  "/report",
  "/report/(.*)",
  "/account",
  "/account/(.*)",
  "/admin",
  "/admin/(.*)",
  "/library",
  "/library/(.*)",
]);

const withClerk = clerkMiddleware(async (auth, req) => {
  // Dev-only previews answer a real 404 outside local development. The page's own notFound()
  // runs after the root loading UI has started streaming, which leaves the status at 200.
  const path = req.nextUrl.pathname;
  if (process.env.NODE_ENV === "production" && (path === "/dev" || path.startsWith("/dev/"))) {
    return new NextResponse("Not found", { status: 404 });
  }
  if (isProtectedRoute(req)) {
    const { userId, redirectToSignIn } = await auth();
    if (!userId) {
      return redirectToSignIn({ returnBackUrl: req.url });
    }
  }
  return NextResponse.next();
});

/*
 * FlowGlance AEO beacon — keep it when editing this file.
 * AI crawlers (GPTBot, ClaudeBot, PerplexityBot…) never run JavaScript, so the fw.js snippet cannot
 * see them. When one requests a page, the hit is posted to FlowGlance after the response is on its
 * way, and a failed post is dropped. People never trigger this: the last two `config.matcher`
 * entries fire only on those user agents or on a signed agent's `signature-agent` header, and a
 * crawler on a path this file did not handle before is reported and passed straight through.
 */
const FW_SITE_KEY = process.env.NEXT_PUBLIC_FLOWGLANCE_SITE;
const FW_AI_CRAWLER = /ChatGPT-User|OAI-SearchBot|OAI-AdsBot|GPTBot|Claude-User|Claude-SearchBot|ClaudeBot|anthropic-ai|Perplexity-User|PerplexityBot|MistralAI-User|meta-externalfetcher|meta-externalagent|Meta-ExternalFetcher|Meta-ExternalAgent|FacebookBot|Google-NotebookLM|Google-CloudVertexBot|DuckAssistBot|Applebot\/|YouBot|Amazonbot|CCBot|Bytespider|cohere-ai|cohere-training-data-crawler|AI2Bot|Diffbot|PanguBot|Timpibot|omgili/i;
const FW_BEACON_HEADERS = ["host", "signature-agent", "signature-input", "signature", "sec-fetch-dest", "sec-purpose", "next-router-prefetch", "rsc"];
const FW_NOT_A_PAGE = /^\/(?:api|_next|_vercel)(?:\/|$)|\.(?:js|mjs|css|map|png|jpe?g|gif|svg|ico|webp|avif|woff2?|ttf|otf|mp4|webm)$/i;
// The paths this file handled before the beacon was added (its own matcher entries).
const FW_OWN_SCOPE = /^\/(?!_next|[^?]*\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest|txt|xml))|^\/(?:api|trpc)/;

/** True for an AI crawler or a signed agent. Reports the page it asked for; never throws, never waits. */
function reportAiCrawler(req: NextRequest, event: NextFetchEvent): boolean {
  const ua = req.headers.get("user-agent") ?? "";
  if (!FW_AI_CRAWLER.test(ua) && !req.headers.has("signature-agent")) return false;
  const path = req.nextUrl.pathname;
  if (!FW_SITE_KEY || FW_NOT_A_PAGE.test(path)) return true;
  try {
    const h: Record<string, string> = {};
    for (const name of FW_BEACON_HEADERS) {
      const value = req.headers.get(name);
      if (value) h[name] = value;
    }
    event.waitUntil(
      fetch("https://flowglance.com/api/crawl", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          k: FW_SITE_KEY,
          p: path,
          ua,
          ip: req.headers.get("cf-connecting-ip") ?? req.headers.get("true-client-ip") ?? req.headers.get("x-real-ip") ?? req.headers.get("x-forwarded-for")?.split(",")[0]?.trim(),
          h,
        }),
      }).catch(() => {}),
    );
  } catch {
    // reporting must never affect the response
  }
  return true;
}

export default function proxy(req: NextRequest, event: NextFetchEvent) {
  if (reportAiCrawler(req, event) && !FW_OWN_SCOPE.test(req.nextUrl.pathname)) return NextResponse.next();
  return withClerk(req, event);
}

export const config = {
  matcher: [
    // Skip Next.js internals and static files
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest|txt|xml)).*)",
    // Always run for API routes
    "/(api|trpc)(.*)",
    // FlowGlance AEO beacon: AI crawlers and signed agents only (see reportAiCrawler above)
    { source: "/((?!_next/|_vercel/|api/|.*\\.(?:js|mjs|css|map|png|jpe?g|gif|svg|ico|webp|avif|woff2?|ttf|otf|mp4|webm)$).*)", has: [{ type: "header", key: "user-agent", value: ".*(ChatGPT-User|OAI-SearchBot|OAI-AdsBot|GPTBot|Claude-User|Claude-SearchBot|ClaudeBot|anthropic-ai|Perplexity-User|PerplexityBot|MistralAI-User|meta-externalfetcher|meta-externalagent|Meta-ExternalFetcher|Meta-ExternalAgent|FacebookBot|Google-NotebookLM|Google-CloudVertexBot|DuckAssistBot|Applebot/|YouBot|Amazonbot|CCBot|Bytespider|cohere-ai|cohere-training-data-crawler|AI2Bot|Diffbot|PanguBot|Timpibot|omgili).*" }] },
    { source: "/((?!_next/|_vercel/|api/|.*\\.(?:js|mjs|css|map|png|jpe?g|gif|svg|ico|webp|avif|woff2?|ttf|otf|mp4|webm)$).*)", has: [{ type: "header", key: "signature-agent" }] },
  ],
};
