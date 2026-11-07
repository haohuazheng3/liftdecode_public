import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage, type LegalSection } from "@/components/trust/LegalPage";

export const metadata: Metadata = {
  alternates: { canonical: "/privacy" },
  title: "Privacy policy",
  description:
    "What LiftDecode collects (answers, reports, sign-in email, payment status, analytics), where it lives, who processes it, how long it is kept, how to delete it.",
};

const LAST_UPDATED = "2026-10-31";

const SECTIONS: LegalSection[] = [
  {
    id: "who",
    title: "Who we are and how to reach us",
    body: (
      <>
        <p>
          This site, liftdecode.com, is operated by <strong>LiftDecode</strong> (&ldquo;we&rdquo;, &ldquo;us&rdquo;).
          For anything in this policy — a question, a copy of your data, a deletion — email{" "}
          <a href="mailto:contact@liftdecode.com">contact@liftdecode.com</a>. We reply within 2 business days. We
          are the controller of the personal data described here.
        </p>
        <p>
          You must be at least 16 to use LiftDecode. We do not knowingly collect data from anyone younger; if you
          believe we have, email us and we will delete it.
        </p>
      </>
    ),
  },
  {
    id: "what",
    title: "What we collect, and why",
    body: (
      <>
        <h3>Your diagnosis answers and reports</h3>
        <p>
          The answers you give in the diagnostic, the track you chose, how long you took, and the result the engine
          produced (findings, clearances, the 4-week plan and your check-offs). The answers include your sex, age,
          height and weight, how you train, eat and sleep, and signs you get in training such as cramps or dizziness;
          some of that can count as health-related information, and we use it only to produce your report. If you
          unlock a report, the written analysis is stored with it. This is the product: without it there
          is no report. We also keep the engine version so an old report is never silently recomputed.
        </p>
        <h3>An anonymous owner token</h3>
        <p>
          If you take the diagnostic before signing in, a random token in the <code>ld_anon</code> cookie is the only
          thing linking that browser to that result. It contains no personal data. When you sign in, the assessment is
          claimed by your account.
        </p>
        <h3>Your account</h3>
        <p>
          Your email address, a Clerk user id, and timestamps (created, last seen). Sign-in is email plus a 6-digit
          code — we never hold a password for you. We do not ask for your name. Your age, height, weight and the other
          numbers you enter belong to your diagnosis answers above, not to your account.
        </p>
        <h3>Payment status</h3>
        <p>
          Which product you bought (single report or membership), the Stripe customer, checkout session, subscription
          and invoice identifiers, the amount, currency, any promo code, the email Stripe used, and whether the purchase
          was refunded. <strong>We never see or store card numbers</strong>; Stripe handles those entirely.
        </p>
        <h3>Member tools</h3>
        <p>If you use the plateau tracker: the lifts and measurements you log, with dates, units and notes.</p>
        <h3>Stall checks from the calculators</h3>
        <p>
          If you press &ldquo;Save&rdquo; under a calculator result: the lift, the number, its unit, the calculator it came
          from, the date, and the number you enter when you check in. It is tied to a random link, not to you: no email,
          no name, no account and no IP address is stored with it. The link is also kept in your own browser so the
          calculator can show it again. Anyone with the link can open that check, so keep it to yourself.
        </p>
        <h3>Contact messages</h3>
        <p>
          Name, email and message from the contact form, plus the IP address and browser user-agent that sent it, so
          we can tell people from bots and answer you.
        </p>
        <h3>Email you send us</h3>
        <p>
          If you email contact@liftdecode.com — or any address at this domain — the whole message is kept: sender,
          subject, body and the mail headers, in our database and in the mailbox we answer from, so we can reply and
          keep the thread.
        </p>
        <h3>Technical and error logs</h3>
        <p>
          When something breaks we record the error name, message, stack, route and a coarse fingerprint so we can fix
          it. Rate-limit counters are keyed by route and IP address and expire on their own.
        </p>
        <h3>Analytics (FlowGlance)</h3>
        <p>
          We use one analytics service, FlowGlance, to understand how the diagnostic is used. It records page views,
          clicks, scroll depth, the path you take through the site, and JavaScript errors. Because we have{" "}
          <strong>deep capture switched on</strong>, it also records the <strong>text you type into forms</strong> on
          this site and <strong>images you upload</strong>, and once you are signed in it is told your{" "}
          <strong>email address</strong> so your sessions can be identified (mainly so we can exclude our own traffic
          and follow up on a bug you report).
        </p>
        <p>
          Whether FlowGlance runs by default depends on where you are, which we read from the country your IP address
          belongs to (we do not store it):
        </p>
        <ul>
          <li>
            <strong>EU/EEA, UK and Switzerland</strong> — FlowGlance runs only if you choose &ldquo;Accept&rdquo; in
            the cookie banner. Choose &ldquo;Essential only&rdquo; and it is never loaded. If we cannot tell where you
            are, we treat you the same way.
          </li>
          <li>
            <strong>Everywhere else</strong> — there is no banner and FlowGlance runs by default. You can turn it off at
            any time with <strong>&ldquo;Do not track me&rdquo;</strong> in the footer of every page: it stores your
            choice in the <code>ld_consent</code> cookie and FlowGlance is not loaded again in that browser. If your
            browser sends a Global Privacy Control signal, we treat that as the same opt-out.
          </li>
        </ul>
        <p>
          See <a href="#cookies">Cookies</a> for the cookies involved and how to change your mind later.
        </p>
      </>
    ),
  },
  {
    id: "legal-basis",
    title: "The legal basis we rely on",
    body: (
      <>
        <ul>
          <li>
            <strong>Performing our contract with you</strong> — storing answers and producing reports, running your
            account, taking payment, granting access, answering your messages.
          </li>
          <li>
            <strong>Our legitimate interests</strong> — keeping the service secure (rate limits, error logs, the
            honeypot on the contact form), preventing fraud and abuse, and improving the questions and rules based on
            aggregate patterns.
          </li>
          <li>
            <strong>Your consent</strong> — for FlowGlance analytics in the EU/EEA, UK and Switzerland. You can withdraw
            it at any time with &ldquo;Do not track me&rdquo; in the footer; see <a href="#cookies">Cookies</a>.
          </li>
          <li>
            <strong>Our legitimate interest in understanding how the site is used</strong> — for FlowGlance analytics
            everywhere else, with an opt-out on every page (&ldquo;Do not track me&rdquo;) that we always honour.
          </li>
          <li>
            <strong>Legal obligations</strong> — keeping payment records for tax and accounting purposes.
          </li>
        </ul>
      </>
    ),
  },
  {
    id: "processors",
    title: "Who processes your data for us",
    body: (
      <>
        <p>We keep the list short and each provider only sees what it needs for its job.</p>
        <ul>
          <li>
            <strong>Neon</strong> — our Postgres database, hosted in the US East region. Holds everything in the
            &ldquo;What we collect&rdquo; section except card data.
          </li>
          <li>
            <strong>Clerk</strong> — sign-in. Holds your email address, sends the 6-digit code, and issues the session
            cookies.
          </li>
          <li>
            <strong>Stripe</strong> — payments. Holds your card details and billing information; sends us the
            identifiers and status listed above.
          </li>
          <li>
            <strong>FlowGlance</strong> — analytics: with your consent in the EU/EEA, UK and Switzerland, by default
            with an opt-out everywhere else, as described above.
          </li>
          <li>
            <strong>Anthropic</strong> — writes your paid report. Only after you pay, your diagnosis answers and the
            engine&rsquo;s findings are sent to Anthropic&rsquo;s API, where the Claude model writes the analysis. Your
            email, name and payment details are never sent. Anthropic&rsquo;s commercial terms do not allow it to train
            its models on this data.
          </li>
          <li>
            <strong>Vercel</strong> — hosts the site and its server code; sees request logs (IP address, URL,
            user-agent) in the ordinary course of serving pages.
          </li>
          <li>
            <strong>Cloudflare</strong> — DNS; inbound email for liftdecode.com (Cloudflare Email Routing receives
            every message to an address at this domain and hands it to our server through a Cloudflare Email Worker,
            which also delivers contact-form notifications to us); and nightly backups of our database, stored
            encrypted at rest in Cloudflare R2 and deleted after 30 days.
          </li>
        </ul>
        <p>
          We do not sell personal data, do not share it with advertisers, and do not use it to train language models.
          We disclose it only to the providers above, or if the law requires it.
        </p>
      </>
    ),
  },
  {
    id: "cookies",
    title: "Cookies",
    body: (
      <>
        <p>These are all of them:</p>
        <ul>
          <li>
            <strong>Clerk session cookies</strong> (essential) — keep you signed in. Set when you sign in; removed when
            you sign out or the session expires.
          </li>
          <li>
            <strong>Stripe</strong> (essential) — set by Stripe during checkout for fraud prevention and to complete the
            payment.
          </li>
          <li>
            <strong>ld_anon</strong> (essential) — lets an anonymous visitor own the diagnosis they just completed and
            come back to their result. Random token, no personal data, kept for 90 days.
          </li>
          <li>
            <strong>ld_consent</strong> — remembers whether you accepted analytics or turned them off (the banner, or
            &ldquo;Do not track me&rdquo;), so the choice sticks. Kept for 180 days.
          </li>
          <li>
            <strong>ld_region</strong> — remembers only whether your location needs the consent banner
            (&ldquo;optin&rdquo; or &ldquo;notice&rdquo;), so we do not look it up on every visit. No country, no IP
            address. Kept for 180 days.
          </li>
          <li>
            <strong>FlowGlance</strong> (analytics) — set only while FlowGlance runs: after &ldquo;Accept&rdquo; in the
            EU/EEA, UK and Switzerland, by default elsewhere unless you opted out. Used to tell one visit from another
            and to link sessions to your account once signed in.
          </li>
        </ul>
        <p>
          To turn analytics off, use &ldquo;Do not track me&rdquo; in the footer. To ask again from scratch, delete the{" "}
          <code>ld_consent</code> cookie in your browser. Blocking essential cookies will stop sign-in and checkout from
          working.
        </p>
      </>
    ),
  },
  {
    id: "retention",
    title: "How long we keep things",
    body: (
      <>
        <ul>
          <li>
            <strong>Assessments, reports, plan check-offs, tracker entries</strong> — for as long as your account
            exists. Anonymous assessments that are never claimed by an account are kept so the <code>ld_anon</code>{" "}
            cookie can find them again, and may be deleted after the cookie&rsquo;s 90 days have passed.
          </li>
          <li>
            <strong>Stall checks</strong> — 400 days from the day they were saved, then deleted automatically. Send us
            the link to have one deleted sooner.
          </li>
          <li>
            <strong>Account</strong> — until you ask us to delete it.
          </li>
          <li>
            <strong>Payment records</strong> — as long as tax and accounting law requires, typically 7 years, even
            after the account is deleted. Card details are Stripe&rsquo;s and follow Stripe&rsquo;s retention.
          </li>
          <li>
            <strong>Contact messages and email you send us</strong> — until the conversation is closed and no longer
            needed, then deleted.
          </li>
          <li>
            <strong>Backups</strong> — a nightly copy of the database is kept for 30 days, then deleted. Anything you
            ask us to delete disappears from the backups within that window.
          </li>
          <li>
            <strong>Error logs and rate-limit counters</strong> — error records are cleared once resolved; rate-limit
            windows expire within minutes.
          </li>
          <li>
            <strong>Analytics</strong> — per FlowGlance&rsquo;s retention; we can ask FlowGlance to delete the sessions
            linked to your email on request.
          </li>
        </ul>
      </>
    ),
  },
  {
    id: "rights",
    title: "Your rights, and how to use them",
    body: (
      <>
        <p>
          Wherever you live, you can ask us to <strong>show you</strong> the data we hold about you, <strong>correct</strong>{" "}
          it, <strong>delete</strong> it, <strong>restrict</strong> or <strong>object</strong> to how we use it, or
          give you a <strong>copy</strong> in a portable format. If you are in the EU/EEA, UK, Switzerland, California
          or another place with a privacy law, these are legal rights; everywhere else we honour them anyway.
        </p>
        <p>
          To use any of them, email <a href="mailto:contact@liftdecode.com">contact@liftdecode.com</a> from the
          address on your account so we can verify it is you. Deletion removes your account, assessments, reports and
          tracker data, and cancels any active membership; payment records we are legally required to keep are
          retained, and copies in nightly backups expire within 30 days. We respond within 2 business days and
          complete requests within 30 days.
        </p>
        <p>
          If you think we have handled your data badly, tell us first — we would rather fix it. You also have the right
          to complain to your local data-protection authority.
        </p>
      </>
    ),
  },
  {
    id: "transfers",
    title: "Where your data goes",
    body: (
      <>
        <p>
          Our database and hosting are in the United States, and our providers operate globally. If you are outside the
          US, your data is transferred there. Our providers rely on standard contractual clauses or equivalent
          safeguards for those transfers, and we choose providers with strong security practices.
        </p>
      </>
    ),
  },
  {
    id: "security",
    title: "Security",
    body: (
      <>
        <p>
          All traffic is encrypted in transit. There are no passwords to steal: sign-in is by one-time code. Card data
          never touches our servers. Access to the database is limited to the operator and to the site&rsquo;s own
          server code. Anonymous results are protected by a long random token, not a guessable id. No system is
          perfectly secure; if we ever learn of a breach affecting your data we will tell you without undue delay.
        </p>
      </>
    ),
  },
  {
    id: "changes",
    title: "Changes to this policy",
    body: (
      <>
        <p>
          When we change something that matters — a new provider, a new category of data, a new use — we update the
          date at the top and, if you have an account, tell you by email before it takes effect. Minor wording fixes
          just update the date.
        </p>
      </>
    ),
  },
];

export default function PrivacyPage() {
  return (
    <LegalPage
      eyebrow="Privacy policy"
      lastUpdated={LAST_UPDATED}
      title={
        <>
          What we keep, and what we <em>don&rsquo;t</em>.
        </>
      }
      lede="LiftDecode stores your answers because they are the product, your email because you sign in with it, and your payment status because you paid. Here is the rest, in plain English."
      summary={[
        "Your diagnosis answers and reports are stored in a Postgres database (Neon, US East) for as long as your account exists; nightly backups in Cloudflare R2 are deleted after 30 days.",
        "Sign-in is by email code through Clerk. No password. Payments are by Stripe; we never see card numbers.",
        "Your paid report is written by Anthropic's Claude from your answers, only after you pay. Your email, name and payment details are never sent to it.",
        <>
          Analytics is FlowGlance: opt-in in the EU/EEA, UK and Switzerland; on by default elsewhere, with &ldquo;Do
          not track me&rdquo; in every page&rsquo;s footer. With deep capture on, it records what you type into
          forms, images you upload, and your signed-in email — not just page views.
        </>,
        "Six cookies in total: Clerk session, Stripe, ld_anon, ld_consent, ld_region, FlowGlance. The first three are essential.",
        <>
          Delete everything by emailing <a href="mailto:contact@liftdecode.com">contact@liftdecode.com</a>. We reply
          within 2 business days.
        </>,
        <>
          Not medical advice, and you must be 16 or older. See the <Link href="/terms">terms</Link>.
        </>,
      ]}
      sections={SECTIONS}
      related={[
        { href: "/terms", label: "Terms of service" },
        { href: "/refunds", label: "Refunds & cancellation" },
        { href: "/contact", label: "Contact" },
      ]}
    />
  );
}
