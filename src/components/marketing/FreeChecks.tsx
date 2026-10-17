import Link from "next/link";
import { SectionHeading } from "./SectionHeading";

/**
 * Free checks for visitors who are not ready to take the diagnosis yet: the tools and standards
 * pages lifters search for most. Also the homepage's only links into the content, which is how
 * search engines find and weigh those pages.
 */
/** Problem pages: where a lifter who is stuck right now lands, one step from the diagnosis. */
const STUCK: { href: string; label: string }[] = [
  { href: "/blog/plateaus/why-am-i-not-gaining-muscle", label: "Not gaining muscle" },
  { href: "/blog/strength/how-to-get-stronger", label: "Not getting stronger" },
  { href: "/blog/plateaus/bench-press-plateau", label: "Bench stuck" },
  { href: "/blog/plateaus/why-am-i-not-gaining-weight", label: "Scale won't move" },
  { href: "/blog/plateaus/signs-of-overtraining", label: "Always tired, lifts falling" },
  { href: "/blog/physique/natural-bodybuilding", label: "Near my natural limit?" },
];

const CHECKS: { href: string; label: string; text: string }[] = [
  { href: "/blog/strength/bench-press-standards", label: "Is your bench good?", text: "Standards by bodyweight, age and sex, with a checker." },
  { href: "/blog/strength/what-percent-of-men-can-bench-315", label: "How rare is 315?", text: "Where three plates puts you, from gym floor to meet." },
  { href: "/blog/strength/what-percentage-of-men-can-bench-225", label: "How rare is 225?", text: "Two plates, by bodyweight, with your own number." },
  { href: "/tools/bench-press-calculator", label: "Bench max from any set", text: "Your 1RM from a set of 2–10, and how it compares." },
  { href: "/blog/strength/1000-lb-club", label: "1000 lb club", text: "How far your total is from 1,000, and how rare it is at your weight." },
  { href: "/tools/plate-calculator", label: "What's on the bar?", text: "Plates per side for any weight, and what 2, 3 or 4 plates weigh." },
  { href: "/tools/bulking-calorie-calculator", label: "Bulking calories", text: "A surplus sized to how fast you can really grow." },
  { href: "/tools/body-recomposition-calculator", label: "Recomp calories", text: "Calories, protein, carbs and fat to lose fat and gain muscle." },
  { href: "/tools/rpe-calculator", label: "RPE to weight", text: "The full RPE chart, your max and your next-set load." },
  { href: "/glossary/newbie-gains", label: "Newbie gains", text: "How long they last, and what to change after." },
];

export function FreeChecks() {
  return (
    <section aria-labelledby="free-checks-title">
      <SectionHeading
        id="free-checks-title"
        eyebrow="Free, no sign-up"
        title={
          <>
            Check one <em>number</em> first.
          </>
        }
        intro="Not ready for the full diagnosis? These answer the questions lifters search most, with your own numbers."
      />
      <ul className="mt-8 grid gap-2.5 sm:gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {CHECKS.map((c) => (
          <li key={c.href}>
            <Link href={c.href} className="slab slab-hover flex h-full flex-col p-4 sm:p-5">
              <span className="font-semibold text-ink">
                {c.label} <span aria-hidden="true" className="text-signal">→</span>
              </span>
              <span className="mt-1 text-sm leading-snug text-ink-2">{c.text}</span>
            </Link>
          </li>
        ))}
      </ul>
      <div className="slab-inset mt-4 p-4 sm:p-5">
        <div className="eyebrow mb-2.5">Stuck right now? Start with yours</div>
        <ul className="flex flex-wrap gap-2">
          {STUCK.map((c) => (
            <li key={c.href}>
              <Link href={c.href} className="btn btn-ghost btn-sm">
                {c.label}
              </Link>
            </li>
          ))}
        </ul>
      </div>
      <div className="mt-5 flex flex-wrap gap-2">
        <Link href="/tools" className="btn btn-quiet -ml-2">
          All calculators <span aria-hidden="true">→</span>
        </Link>
        <Link href="/blog/strength" className="btn btn-quiet">
          Strength standards <span aria-hidden="true">→</span>
        </Link>
      </div>
    </section>
  );
}
