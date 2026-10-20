"use client";

import { useCallback, useEffect, useRef, useState, Suspense } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import ExerciseLoop from "@/components/ExerciseLoop";
import Icon from "@/components/Icon";
import InfoSheet from "@/components/InfoSheet";
import { Narrative } from "@/components/Narrative";
import PhoneFrame from "@/components/PhoneFrame";
import ScreenHeader from "@/components/ScreenHeader";
import Source from "@/components/Source";
import { btn, Card, ConfirmDialog, Modal, Tag } from "@/components/ui";
import ValueRow from "@/components/ValueRow";
import { ApiError } from "@/lib/api";
import { useAuth } from "@/lib/AuthProvider";
import { API_URL } from "@/lib/config";
import { type ExercisePlan, type MovementType } from "@/lib/exercise";
import {
  DEFAULT_READING,
  isCleanRead,
  READING_ROWS,
  type InBodyPayload,
  type PartialInBody,
  type SampleExtraction,
} from "@/lib/inbody";
import { GOAL_LABELS } from "@/lib/profileOptions";
import {
  computeScanFingerprint,
  listScans,
  saveScan,
  type SaveScanRequest,
  type ScanSummary,
} from "@/lib/scans";
import { clearSheet, loadJSON, removeSessionItem, saveJSON, SESSION_KEYS } from "@/lib/session";
import { ACTIVITY_LABELS, ageFromDob, DEFAULT_USER_NAME, type UserProfile } from "@/lib/user";

const MOVEMENT_TYPES: Record<MovementType, string> = {
  corrective_unilateral: "Corrective Unilateral",
  bilateral_compound: "Compound",
  cardio_hiit: "Cardio HIIT",
};

type NutritionTargets = {
  bmr_kcal: number;
  tdee_kcal: number;
  target_calories_kcal: number;
  protein_g: number;
  carbs_g: number;
  fats_g: number;
  fiber_g: number;
};

type PlanResponse = {
  nutrition: NutritionTargets;
  exercises: ExercisePlan;
  narrative_text: string;
  narrative_source: "generated" | "fallback";
  corrected_fields?: string[];
  confirmed_fields?: string[];
  measured?: PartialInBody | null;
};

type ApiErrorKind = "network" | "validation";

type State =
  | { status: "loading" }
  | { status: "error"; message: string; kind: ApiErrorKind }
  | { status: "ready"; plan: PlanResponse };

/** FastAPI's `detail` is a string, a validation list, or {message, unread, flagged}. */
function describeApiError(detail: unknown, status: number): string {
  if (typeof detail === "string") return detail;
  if (Array.isArray(detail)) {
    return detail
      .map(
        (d: { loc?: (string | number)[]; msg?: string }) =>
          `${d.loc?.[d.loc.length - 1] ?? "value"}: ${d.msg ?? "invalid"}`,
      )
      .join("\n");
  }
  if (detail && typeof detail === "object" && "message" in detail) {
    return String((detail as { message: unknown }).message);
  }
  return `API returned ${status}`;
}

type SaveState = "idle" | "saving" | "saved" | "error";

const fmt = (n: number) => Math.round(n).toLocaleString("en-US");

/** The plan as plain text, for "Copy to clipboard" in the Summary. */
function planAsText(plan: PlanResponse, profile: UserProfile): string {
  const n = plan.nutrition;
  const lines = [
    `Daily Fitness and Nutrition Plan (${GOAL_LABELS[profile.fitness_goal]})`,
    "",
    "Nutritional Targets",
    `Daily Energy Target: ${fmt(n.target_calories_kcal)} kcal`,
    `BMR: ${fmt(n.bmr_kcal)} kcal, TDEE: ${fmt(n.tdee_kcal)} kcal`,
    `Protein: ${fmt(n.protein_g)} g`,
    `Carbohydrates: ${fmt(n.carbs_g)} g`,
    `Fats: ${fmt(n.fats_g)} g`,
    `Fiber: ${fmt(n.fiber_g)} g`,
    "",
    "Recommended Workout Program",
    ...(plan.exercises.detected_imbalances.length > 0
      ? ["Detected imbalances:", ...plan.exercises.detected_imbalances.map((i) => `- ${i}`), ""]
      : []),
    ...plan.exercises.exercises.map(
      (ex) => `- ${ex.name} (${MOVEMENT_TYPES[ex.movement_type]}): targets ${ex.target}${ex.equipment ? `, ${ex.equipment}` : ""}`,
    ),
    "",
    "General fitness information, not medical advice. — InForm",
  ];
  return lines.join("\n");
}

function ResultContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const shouldAutoSave = searchParams.get("save") === "1";
  const { account } = useAuth();
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [reading, setReading] = useState<InBodyPayload | null>(null);
  const [sampleId, setSampleId] = useState<string | null>(null);
  const [corrections, setCorrections] = useState<Record<string, unknown>>({});
  const [confirmations, setConfirmations] = useState<string[]>([]);
  const [fromSample, setFromSample] = useState(true);
  const [name, setName] = useState(DEFAULT_USER_NAME);
  const [state, setState] = useState<State>({ status: "loading" });
  const [planRequestBody, setPlanRequestBody] = useState<SaveScanRequest | null>(null);
  const [saveState, setSaveState] = useState<SaveState>("idle");
  const [saveError, setSaveError] = useState<string | null>(null);
  const [duplicateScan, setDuplicateScan] = useState<ScanSummary | null>(null);
  // Which popup is open, if any.
  const [dialog, setDialog] = useState<
    null | "summary" | "discard" | "saved" | "guestSave" | "duplicate" | "sheet"
  >(null);
  const [copied, setCopied] = useState(false);
  const autoSaveTried = useRef(false);

  useEffect(() => {
    // Never plan on invented numbers: without a reading there is nothing to compute.
    const loadedReading = loadJSON<InBodyPayload>(SESSION_KEYS.reading);
    if (!loadedReading) {
      router.replace("/upload");
      return;
    }
    let loadedProfile = loadJSON<UserProfile>(SESSION_KEYS.profile);
    if (!loadedProfile && account) {
      if (
        account.date_of_birth &&
        account.default_biological_sex &&
        account.default_activity_multiplier &&
        account.default_fitness_goal
      ) {
        const age = ageFromDob(account.date_of_birth);
        if (age !== null) {
          loadedProfile = {
            age,
            biological_sex: account.default_biological_sex,
            activity_multiplier: account.default_activity_multiplier,
            fitness_goal: account.default_fitness_goal,
          };
          saveJSON(SESSION_KEYS.profile, loadedProfile);
        }
      }
    }
    if (!loadedProfile) {
      // A guest picked or confirmed a sheet without a Profile: collect it, then come back.
      saveJSON(SESSION_KEYS.nextAfterProfile, "/result");
      router.replace("/profile");
      return;
    }
    const loadedSampleId = loadJSON<string>(SESSION_KEYS.sampleId);
    const loadedReadId = loadJSON<string>(SESSION_KEYS.readId);
    const loadedExtraction = loadJSON<SampleExtraction>(SESSION_KEYS.extraction);
    const loadedCorrections = loadJSON<Record<string, unknown>>(SESSION_KEYS.corrections) ?? {};
    const loadedConfirmations = loadJSON<string[]>(SESSION_KEYS.confirmations) ?? [];
    const loadedMeasured =
      loadJSON<PartialInBody>(SESSION_KEYS.measured) ?? loadedExtraction?.data;
    // sessionStorage is a browser-only external store, unreadable during SSR.
    /* eslint-disable react-hooks/set-state-in-effect */
    setProfile(loadedProfile);
    setReading(loadedReading);
    setSampleId(loadedSampleId);
    setCorrections(loadedCorrections);
    setConfirmations(loadedConfirmations);
    setName(loadJSON<string>(SESSION_KEYS.name) ?? DEFAULT_USER_NAME);
    /* eslint-enable react-hooks/set-state-in-effect */

    // ADR-0011: the photo is never kept once a plan has been built from it.
    removeSessionItem(SESSION_KEYS.photo);
    removeSessionItem(SESSION_KEYS.sheetPages);
    removeSessionItem(SESSION_KEYS.sheetSource);

    const hasCorrections = Object.keys(loadedCorrections).length > 0;
    const hasConfirmations = loadedConfirmations.length > 0;

    // A clean stored read is planned server-side from the Sample sheet
    // itself; a reading someone edited or confirmed is sent as they verified/typed it.
    const plannedFromSample =
      loadedSampleId !== null &&
      loadedExtraction !== null &&
      isCleanRead(loadedExtraction) &&
      !hasCorrections &&
      !hasConfirmations &&
      JSON.stringify(loadedExtraction.data) === JSON.stringify(loadedReading);
    setFromSample(plannedFromSample);

    const extras = {
      ...(hasCorrections ? { corrections: loadedCorrections } : {}),
      ...(hasConfirmations ? { confirmations: loadedConfirmations } : {}),
    };
    const flaggedExtra = loadedExtraction?.flagged?.length
      ? { initial_flagged: loadedExtraction.flagged }
      : {};
    const requestBody: SaveScanRequest = loadedReadId
      ? { user: loadedProfile, read_id: loadedReadId, ...extras }
      : loadedSampleId
        ? { user: loadedProfile, sample_id: loadedSampleId, ...extras }
        : loadedMeasured
          ? { user: loadedProfile, measured: loadedMeasured, ...extras, ...flaggedExtra }
          : { user: loadedProfile, inbody: loadedReading, ...extras, ...flaggedExtra };

    // Kept so Save sends exactly what produced these results.
    setPlanRequestBody(requestBody);

    fetch(`${API_URL}/plan`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(requestBody),
    })
      .then(async (res) => {
        if (!res.ok) {
          const body = (await res.json().catch(() => null)) as { detail?: unknown } | null;
          const kind: ApiErrorKind = res.status >= 400 && res.status < 500 ? "validation" : "network";
          const error = new Error(describeApiError(body?.detail, res.status));
          Object.assign(error, { kind });
          throw error;
        }
        const plan = (await res.json()) as PlanResponse;
        // Also readable on /result/summary without recomputing the plan.
        saveJSON(SESSION_KEYS.narrative, { text: plan.narrative_text, source: plan.narrative_source });
        setState({ status: "ready", plan });
      })
      .catch((err: Error & { kind?: ApiErrorKind }) => {
        setState({ status: "error", message: err.message, kind: err.kind ?? "network" });
      });
    // Runs once per visit; `account` is read for a pre-fill fallback only.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [router]);

  const isDemoReading =
    !fromSample && reading !== null && JSON.stringify(reading) === JSON.stringify(DEFAULT_READING);

  /** Drop the in-progress reading without saving. A Scan already saved is untouched. */
  const handleDiscard = () => {
    clearSheet();
    router.push(account ? "/dashboard" : "/upload");
  };

  const doSave = useCallback(async () => {
    if (!planRequestBody) return;
    setSaveState("saving");
    setSaveError(null);
    try {
      await saveScan(planRequestBody);
      setSaveState("saved");
      setDuplicateScan(null);
      setDialog("saved");
    } catch (err) {
      setSaveState("error");
      setSaveError(err instanceof ApiError ? String(err.message) : "Couldn't save this scan. Try again.");
    }
  }, [planRequestBody]);

  /** Save: guests are asked to sign in; signed-in people get a duplicate check first. */
  const handleSave = useCallback(async () => {
    if (!account) {
      setDialog("guestSave");
      return;
    }
    if (saveState === "saved") {
      setDialog("saved");
      return;
    }
    const currentFingerprint = computeScanFingerprint({
      sampleId,
      weight_kg: reading?.weight_kg,
      skeletal_muscle_mass_kg: reading?.skeletal_muscle_mass_kg,
      percent_body_fat: reading?.percent_body_fat,
      lean_body_mass_kg: reading?.lean_body_mass_kg,
      source_device: reading?.source_device,
    });
    setSaveState("saving");
    try {
      const scans = await listScans();
      const match = scans.find((s) => {
        if (s.scan_fingerprint && s.scan_fingerprint === currentFingerprint) return true;
        return (
          computeScanFingerprint({
            sampleId: s.sample_id,
            weight_kg: s.weight_kg,
            skeletal_muscle_mass_kg: s.skeletal_muscle_mass_kg,
            percent_body_fat: s.percent_body_fat,
            lean_body_mass_kg: s.lean_body_mass_kg,
          }) === currentFingerprint
        );
      });
      if (match) {
        setSaveState("idle");
        setDuplicateScan(match);
        setDialog("duplicate");
        return;
      }
    } catch (err) {
      // The duplicate check is a courtesy; failing it shouldn't block saving.
      console.error("Failed to check duplicate scans:", err);
    }
    await doSave();
  }, [account, saveState, sampleId, reading, doSave]);

  // Coming back from sign-in/sign-up with ?save=1 finishes the save they asked for.
  useEffect(() => {
    if (!shouldAutoSave || !account || state.status !== "ready" || !planRequestBody) return;
    if (autoSaveTried.current) return;
    autoSaveTried.current = true;
    void handleSave();
  }, [shouldAutoSave, account, state.status, planRequestBody, handleSave]);

  const handleCopy = async () => {
    if (state.status !== "ready" || !profile) return;
    try {
      await navigator.clipboard.writeText(planAsText(state.plan, profile));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  const correctedSet = new Set<string>([
    ...(state.status === "ready" ? state.plan.corrected_fields ?? [] : []),
    ...Object.keys(corrections),
  ]);
  const confirmedSet = new Set<string>([
    ...(state.status === "ready" ? state.plan.confirmed_fields ?? [] : []),
    ...confirmations,
  ]);
  const sheetImage = sampleId ? `${API_URL}/samples/${sampleId}/image` : null;

  const typedCount = READING_ROWS.filter(
    (row) => correctedSet.has(row.key) || correctedSet.has(row.key.replace("segmental_lean.", "")),
  ).length;
  const sheetDetail = [
    `${READING_ROWS.length} values`,
    ...(typedCount > 0 ? [`${typedCount} typed by you`] : []),
  ].join(", ");

  const n = state.status === "ready" ? state.plan.nutrition : null;
  const exercisePlan = state.status === "ready" ? state.plan.exercises : null;

  return (
    <PhoneFrame bg="bg-canvas">
      <div className="px-5 pb-12 pt-12 text-on-canvas">
        <ScreenHeader
          title="Your plan"
          subtitle={
            profile &&
            [
              name,
              GOAL_LABELS[profile.fitness_goal],
              profile.biological_sex === "female" ? "Female" : "Male",
              ACTIVITY_LABELS[profile.activity_multiplier] ?? `${profile.activity_multiplier}x`,
            ].join(" · ")
          }
          backHref="/preview"
          backLabel="Back to reading preview"
        />

        {isDemoReading && (
          <p role="status" className="mt-4 rounded-control bg-info-soft px-3 py-2 text-xs font-medium text-info">
            Computed from the demo baseline values, not a reading of your sheet.
          </p>
        )}

        {state.status === "loading" && (
          <Card className="mt-6 flex h-40 items-center justify-center">
            <p role="status" className="text-sm text-ink-muted">
              Building your plan…
            </p>
          </Card>
        )}

        {state.status === "error" && (
          <Card className="mt-6 p-5 text-center">
            <div role="alert">
              <p className="text-sm font-bold text-danger">
                {state.kind === "validation" ? "One of the values was rejected" : "Couldn't reach the server"}
              </p>
              <p className="mt-1 whitespace-pre-wrap text-xs text-ink-muted">{state.message}</p>
            </div>
            {state.kind === "validation" ? (
              <Link href="/preview" className={`${btn.primary} mt-4`}>
                Check the values
              </Link>
            ) : (
              <button type="button" onClick={() => router.refresh()} className={`${btn.primary} mt-4`}>
                Try again
              </button>
            )}
          </Card>
        )}

        {/* 1. The target and macros lead. */}
        {n && profile && (
          <Card as="section" className="mt-6 p-5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-xs font-medium text-ink-muted">Daily calorie target</h2>
              <Source kind="computed" />
            </div>
            <p className="mt-2 flex flex-wrap items-baseline gap-x-2">
              <span className="text-hero tabular-nums text-brand-strong">{fmt(n.target_calories_kcal)}</span>
              <span className="text-sm text-ink-muted">kcal a day</span>
            </p>
            <dl className="mt-4 grid grid-cols-4 gap-2 border-t border-line pt-4">
              {(
                [
                  ["Protein", n.protein_g],
                  ["Carbs", n.carbs_g],
                  ["Fats", n.fats_g],
                  ["Fiber", n.fiber_g],
                ] as const
              ).map(([label, grams]) => (
                <div key={label}>
                  <dt className="text-2xs font-medium text-ink-muted">{label}</dt>
                  <dd className="mt-0.5 text-subheading tabular-nums">
                    {fmt(grams)}
                    <span className="ml-0.5 text-2xs font-normal text-ink-muted">g</span>
                  </dd>
                </div>
              ))}
            </dl>
            <div className="-mb-3 mt-1 flex items-center justify-between gap-2 text-xs text-ink-muted">
              <span className="tabular-nums">
                BMR {fmt(n.bmr_kcal)} · TDEE {fmt(n.tdee_kcal)} kcal
              </span>
              <InfoSheet title="How your target is worked out" label="How?" className="-mr-2 px-2 text-brand-strong">
                <p>
                  BMR ({fmt(n.bmr_kcal)} kcal) is what your body burns at rest, worked out from your
                  lean body mass.
                </p>
                <p>
                  TDEE ({fmt(n.tdee_kcal)} kcal) is your BMR times your activity level. Your daily
                  target starts from TDEE and is adjusted for your goal.
                </p>
                <p>These are fixed formulas, not AI. The same numbers always give the same plan.</p>
              </InfoSheet>
            </div>
          </Card>
        )}

        {/* 2. The workout, with the left/right balance result. */}
        {exercisePlan && profile && (
          <section className="mt-8">
            <h2 className="text-subheading">Your workout</h2>
            {exercisePlan.detected_imbalances.length === 0 &&
            exercisePlan.unconfirmed_imbalance_pairs.length === 0 ? (
              <div className="mt-1 flex items-center justify-between gap-2 text-xs text-on-canvas-muted">
                <p className="flex items-center gap-1.5">
                  <Icon name="check" size={16} className="text-brand-strong" />
                  Your left and right sides are balanced.
                </p>
                <InfoSheet title="Left / right balance" className="-mr-2 px-2">
                  <p>
                    Your left and right arms and legs read within 5% of each other, so your workout
                    has no extra single-side exercises. Keep up your current routine.
                  </p>
                </InfoSheet>
              </div>
            ) : (
              <>
                {exercisePlan.detected_imbalances.length > 0 && (
                  <div className="mt-3 rounded-card bg-flag-soft px-4 py-3 text-xs text-flag">
                    <p className="font-bold">Imbalance detected</p>
                    <ul className="mt-1 list-disc space-y-0.5 pl-4">
                      {exercisePlan.detected_imbalances.map((i) => (
                        <li key={i}>{i}</li>
                      ))}
                    </ul>
                    <p className="mt-1">Your workout includes single-side exercises to even this out.</p>
                  </div>
                )}
                {exercisePlan.unconfirmed_imbalance_pairs.length > 0 && (
                  <div className="mt-3 rounded-card bg-flag-soft px-4 pt-3 text-flag">
                    <p className="text-xs font-bold">
                      Not checked: {exercisePlan.unconfirmed_imbalance_pairs.join(" and ")} balance
                    </p>
                    <p className="mt-1 text-sm">
                      Those numbers weren&apos;t confirmed, so we skipped balance advice.
                    </p>
                    <Link
                      href="/preview"
                      className="inline-flex min-h-tap items-center text-sm font-medium underline underline-offset-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-flag"
                    >
                      Check them
                    </Link>
                  </div>
                )}
              </>
            )}
            <Card className="mt-3">
              <ul className="divide-y divide-line">
                {exercisePlan.exercises.map((ex) => (
                  <li key={ex.name} className="flex gap-3 px-5 py-4">
                    <ExerciseLoop name={ex.name} />
                    <div className="min-w-0 flex-1">
                      <p className="flex items-start justify-between gap-3 text-subheading">
                        {ex.name}
                        <Tag className="mt-0.5 shrink-0">{MOVEMENT_TYPES[ex.movement_type]}</Tag>
                      </p>
                      <p className="mt-1 text-xs text-ink-muted">
                        Target: {ex.target}
                        {ex.equipment ? ` (${ex.equipment})` : ""}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            </Card>
          </section>
        )}

        {/* 3. The numbers beside the sheet they came from, collapsed. */}
        {profile && reading && (
          <Disclosure title="Your sheet and numbers" detail={sheetDetail} className="mt-3">
            {sheetImage ? (
              <button
                type="button"
                onClick={() => setDialog("sheet")}
                aria-label="View the full sheet"
                className="relative mt-3 block h-32 w-full overflow-hidden rounded-control bg-canvas focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-strong"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img alt="" src={sheetImage} className="size-full object-cover object-top" />
                <span className="absolute bottom-2 right-2 flex items-center gap-1.5 rounded-full bg-brand px-3 py-1 text-xs font-bold text-on-brand shadow-card">
                  <Icon name="eye" size={16} />
                  View sheet
                </span>
              </button>
            ) : (
              <p className="mt-3 flex items-center gap-2 text-xs text-ink-muted">
                <Icon name="image" size={16} />
                Your photo isn&apos;t kept once your plan is built.
              </p>
            )}
            <dl className="mt-2">
              {READING_ROWS.map((row) => {
                const short = row.key.replace("segmental_lean.", "");
                const edited = correctedSet.has(row.key) || correctedSet.has(short);
                const checked = !edited && (confirmedSet.has(row.key) || confirmedSet.has(short));
                return (
                  <ValueRow
                    key={row.key}
                    label={row.label}
                    value={row.value(reading)}
                    unit={row.unit}
                    status={edited ? "edited" : checked ? "checked" : null}
                    sample={sampleId !== null}
                  />
                );
              })}
            </dl>
            <Link href="/preview" className={`${btn.secondary} mt-3`}>
              <Icon name="pencil" size={16} />
              Edit numbers
            </Link>
          </Disclosure>
        )}

        {/* 4. The written plan, collapsed, with where it came from. */}
        {state.status === "ready" && profile && (
          <>
            <Narrative source={state.plan.narrative_source} text={state.plan.narrative_text} className="mt-3">
              <p className="mt-4 text-2xs text-ink-muted">General fitness information, not medical advice.</p>
            </Narrative>

            <div className="mt-8 space-y-3">
              <button
                type="button"
                onClick={() => void handleSave()}
                disabled={saveState === "saving"}
                className={btn.primary}
              >
                <Icon name={saveState === "saved" ? "check" : "save"} size={16} />
                {saveState === "saving" ? "Saving…" : saveState === "saved" ? "Saved" : "Save"}
              </button>
              {saveState === "error" && saveError && (
                <p role="alert" className="rounded-control bg-danger-soft px-3 py-2 text-center text-xs font-medium text-danger">
                  {saveError}
                </p>
              )}
              <div className="flex gap-3">
                <button type="button" onClick={() => setDialog("summary")} className={btn.secondary}>
                  <Icon name="copy" size={16} />
                  Summary
                </button>
                <button type="button" onClick={() => setDialog("discard")} className={btn.secondary}>
                  <Icon name="trash" size={16} />
                  Discard
                </button>
              </div>
            </div>
          </>
        )}
      </div>

      {/* --- Popups ------------------------------------------------------------ */}

      {state.status === "ready" && profile && (
        <Modal open={dialog === "summary"} onClose={() => setDialog(null)} title="Summary" widthClass="max-w-[370px]">
          <div className="mt-3 text-xs leading-relaxed text-ink-muted">
            <Tag className="text-xs">Daily Fitness and Nutrition Plan ({GOAL_LABELS[profile.fitness_goal]})</Tag>
            <h3 className="mt-2 font-bold text-ink">Nutritional Targets</h3>
            <ul>
              <li>Daily Energy Target: {fmt(state.plan.nutrition.target_calories_kcal)} kcal</li>
              <li>
                BMR: {fmt(state.plan.nutrition.bmr_kcal)} kcal, TDEE: {fmt(state.plan.nutrition.tdee_kcal)} kcal
              </li>
              <li>Protein: {fmt(state.plan.nutrition.protein_g)} g</li>
              <li>Carbohydrates: {fmt(state.plan.nutrition.carbs_g)} g</li>
              <li>Fats: {fmt(state.plan.nutrition.fats_g)} g</li>
              <li>Fiber: {fmt(state.plan.nutrition.fiber_g)} g</li>
            </ul>

            <Tag className="mt-3 text-xs">Recommended Workout Program</Tag>
            {state.plan.exercises.detected_imbalances.length > 0 && (
              <>
                <h3 className="mt-2 font-bold text-ink">Detected Imbalances and Focus Areas</h3>
                <ul>
                  {state.plan.exercises.detected_imbalances.map((i) => (
                    <li key={i}>{i}</li>
                  ))}
                </ul>
              </>
            )}
            <h3 className="mt-2 font-bold text-ink">Exercise Routine</h3>
            <ul className="space-y-1">
              {state.plan.exercises.exercises.map((ex) => (
                <li key={ex.name}>
                  <span className="font-bold text-ink">{ex.name}</span> <Tag>{MOVEMENT_TYPES[ex.movement_type]}</Tag>
                  <br />
                  Target: {ex.target}
                  {ex.equipment ? ` (${ex.equipment})` : ""}
                </li>
              ))}
            </ul>
            <p className="mt-3 text-2xs">General fitness information, not medical advice.</p>
          </div>
          <button type="button" onClick={handleCopy} className={`${btn.primary} mt-5`}>
            <Icon name={copied ? "check" : "copy"} size={16} />
            {copied ? "Copied" : "Copy to clipboard"}
          </button>
          <button type="button" onClick={() => setDialog(null)} className={`${btn.secondary} mt-2`}>
            <Icon name="close" size={16} />
            Close
          </button>
          <span className="sr-only" aria-live="polite">
            {copied ? "Summary copied to clipboard" : ""}
          </span>
        </Modal>
      )}

      <ConfirmDialog
        open={dialog === "discard"}
        title="Discard this report?"
        body={
          saveState === "saved"
            ? "The copy you saved stays on your dashboard. This only clears what's on screen."
            : "Are you sure you want to discard this InBody report? Your analysis results will be lost and cannot be recovered."
        }
        confirmLabel="Discard"
        confirmIcon="trash"
        onCancel={() => setDialog(null)}
        onConfirm={handleDiscard}
      />

      <Modal open={dialog === "saved"} onClose={() => setDialog(null)} title="Saved!">
        <p className="mt-3 text-center text-sm leading-relaxed text-ink-muted">
          Your scan and plan are saved to your account. You can see them, and how your numbers
          change over time, on your dashboard.
        </p>
        <Link href="/dashboard" className={`${btn.primary} mt-5`}>
          Go to Dashboard
        </Link>
        <button type="button" onClick={() => setDialog(null)} className={`${btn.secondary} mt-2`}>
          Stay here
        </button>
      </Modal>

      <Modal open={dialog === "guestSave"} onClose={() => setDialog(null)} title="Save your scan">
        <p className="mt-3 text-center text-sm leading-relaxed text-ink-muted">
          Log in or create a free account to keep this scan and track your progress over time.
          Your results stay on screen while you do.
        </p>
        <Link href="/sign-up?redirect=/result%3Fsave%3D1" className={`${btn.primary} mt-5`}>
          Sign Up to Save
        </Link>
        <Link href="/sign-in?redirect=/result%3Fsave%3D1" className={`${btn.secondary} mt-2`}>
          Log In
        </Link>
      </Modal>

      <Modal
        open={dialog === "duplicate" && duplicateScan !== null}
        onClose={() => setDialog(null)}
        title="Already saved"
        icon={<Icon name="alert" size={20} className="mt-0.5 text-flag" />}
      >
        <p className="mt-3 text-center text-sm leading-relaxed text-ink-muted">
          This scan matches one already in your history
          {duplicateScan?.created_at
            ? ` (saved ${new Date(duplicateScan.created_at).toLocaleDateString(undefined, {
                day: "numeric",
                month: "short",
                year: "numeric",
              })})`
            : ""}
          . View that one, or save this as a new entry?
        </p>
        {duplicateScan && (
          <Link href={`/history/${duplicateScan.id}`} className={`${btn.primary} mt-5`}>
            View saved scan
          </Link>
        )}
        <button
          type="button"
          onClick={() => void doSave()}
          disabled={saveState === "saving"}
          className={`${btn.secondary} mt-2`}
        >
          {saveState === "saving" ? "Saving…" : "Save as new entry"}
        </button>
      </Modal>

      <Modal open={dialog === "sheet"} onClose={() => setDialog(null)} title="Your sheet" widthClass="max-w-[370px]">
        {sheetImage && (
          // eslint-disable-next-line @next/next/no-img-element
          <img alt="The InBody sheet these values were read from" src={sheetImage} className="mt-3 w-full rounded-control" />
        )}
        <button type="button" onClick={() => setDialog(null)} className={`${btn.secondary} mt-4`}>
          Close
        </button>
      </Modal>
    </PhoneFrame>
  );
}

/** A collapsed card, opened by a 44px summary row with a one-line mono detail. */
function Disclosure({
  title,
  detail,
  className = "",
  children,
}: {
  title: string;
  detail: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <details className={`group rounded-card bg-surface text-ink shadow-card ${className}`}>
      <summary className="flex min-h-tap cursor-pointer list-none items-center justify-between gap-2 rounded-card px-5 py-3 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand [&::-webkit-details-marker]:hidden">
        <span className="flex flex-col gap-0.5">
          <span className="text-subheading">{title}</span>
          <span className="font-mono text-2xs text-ink-muted">{detail}</span>
        </span>
        <Icon name="caretDown" size={20} className="shrink-0 transition-transform group-open:rotate-180" />
      </summary>
      <div className="border-t border-line px-5 pb-4 group-open:animate-fade-up">{children}</div>
    </details>
  );
}

export default function Result() {
  return (
    <Suspense
      fallback={
        <PhoneFrame bg="bg-canvas">
          <div className="flex h-full items-center justify-center text-sm text-on-canvas">
            Loading results…
          </div>
        </PhoneFrame>
      }
    >
      <ResultContent />
    </Suspense>
  );
}
