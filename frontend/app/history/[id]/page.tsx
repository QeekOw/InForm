"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { Narrative } from "@/components/Narrative";
import PhoneFrame from "@/components/PhoneFrame";
import ScreenHeader from "@/components/ScreenHeader";
import { CheckedMarker, EditedMarker } from "@/components/FieldStatus";
import { cardClass } from "@/components/ui";
import { useAuth } from "@/lib/AuthProvider";
import { ApiError } from "@/lib/api";
import { type MovementType } from "@/lib/exercise";
import { READING_ROWS } from "@/lib/inbody";
import { getScan, type ScanDetail } from "@/lib/scans";

const MOVEMENT_TYPES: Record<MovementType, string> = {
  corrective_unilateral: "Corrective Unilateral",
  bilateral_compound: "Compound",
  cardio_hiit: "Cardio HIIT",
};

type State =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "ready"; scan: ScanDetail };

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-GB", { day: "2-digit", month: "long", year: "numeric" });
}

const fmt = (n: number) => Math.round(n).toLocaleString("en-US");

export default function ScanDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const { account, loading: authLoading } = useAuth();
  const [state, setState] = useState<State>({ status: "loading" });

  useEffect(() => {
    if (authLoading) return;
    if (!account) {
      router.replace("/sign-in");
      return;
    }
    getScan(params.id)
      .then((scan) => setState({ status: "ready", scan }))
      .catch((err: unknown) => {
        const message =
          err instanceof ApiError && err.status === 404
            ? "This scan couldn't be found."
            : "Couldn't load this scan.";
        setState({ status: "error", message });
      });
  }, [account, authLoading, params.id, router]);

  return (
    <PhoneFrame bg="bg-canvas">
      <ScreenHeader
        className="px-[30px] pt-[40px]"
        backHref="/history"
        backLabel="Back to history"
        title={state.status === "ready" ? formatDate(state.scan.created_at) : "Scan"}
      />

      <div className="space-y-[15px] px-[30px] pb-[40px] pt-[24px]">
        {(authLoading || state.status === "loading") && (
          <p role="status" className="text-center text-[12px] text-on-canvas-muted">
            Loading this scan…
          </p>
        )}

        {state.status === "error" && (
          <div role="alert" className={`${cardClass} p-[18px] text-center text-[12px] font-bold text-danger`}>
            {state.message}
          </div>
        )}

        {state.status === "ready" && (
          <>
            <section className={`${cardClass} p-[20px]`}>
              <h2 className="text-2xs font-bold">Reading, as used for this plan</h2>
              <dl className="mt-[10px] text-xs">
                {READING_ROWS.map((row) => {
                  const short = row.key.replace("segmental_lean.", "");
                  const corrected = new Set(state.scan.corrected_fields);
                  const confirmed = new Set(state.scan.confirmed_fields);
                  const edited = corrected.has(row.key) || corrected.has(short);
                  const checked = !edited && (confirmed.has(row.key) || confirmed.has(short));
                  return (
                    <div key={row.label} className="flex items-baseline justify-between gap-2 border-b border-line py-[6px] last:border-0">
                      <dt className="flex items-center gap-1.5">
                        <span className="text-ink-muted">{row.label}</span>
                        {edited && <EditedMarker />}
                        {checked && <CheckedMarker />}
                      </dt>
                      <dd className="whitespace-nowrap font-bold">
                        {row.value(state.scan.effective_inbody) ?? "—"}
                        <span className="ml-[2px] text-2xs font-medium opacity-60">{row.unit}</span>
                      </dd>
                    </div>
                  );
                })}
              </dl>
            </section>

            <div className="grid gap-[15px] min-[360px]:grid-cols-2">
              <div className={`${cardClass} p-[20px] text-center`}>
                <p className="text-2xs font-bold">Daily Energy Target</p>
                <p className="mt-[8px] text-[24px] font-bold leading-none text-brand-strong">
                  {fmt(state.scan.nutrition.target_calories_kcal)}
                </p>
                <p className="mt-[2px] text-2xs text-ink-muted">kilocalories / day</p>
                <p className="mt-[10px] text-2xs text-ink-muted">
                  BMR {fmt(state.scan.nutrition.bmr_kcal)} · TDEE {fmt(state.scan.nutrition.tdee_kcal)} kcal
                </p>
              </div>
              <div className={`${cardClass} p-[20px]`}>
                <p className="text-2xs font-bold">Macros</p>
                <dl className="mt-[10px] space-y-[6px] text-2xs">
                  {(
                    [
                      ["Protein", state.scan.nutrition.protein_g],
                      ["Carbohydrates", state.scan.nutrition.carbs_g],
                      ["Fats", state.scan.nutrition.fats_g],
                      ["Fiber", state.scan.nutrition.fiber_g],
                    ] as const
                  ).map(([label, grams]) => (
                    <div key={label} className="flex items-center justify-between">
                      <dt>{label}</dt>
                      <dd>
                        <strong className="text-[13px] text-brand-strong">{fmt(grams)}</strong> g
                      </dd>
                    </div>
                  ))}
                </dl>
              </div>
            </div>

            <section className={`${cardClass} p-[20px]`}>
              <h2 className="text-2xs font-bold">Left / Right Balance</h2>
              {state.scan.exercises.detected_imbalances.length > 0 && (
                <ul className="mt-[8px] list-disc pl-4 text-xs">
                  {state.scan.exercises.detected_imbalances.map((i) => (
                    <li key={i}>{i}</li>
                  ))}
                </ul>
              )}
              {/* Older scans were saved before this field existed. */}
              {(state.scan.exercises.unconfirmed_imbalance_pairs ?? []).length > 0 ? (
                <p className="mt-[8px] rounded-control bg-flag-soft p-[10px] text-xs text-flag">
                  <strong>Not checked: {state.scan.exercises.unconfirmed_imbalance_pairs.join(" and ")} balance.</strong>{" "}
                  Those numbers weren&apos;t confirmed, so this scan has no balance advice.
                </p>
              ) : (
                state.scan.exercises.detected_imbalances.length === 0 && (
                  <p className="mt-[8px] text-xs text-brand-strong">
                    Your left and right sides were within 5% of each other at this scan.
                  </p>
                )
              )}
            </section>

            <section className={`${cardClass} p-[20px]`}>
              <h2 className="text-2xs font-bold">Recommended Workout</h2>
              <ul className="mt-[12px] space-y-[8px]">
                {state.scan.exercises.exercises.map((ex) => (
                  <li key={ex.name} className="rounded-control border border-line px-[15px] py-[9px]">
                    <p className="flex flex-wrap items-center gap-[8px] text-[12px] font-bold">
                      {ex.name}
                      <span className="rounded-full bg-brand-soft px-[8px] py-[2px] text-2xs font-bold text-brand-strong">
                        {MOVEMENT_TYPES[ex.movement_type]}
                      </span>
                    </p>
                    <p className="text-2xs text-ink-muted">
                      Target: {ex.target}
                      {ex.equipment ? ` (${ex.equipment})` : ""}
                    </p>
                  </li>
                ))}
              </ul>
            </section>

            {/* A saved Scan froze whether the AI wrote this or it's the plain fallback. */}
            <Narrative source={state.scan.narrative_source} text={state.scan.narrative_text} />
          </>
        )}
      </div>
    </PhoneFrame>
  );
}
