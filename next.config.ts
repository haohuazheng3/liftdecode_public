import type { NextConfig } from "next";

const isDev = process.env.NODE_ENV !== "production";

const CLERK = [
  "https://*.clerk.accounts.dev",
  "https://clerk.liftdecode.com",
  "https://*.clerk.com",
  "https://img.clerk.com",
];
const CLERK_WS = ["wss://*.clerk.accounts.dev", "wss://clerk.liftdecode.com", "wss://*.clerk.com"];
const STRIPE = ["https://js.stripe.com", "https://checkout.stripe.com", "https://api.stripe.com", "https://m.stripe.network"];
const FLOWGLANCE = ["https://flowglance.com", "https://*.flowglance.com"];
const TURNSTILE = ["https://challenges.cloudflare.com"];

// Pages are static (no per-request nonce), so Next.js needs 'unsafe-inline' for its
// hydration scripts; 'unsafe-eval' is only added for the dev server's hot reload.
const csp = [
  ["default-src", "'self'"],
  ["script-src", "'self'", "'unsafe-inline'", ...(isDev ? ["'unsafe-eval'"] : []), ...CLERK, ...STRIPE, ...FLOWGLANCE, ...TURNSTILE],
  ["style-src", "'self'", "'unsafe-inline'"],
  ["img-src", "'self'", "data:", "blob:", "https:"],
  ["font-src", "'self'", "data:"],
  ["connect-src", "'self'", ...CLERK, ...CLERK_WS, ...STRIPE, ...FLOWGLANCE, ...TURNSTILE],
  ["frame-src", ...STRIPE.slice(0, 2), ...TURNSTILE, "https://*.clerk.com", "https://*.clerk.accounts.dev", "https://clerk.liftdecode.com"],
  ["worker-src", "'self'", "blob:"],
  ["media-src", "'self'"],
  ["object-src", "'none'"],
  ["base-uri", "'self'"],
  ["form-action", "'self'", "https://checkout.stripe.com"],
  ["frame-ancestors", "'none'"],
  ["upgrade-insecure-requests"],
]
  .map((directive) => directive.join(" "))
  .join("; ");

const securityHeaders = [
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-DNS-Prefetch-Control", value: "on" },
  {
    key: "Permissions-Policy",
    value: 'camera=(), microphone=(), geolocation=(), payment=(self "https://js.stripe.com")',
  },
  { key: "Content-Security-Policy", value: csp },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  images: {
    remotePatterns: [{ protocol: "https", hostname: "img.clerk.com" }],
  },
  async redirects() {
    return [
      // Retired v1 post; the plateau hub covers the same question and links every cause.
      { source: "/blog/plateaus/why-your-lifts-stall", destination: "/blog/plateaus", permanent: true },
      // SEO v5 (2026-10-31): 42 off-core pages removed; each goes to the closest page that answers the same need (research/seo-v5/deletions.json).
      { source: "/blog/form", destination: "/blog", permanent: true },
      { source: "/blog/form/page/:n", destination: "/blog", permanent: true },
      { source: "/blog/form/barbell-row-form", destination: "/blog/strength/how-to-get-stronger", permanent: true },
      { source: "/blog/form/hip-thrust-form", destination: "/blog/plateaus/why-am-i-not-gaining-muscle", permanent: true },
      { source: "/blog/form/lat-pulldown-form", destination: "/blog/plateaus/why-am-i-not-gaining-muscle", permanent: true },
      { source: "/blog/form/pull-up-form", destination: "/blog/strength/what-percent-of-men-can-do-a-pull-up", permanent: true },
      { source: "/blog/form/romanian-deadlift-form", destination: "/blog/strength/how-to-increase-deadlift", permanent: true },
      { source: "/blog/form/squat-form", destination: "/blog/strength/how-to-get-stronger", permanent: true },
      { source: "/blog/form/bench-press-form", destination: "/blog/plateaus/bench-press-plateau", permanent: true },
      { source: "/blog/form/deadlift-form", destination: "/blog/strength/how-to-increase-deadlift", permanent: true },
      { source: "/blog/form/bulgarian-split-squat-form", destination: "/blog/plateaus/why-am-i-not-gaining-muscle", permanent: true },
      { source: "/blog/form/overhead-press-form", destination: "/blog/strength/how-to-get-stronger", permanent: true },
      { source: "/blog/physique/how-to-grow-calves", destination: "/blog/plateaus/why-am-i-not-gaining-muscle", permanent: true },
      { source: "/blog/physique/how-to-grow-forearms", destination: "/blog/plateaus/why-am-i-not-gaining-muscle", permanent: true },
      { source: "/blog/physique/how-to-build-bigger-arms", destination: "/blog/plateaus/why-are-my-biceps-not-growing", permanent: true },
      { source: "/blog/physique/how-to-get-bigger-legs", destination: "/blog/plateaus/why-am-i-not-gaining-muscle", permanent: true },
      { source: "/blog/physique/how-to-build-upper-chest", destination: "/blog/plateaus/why-am-i-not-gaining-muscle", permanent: true },
      { source: "/blog/physique/how-to-build-muscle-as-a-woman", destination: "/blog/physique/how-long-does-it-take-to-build-muscle", permanent: true },
      { source: "/blog/physique/strength-training-for-women-over-40", destination: "/blog/physique/how-long-does-it-take-to-build-muscle", permanent: true },
      { source: "/blog/physique/strength-training-for-women-over-50", destination: "/blog/physique/how-long-does-it-take-to-build-muscle", permanent: true },
      { source: "/blog/physique/strength-training-over-40", destination: "/blog/physique/how-long-does-it-take-to-build-muscle", permanent: true },
      { source: "/blog/physique/building-muscle-after-50", destination: "/blog/physique/how-long-does-it-take-to-build-muscle", permanent: true },
      { source: "/blog/physique/can-fat-turn-into-muscle", destination: "/tools/body-recomposition-calculator", permanent: true },
      { source: "/blog/programming/drop-sets", destination: "/blog/programming/progressive-overload", permanent: true },
      { source: "/blog/programming/myo-reps", destination: "/blog/programming/progressive-overload", permanent: true },
      { source: "/blog/programming/how-long-should-a-workout-be", destination: "/tools/training-volume-calculator", permanent: true },
      { source: "/blog/programming/how-many-reps-to-build-muscle", destination: "/blog/plateaus/why-am-i-not-gaining-muscle", permanent: true },
      { source: "/blog/programming/how-many-exercises-per-muscle-group", destination: "/tools/training-volume-calculator", permanent: true },
      { source: "/blog/programming/how-long-to-rest-between-sets", destination: "/blog/programming/progressive-overload", permanent: true },
      { source: "/blog/programming/muscle-confusion", destination: "/blog/programming/progressive-overload", permanent: true },
      { source: "/blog/programming/undulating-periodization", destination: "/blog/programming/double-progression", permanent: true },
      { source: "/blog/programming/free-weights-vs-machines", destination: "/blog/programming/progressive-overload", permanent: true },
      { source: "/blog/programming/how-many-sets-per-muscle-group-per-week", destination: "/tools/training-volume-calculator", permanent: true },
      { source: "/blog/programs/arnold-split", destination: "/blog/programs/intermediate-workout-program", permanent: true },
      { source: "/blog/programs/bro-split", destination: "/blog/programs/intermediate-workout-program", permanent: true },
      { source: "/blog/programs/push-pull-legs", destination: "/blog/programs/intermediate-workout-program", permanent: true },
      { source: "/blog/programs/upper-lower-split", destination: "/blog/programs/intermediate-workout-program", permanent: true },
      { source: "/blog/nutrition/is-the-anabolic-window-real", destination: "/blog/nutrition/how-much-protein-per-meal", permanent: true },
      { source: "/blog/recovery/how-many-rest-days-a-week", destination: "/blog/recovery/how-long-does-it-take-muscles-to-recover", permanent: true },
      { source: "/glossary/myofibrillar-hypertrophy", destination: "/blog/plateaus/why-am-i-not-gaining-muscle", permanent: true },
      { source: "/glossary/mind-muscle-connection", destination: "/glossary", permanent: true },
      { source: "/glossary/time-under-tension", destination: "/glossary", permanent: true },
      { source: "/glossary/hypertrophy", destination: "/blog/plateaus/why-am-i-not-gaining-muscle", permanent: true },
      { source: "/glossary/mechanical-tension", destination: "/blog/plateaus/why-am-i-not-gaining-muscle", permanent: true },
    ];
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [...securityHeaders],
      },
    ];
  },
};

export default nextConfig;
