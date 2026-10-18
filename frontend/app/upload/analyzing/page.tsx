"use client";

import { useEffect, useState, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import PhoneFrame from "@/components/PhoneFrame";
import ReportPhoto from "@/components/ReportPhoto";
import ScreenHeader from "@/components/ScreenHeader";
import { Card } from "@/components/ui";
import { API_URL } from "@/lib/config";
import { type ReadJob } from "@/lib/inbody";
import { isSubmittableImageData } from "@/lib/photo";
import { loadJSON, saveJSON, SESSION_KEYS } from "@/lib/session";

const imgScanLine = "/icons/scan/scan-line.svg";

function AnalyzingContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const paramReadId = searchParams.get("read_id");
  const isLive = searchParams.get("live") === "1";
  const isUpload = searchParams.get("upload") === "1";

  const [readId, setReadId] = useState<string | null>(null);
  // Whether the read id has been looked for yet. Without this, the polling
  // effect below runs once with readId still null — before the session lookup
  // has committed — and takes the no-read-id branch for a read that is in fact
  // perfectly recoverable.
  const [readIdResolved, setReadIdResolved] = useState(false);
  const [progress, setProgress] = useState<number>(0);
  const [message, setMessage] = useState<string>("Starting…");
  const [error, setError] = useState<string | null>(null);
  const [elapsed, setElapsed] = useState<number>(0);

  useEffect(() => {
    // sessionStorage is a browser-only external store, unreadable during SSR.
    /* eslint-disable react-hooks/set-state-in-effect */
    setReadId(paramReadId || loadJSON<string>(SESSION_KEYS.readId));
    setReadIdResolved(true);
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [paramReadId]);

  // Elapsed seconds timer for honest feedback
  useEffect(() => {
    const interval = setInterval(() => {
      setElapsed((prev) => prev + 1);
    }, 1000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    let cancelled = false;

    // Wait for the read id lookup above rather than acting on a stale null.
    if (!readIdResolved) return;

    if (!readId) {
      // No read to resume: not in the query param, not in session. The only
      // remaining option is to start a fresh read — and only from something
      // that is actually image data. The session photo may be a sample sheet's
      // server URL (stored for side-by-side display), which decodes to garbage
      // and comes back as an unreadable photo (Requirement 1.5).
      const photo = loadJSON<string>(SESSION_KEYS.photo);
      if (isSubmittableImageData(photo)) {
        fetch(`${API_URL}/reads`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ image_data: photo, live: true }),
        })
          .then((res) => {
            if (!res.ok) throw new Error("Failed to start reading");
            return res.json();
          })
          .then((job: ReadJob) => {
            if (!cancelled) {
              saveJSON(SESSION_KEYS.readId, job.read_id);
              setReadId(job.read_id);
            }
          })
          .catch((err) => {
            console.error("Failed to start read from photo in session:", err);
            if (!cancelled) {
              saveJSON(
                SESSION_KEYS.notice,
                "We couldn't reach the server to start reading your sheet. Nothing was read, so nothing was guessed. Try again when you're back online.",
              );
              router.replace("/upload");
            }
          });
        return () => {
          cancelled = true;
        };
      }

      // Say what happened instead of inventing a refusal for a sheet that was
      // never read.
      saveJSON(
        SESSION_KEYS.notice,
        "That read was interrupted and couldn't be picked back up — the page lost track of it. Nothing was read, so nothing was guessed. Pick a sheet to start again.",
      );
      router.replace("/upload");
      return () => {
        cancelled = true;
      };
    }

    // Long polling loop that survives free-host request timeouts
    async function pollLoop() {
      while (!cancelled) {
        try {
          // Poll with a 10s server timeout to avoid host gateway cutoffs
          const res = await fetch(`${API_URL}/reads/${readId}?timeout=10`);
          if (!res.ok) {
            throw new Error(`Server returned ${res.status}`);
          }
          const job: ReadJob = await res.json();
          if (cancelled) break;

          setProgress(job.progress);
          if (job.message) setMessage(job.message);

          if (job.status === "complete") {
            const extraction = job.extraction;
            if (extraction && extraction.data) {
              saveJSON(SESSION_KEYS.reading, extraction.data);
            } else {
              saveJSON(SESSION_KEYS.reading, null);
            }
            if (extraction) {
              saveJSON(SESSION_KEYS.extraction, extraction);
            }
            saveJSON(SESSION_KEYS.readId, job.read_id);

            // Brief pause at 100% so user sees completion before transition
            await new Promise((r) => setTimeout(r, 600));
            if (!cancelled) {
              // Under Choice 1, all sheets route to /preview for side-by-side review & clarification
              router.push("/preview");
            }
            break;
          } else if (job.status === "refused") {
            const extraction = job.extraction;
            saveJSON(SESSION_KEYS.reading, null);
            if (extraction) {
              saveJSON(SESSION_KEYS.extraction, extraction);
            }
            saveJSON(SESSION_KEYS.readId, job.read_id);

            await new Promise((r) => setTimeout(r, 600));
            if (!cancelled) {
              router.push("/preview");
            }
            break;
          }

          // If still pending, loop continues next poll immediately
        } catch (err) {
          console.error("Polling error, retrying...", err);
          setError("Lost the connection to the server. Reconnecting…");
          // Wait 2 seconds before retry on network error
          await new Promise((r) => setTimeout(r, 2000));
        }
      }
    }

    pollLoop();

    return () => {
      cancelled = true;
    };
  }, [readId, readIdResolved, router, isUpload]);

  const percent = Math.min(100, Math.max(0, Math.round(progress * 100)));

  return (
    <PhoneFrame bg="bg-canvas">
      <div className="px-7 pb-12 pt-12 text-on-canvas">
        {/* Also the way out of a read taking longer than someone wants to wait;
            the job keeps running server-side either way. */}
        <ScreenHeader
          title="Reading your sheet"
          subtitle={isLive || isUpload ? "This usually takes 10–45 seconds." : undefined}
          backHref="/upload"
          backLabel="Stop waiting and go back"
        />

        <Card className="mx-auto mt-6 aspect-[5/7] w-full max-w-64 p-2">
          <div className="relative size-full overflow-hidden rounded-control bg-surface-muted">
            <ReportPhoto />
            <div className="pointer-events-none absolute inset-0 animate-scan">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img alt="" className="w-full" src={imgScanLine} />
            </div>
          </div>
        </Card>

        {/* Honest progress: a real percentage, not an endless spinner */}
        <div className="mt-6" role="progressbar" aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100} aria-label="Reading progress">
          <div className="flex items-baseline justify-between gap-3 text-xs">
            <span className="font-semibold text-brand-strong">{message}</span>
            <span className="font-semibold tabular-nums">{percent}%</span>
          </div>
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-line">
            <div
              className="h-full w-full rounded-full bg-brand transition-transform duration-300 ease-out"
              style={{ transform: `translateX(${percent - 100}%)` }}
            />
          </div>
          <p className="mt-2 text-xs tabular-nums text-ink-muted">{elapsed}s elapsed</p>
        </div>

        {error && (
          <p role="status" className="mt-4 text-xs text-ink-muted">
            {error}
          </p>
        )}
      </div>
    </PhoneFrame>
  );
}

export default function Analyzing() {
  return (
    <Suspense
      fallback={
        <PhoneFrame bg="bg-canvas">
          <div className="flex h-full items-center justify-center text-sm text-on-canvas">
            Loading…
          </div>
        </PhoneFrame>
      }
    >
      <AnalyzingContent />
    </Suspense>
  );
}
