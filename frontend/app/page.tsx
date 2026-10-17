"use client";

import Link from "next/link";
import Icon from "@/components/Icon";
import InfoSheet from "@/components/InfoSheet";
import PhoneFrame from "@/components/PhoneFrame";
import { btn, PhotoBackdrop } from "@/components/ui";
import { useAuth } from "@/lib/AuthProvider";

const imgLogo = "/brand/inform-logo-on-dark.png";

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
      <section className="relative flex min-h-full flex-col px-7 pb-6">
        <PhotoBackdrop
          src="/bg/hero.jpg"
          fade="from-canvas-deep/60 via-canvas/40 to-canvas"
        />

        <div className="relative mt-16 flex justify-center">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img alt="InForm" src={imgLogo} className="h-12 w-auto" />
        </div>

        <div className="relative mt-auto pt-16 text-on-canvas">
          <h1 className="text-display">Know Your Body. Move With Purpose.</h1>
          <p className="mt-2 text-sm text-on-canvas-muted">
            Photograph your InBody sheet and get a calorie target and workout built from it.
          </p>

          <div className="mt-6 space-y-3">
            {loading ? (
              <>
                <div className="h-tap animate-pulse rounded-control bg-on-canvas/10" />
                <div className="h-tap animate-pulse rounded-control bg-on-canvas/10" />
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
                <Link href="/sign-in" className={btn.light}>
                  Sign in
                </Link>
              </>
            )}
          </div>

          <div className="mt-4 flex flex-wrap justify-center gap-x-4 text-on-canvas-muted">
            <InfoSheet title="What is an InBody report?" label="What's an InBody sheet?">
              <p>
                An InBody machine measures your body composition by passing a small electrical
                current through you and reading how easily it travels. Muscle holds a lot of water
                and conducts well; fat does not. From that, it prints a sheet breaking your total
                weight down into skeletal muscle, body fat, and body water, limb by limb.
              </p>
              <p>
                Those numbers are more useful than weight alone, and they&apos;re what this app
                works from. It reads your sheet, then builds a daily calorie and macronutrient
                target and an exercise list around what it actually measured.
              </p>
              <ul className="space-y-2 pt-1">
                {KEY_READINGS.map((item) => (
                  <li key={item.title} className="rounded-control bg-brand-soft px-3 py-2">
                    <p className="text-xs font-bold text-brand-strong">{item.title}</p>
                    <p className="text-xs text-ink">{item.body}</p>
                  </li>
                ))}
              </ul>
            </InfoSheet>

            <InfoSheet title="Privacy and disclaimer" label="Privacy and disclaimer">
              <h3 className={sheetHeading}>A student passion project</h3>
              <p>
                InForm is an academic research prototype built by a student, not a product and not
                a company. It&apos;s shared openly so you can see how it works and judge it for
                yourself.
              </p>

              <h3 className={sheetHeading}>What happens to your sheet?</h3>
              <ul className="list-disc space-y-1.5 pl-4">
                <li>
                  <strong>This session only.</strong> If you upload or photograph a sheet, the image
                  is held in memory just long enough for you to check the extracted numbers against
                  it.
                </li>
                <li>
                  <strong>Never stored.</strong> The image is never written to a database, cloud
                  storage, disk, or logs.
                </li>
                <li>
                  <strong>Dropped when you&apos;re done.</strong> Once you save or discard a scan,
                  the image is gone. Only the numbers remain, and only if you saved them.
                </li>
                <li>
                  <strong>An account is optional.</strong> The whole flow works without one.
                  Signing up only adds saving your scans so you can see changes over time.
                </li>
              </ul>

              <h3 className={sheetHeading}>Not medical advice</h3>
              <p>
                The calorie targets, macronutrient splits and exercises here are produced by
                published formulas and fixed rules. They are general fitness information, not a
                diagnosis, prescription, or treatment plan, and they take no account of any medical
                condition, medication, injury, pregnancy, or eating disorder. Talk to a doctor or a
                registered dietitian before acting on any of it, especially if you have a health
                condition.
              </p>
              <p>
                Nothing here is a clinical measurement either. The numbers are only as good as the
                sheet they were read from. When a reading looks doubtful, the app will say so and
                ask you to check it against your sheet rather than quietly guessing.
              </p>
            </InfoSheet>
          </div>

          <p className="mt-2 text-center text-2xs text-on-canvas-muted">
            © 2026 InForm. For educational purposes only.
          </p>
        </div>
      </section>
    </PhoneFrame>
  );
}
