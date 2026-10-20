"use client";

import Link from "next/link";
import Icon from "@/components/Icon";
import InfoSheet from "@/components/InfoSheet";
import PhoneFrame from "@/components/PhoneFrame";
import Source from "@/components/Source";
import { btn, Card, cardClass, Tag, Wordmark } from "@/components/ui";
import { useAuth } from "@/lib/AuthProvider";

// No stored run holds a calorie target: data/samples/extractions.json has sheet
// readings only, and a target also needs a profile. These are compute_targets()
// output (src/inform/nutrition_engine.py) for the stored synthetic_270_clean read
// (lean body mass 39.0 kg) with fat loss and very active (1.725), rounded for
// display. tests/test_nutrition_engine.py::test_home_sample_plan_matches_engine
// fails if the engine or that sample drifts from these numbers.
const SAMPLE_PLAN = {
  calories: 1591,
  macros: [
    { label: "Protein", grams: 94 },
    { label: "Carbs", grams: 205 },
    { label: "Fats", grams: 44 },
    { label: "Fiber", grams: 22 },
  ],
};

// The profile behind SAMPLE_PLAN, so the sample numbers say whose they are.
const SAMPLE_PROFILE = "39.0 kg lean mass, fat loss, very active";

// "Not stored" is ADR-0011: no sheet image is ever persisted.
const TRUST = ["No account needed", "Your photo isn't stored"];

const STEPS = [
  { verb: "Photograph", rest: "your sheet" },
  { verb: "Check", rest: "what we read" },
  { verb: "Get", rest: "your plan" },
];

const KEY_READINGS = [
  {
    title: "Lean Body Mass",
    body: "drives the calorie maths, through the Katch–McArdle equation.",
  },
  {
    title: "Left / Right Limb Readings",
    body: "surface muscle imbalances, which decide the corrective exercises.",
  },
  {
    title: "Body Fat Percentage",
    body: "shapes the calorie deficit or surplus for your goal.",
  },
];

const sheetHeading = "pt-2 text-sm font-bold text-ink";

export default function Home() {
  const { account, loading } = useAuth();

  return (
    <PhoneFrame bg="bg-canvas">
      <section className="flex min-h-full flex-col px-5 pt-6 pb-4 text-on-canvas">
        <Wordmark />

        <h1 className="mt-10 text-display">
          Your InBody sheet, turned into a plan.
        </h1>
        <p className="mt-3 text-sm text-on-canvas-muted">
          Photograph the printout and check what we read. The plan is computed
          from it.
        </p>

        <section className="relative mt-6">
          <h2 className="sr-only">A sample sheet and the plan computed from it</h2>
          <figure className="absolute top-0 left-0 z-10 w-[132px] -rotate-3 rounded-card bg-surface p-2 shadow-card">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/samples/synthetic_270_clean.jpg"
              alt="The sample InBody 270 sheet"
              className="h-[150px] w-full rounded-control object-cover object-top"
            />
            <figcaption className="mt-1.5 font-mono text-2xs text-ink-muted">
              sample sheet
            </figcaption>
          </figure>
          <Card className="ml-[72px] min-h-[196px] py-4 pr-4 pl-[92px]">
            <Tag>Sample</Tag>
            <p className="mt-2.5 text-display tabular-nums text-ink">
              {SAMPLE_PLAN.calories.toLocaleString("en-US")}
            </p>
            <p className="text-xs text-ink-muted">kcal a day</p>
            <dl className="mt-3 grid grid-cols-2 gap-x-2 gap-y-2">
              {SAMPLE_PLAN.macros.map((m) => (
                <div key={m.label}>
                  <dt className="text-xs text-ink-muted">{m.label}</dt>
                  <dd className="text-subheading tabular-nums text-ink">
                    {m.grams}
                    <span className="text-xs font-normal text-ink-muted">g</span>
                  </dd>
                </div>
              ))}
            </dl>
          </Card>
        </section>
        <p className="mt-3 text-xs text-on-canvas-muted">
          For this sheet: {SAMPLE_PROFILE}.
        </p>
        <Source kind="sample" className="mt-0.5" />

        <div className="mt-6 space-y-3">
          {loading ? (
            <>
              <div className="h-12 animate-pulse rounded-full bg-line" />
              <div className="h-12 animate-pulse rounded-full bg-line" />
            </>
          ) : account ? (
            <Link href="/dashboard" className={btn.primary}>
              Go to your dashboard
              <Icon name="arrowRight" size={20} />
            </Link>
          ) : (
            <>
              <Link href="/upload" className={btn.primary}>
                Scan a sheet
                <Icon name="arrowRight" size={20} />
              </Link>
              <Link href="/sign-in" className={btn.secondary}>
                Sign in
              </Link>
              <p className="flex flex-wrap justify-center gap-x-4 gap-y-1 text-xs text-on-canvas-muted">
                {TRUST.map((t) => (
                  <span key={t} className="inline-flex items-center gap-1">
                    <Icon name="check" size={14} className="text-brand-strong" />
                    {t}
                  </span>
                ))}
              </p>
            </>
          )}
        </div>

        <ol className={`${cardClass} mt-6 grid grid-cols-3 gap-2 p-4 text-center`}>
          {STEPS.map((s, i) => (
            <li key={s.verb} className="text-xs text-ink-muted">
              <span className="mx-auto mb-1.5 grid size-7 place-items-center rounded-full bg-brand-soft text-xs font-semibold text-brand-strong">
                {i + 1}
              </span>
              <span className="block text-sm font-semibold text-ink">{s.verb}</span>
              {s.rest}
            </li>
          ))}
        </ol>

        <div className="mt-2 flex justify-center text-brand-strong">
          <InfoSheet
            title="What is an InBody report?"
            label="What's an InBody sheet?"
          >
            <p>
              An InBody machine measures your body composition by passing a
              small electrical current through you and reading how easily it
              travels. Muscle holds a lot of water and conducts well; fat does
              not. From that, it prints a sheet breaking your total weight down
              into skeletal muscle, body fat, and body water, limb by limb.
            </p>
            <p>
              Those numbers are more useful than weight alone, and they&apos;re
              what this app works from. It reads your sheet, then builds a daily
              calorie and macronutrient target and an exercise list around what
              it actually measured.
            </p>
            <ul className="space-y-2 pt-1">
              {KEY_READINGS.map((item) => (
                <li
                  key={item.title}
                  className="rounded-control bg-brand-soft px-3 py-2"
                >
                  <p className="text-xs font-bold text-brand-strong">
                    {item.title}
                  </p>
                  <p className="text-xs text-ink">{item.body}</p>
                </li>
              ))}
            </ul>
          </InfoSheet>
        </div>

        <footer className="mt-auto flex flex-wrap items-center justify-center gap-x-1 pt-6 text-xs text-on-canvas-muted">
          <span>For educational use only.</span>
          <InfoSheet
            title="Privacy and disclaimer"
            label="Privacy and disclaimer"
            link
          >
            <h3 className={sheetHeading}>A student passion project</h3>
            <p>
              InForm is an academic research prototype built by a student, not a
              product and not a company. It&apos;s shared openly so you can see
              how it works and judge it for yourself.
            </p>

            <h3 className={sheetHeading}>What happens to your sheet?</h3>
            <ul className="list-disc space-y-1.5 pl-4">
              <li>
                <strong>This session only.</strong> If you upload or photograph
                a sheet, the image is held in memory just long enough for you to
                check the extracted numbers against it.
              </li>
              <li>
                <strong>Never stored.</strong> The image is never written to a
                database, cloud storage, disk, or logs.
              </li>
              <li>
                <strong>Dropped when you&apos;re done.</strong> Once you save or
                discard a scan, the image is gone. Only the numbers remain, and
                only if you saved them.
              </li>
              <li>
                <strong>An account is optional.</strong> The whole flow works
                without one. Signing up only adds saving your scans so you can
                see changes over time.
              </li>
            </ul>

            <h3 className={sheetHeading}>Not medical advice</h3>
            <p>
              The calorie targets, macronutrient splits and exercises here are
              produced by published formulas and fixed rules. They are general
              fitness information, not a diagnosis, prescription, or treatment
              plan, and they take no account of any medical condition,
              medication, injury, pregnancy, or eating disorder. Talk to a
              doctor or a registered dietitian before acting on any of it,
              especially if you have a health condition.
            </p>
            <p>
              Nothing here is a clinical measurement either. The numbers are
              only as good as the sheet they were read from. When a reading
              looks doubtful, the app will say so and ask you to check it
              against your sheet rather than quietly guessing.
            </p>
          </InfoSheet>
        </footer>
      </section>
    </PhoneFrame>
  );
}
