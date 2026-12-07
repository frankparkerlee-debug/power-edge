import type { Metadata } from "next";
import { site } from "@/lib/site";
import { Container, SectionHeading } from "@/components/ui";
import { PageHero, CtaBand, FeatureList } from "@/components/blocks";
import { FaqSection } from "@/components/service-blocks";
import { FinancingCalculator } from "@/components/FinancingCalculator";
import { FinancingPrequal } from "@/components/FinancingPrequal";
import { Reviews } from "@/components/Reviews";

export const metadata: Metadata = {
  alternates: { canonical: `${site.url}/financing` },
  title: "Roof & Deductible Financing in DFW",
  description:
    "Can't cover your roof deductible up front? PowerEdge finances it in house: 4 or 12 monthly payments at 0% interest, from $250 down, across Dallas–Fort Worth.",
};

const faqs = [
  {
    q: "Does PowerEdge finance roof deductibles in Texas?",
    a: "Yes. PowerEdge finances insurance deductibles and full roof projects in house: 4 monthly payments or 12 monthly payments, both at 0% interest, from as little as $250 down, subject to approval. PowerEdge is the lender; there is no third-party loan. You always pay your full deductible over time.",
  },
  {
    q: "Is financing my roof deductible legal in Texas?",
    a: "Yes. Texas law (HB 2102) bans a contractor from waiving, paying, or absorbing your deductible, but financing it is legal, because you still pay your full deductible over time. A payment plan is fully compliant; a waiver is a crime.",
  },
  {
    q: "Why is my deductible so high?",
    a: "Most Texas policies use a percentage wind/hail deductible, often 1–2% of your home's insured value. On a $400,000–$500,000 home that's $4,000–$10,000 out of pocket before work starts. That's exactly the gap financing is built to bridge.",
  },
  {
    q: "What payment plans do you offer?",
    a: "Two in-house plans, subject to approval, and both at 0% interest: pay in 4 monthly payments, or spread it over 12. No finance charge either way, so the amount you finance is the amount you pay. Final terms are provided in writing before you sign.",
  },
  {
    q: "Do I need money down?",
    a: "As little as $250 down, subject to approval. You spread the rest of your deductible (or the full project, if you're paying out of pocket) over 4 or 12 monthly payments at 0%, and we schedule the work now.",
  },
  {
    q: "Can you finance the whole roof, not just the deductible?",
    a: "Yes. If you don't have a claim, or your claim came in low on an older, actual-cash-value roof, we can finance the full project so you're not stuck waiting.",
  },
  {
    q: "I already have an estimate from another roofer. Can you still help?",
    a: "Absolutely. Bring the estimate. We can do the work and set you up with financing so the out-of-pocket isn't what stops you.",
  },
];

const steps = [
  "Free inspection, we document the damage for your claim",
  "You choose: finance your deductible, or the full project",
  "Start for as little as $250 down, in 4 or 12 monthly payments at 0% interest (subject to approval)",
  "We schedule the work now so you don't wait to save up",
];

export default function FinancingPage() {
  return (
    <>
      <PageHero
        kicker="Roof & deductible financing · Dallas–Fort Worth"
        title="Can't cover your deductible? We finance it ourselves."
        intro="Your roof can't be replaced until the deductible's handled, but you don't have to pay it in one lump sum. We finance it ourselves, in house, rather than handing you to a lender: from as little as $250 down, with the rest in 4 or 12 monthly payments at 0% interest while the work gets going. You always pay your full deductible over time; we never waive it (that's illegal in Texas)."
        badge="See my payment, no credit impact"
        badgeHref="#prequal"
      />

      {/* Calculator + pre-qualify */}
      <section className="bg-paper py-20 sm:py-28">
        <Container>
          <SectionHeading
            kicker="See it, then pre-qualify"
            title="Turn a big deductible into a small monthly payment."
            intro="Check what your deductible looks like spread over time, then pre-qualify with a soft check that won't touch your credit score."
          />
          <div className="mt-10 grid gap-6 lg:grid-cols-2 lg:items-start">
            <FinancingCalculator ctaHref="#prequal" />
            <div id="prequal" className="scroll-mt-24">
              <FinancingPrequal />
            </div>
          </div>
          <p className="mt-6 text-center text-sm text-fg-dim">
            Illustrative estimate, not a financing offer. Your actual payment
            depends on the plan you choose and credit approval.
          </p>
        </Container>
      </section>

      {/* Who it's for */}
      <section className="bg-ink py-16 sm:py-20">
        <Container>
          <SectionHeading
            dark
            kicker="Who this is for"
            title="If any of these is you, don't wait to save up."
          />
          <div className="mt-10 grid gap-4 sm:grid-cols-2">
            {[
              {
                h: "Approved, but the deductible's too steep",
                p: "Texas deductibles run 1–2% of home value, $5,000–$10,000 before work starts. Finance it and start now.",
              },
              {
                h: "Your insurance check came in low",
                p: "Older roofs get put on actual-cash-value, a depreciated check that doesn't cover the job. We finance the gap.",
              },
              {
                h: "No claim: you're paying out of pocket",
                p: "No storm claim? We can finance the full project so a new roof isn't a lump-sum decision.",
              },
            ].map((c) => (
              <div
                key={c.h}
                className="rounded-card border border-line bg-ink-2 p-6"
              >
                <h3 className="font-display text-lg font-bold text-fg-inv">
                  {c.h}
                </h3>
                <p className="mt-1 text-sm leading-relaxed text-fg-inv-dim">
                  {c.p}
                </p>
              </div>
            ))}
          </div>
          <p className="mt-8 flex items-center justify-center gap-2 text-center text-sm text-fg-inv-dim">
            <span aria-hidden>⏳</span>
            Storm damage worsens with every rain and Texas claims have filing
            deadlines, financing lets you get the roof done now, not months from
            now.
          </p>
        </Container>
      </section>

      {/* How it works */}
      <section className="bg-paper py-20 sm:py-28">
        <Container>
          <SectionHeading
            kicker="How it works"
            title="Four steps, no lump sum."
          />
          <div className="mt-10">
            <FeatureList items={steps} />
          </div>
        </Container>
      </section>

      <Reviews />

      <FaqSection faqs={faqs} title="Financing questions, answered straight." />

      <CtaBand
        heading="Stuck on the out-of-pocket? Let's fix that."
        sub="Free inspection, financing from as little as $250 down, and we schedule the work now. You pay your full deductible over time, never waived."
      />
    </>
  );
}
