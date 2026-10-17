"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Icon from "@/components/Icon";
import InfoSheet from "@/components/InfoSheet";
import PhoneFrame from "@/components/PhoneFrame";
import ScreenHeader from "@/components/ScreenHeader";
import ValueRow, { type ValueStatus } from "@/components/ValueRow";
import { btn, Modal, Tag } from "@/components/ui";
import { API_URL } from "@/lib/config";
import {
  confirmBlocker,
  FIELD_CONSTRAINTS,
  getFieldLabel,
  getUnresolvedFlagged,
  normalizeFieldKey,
  parseAndValidateFieldInput,
  updateFieldCorrection,
  validateFieldValue,
} from "@/lib/corrections";
import { confirmReading } from "@/lib/flow";
import {
  BMR_FIELD,
  BODY_COMPOSITION_FIELDS,
  DEFAULT_READING,
  SEGMENTAL_LEAN_COLUMNS,
  blankRequiredFields,
  type InBodyDraft,
  type InBodyPayload,
  type SampleExtraction,
  type ScalarInBodyField,
  type SegmentalLeanField,
} from "@/lib/inbody";
import { loadJSON, saveJSON, SESSION_KEYS } from "@/lib/session";

type Corrections = Record<string, { value: number; unit?: string }>;

type Field = {
  key: ScalarInBodyField | SegmentalLeanField;
  normKey: string;
  label: string;
  unit: string;
  /** Visceral Fat Level is the one optional field (ADR-0004). */
  optional: boolean;
  format?: (value: number) => string;
};

const SECTIONS: { title: string; fields: Field[] }[] = [
  {
    title: "Body composition",
    fields: [...BODY_COMPOSITION_FIELDS, BMR_FIELD].map((f) => ({
      key: f.key,
      normKey: f.key,
      label: f.label,
      unit: f.key === "visceral_fat_level" ? "level" : f.unit,
      optional: f.key === "visceral_fat_level",
      format: f.formatValue,
    })),
  },
  {
    title: "Segmental lean",
    fields: SEGMENTAL_LEAN_COLUMNS.flat().map((f) => ({
      key: f.key,
      normKey: normalizeFieldKey(f.key),
      label: f.label,
      unit: f.unit,
      optional: false,
    })),
  },
];
const ALL_FIELDS = SECTIONS.flatMap((s) => s.fields);

const isSegment = (f: Field) => f.normKey !== f.key;
const valueOf = (draft: InBodyDraft, f: Field): number | null =>
  (isSegment(f) ? draft.segmental_lean[f.key as SegmentalLeanField] : draft[f.key as ScalarInBodyField]) ?? null;
const withValue = (draft: InBodyDraft, f: Field, value: number | null): InBodyDraft =>
  isSegment(f)
    ? { ...draft, segmental_lean: { ...draft.segmental_lean, [f.key]: value } }
    : { ...draft, [f.key]: value };

const inputId = (normKey: string) => `field-${normKey.replace(/\./g, "-")}`;

/** The in-place input. Keeps what was typed until it parses, so "7" on the way to "70" isn't rewritten. */
function ValueInput({
  field,
  value,
  invalid,
  describedBy,
  onChange,
}: {
  field: Field;
  value: number | null;
  invalid: boolean;
  describedBy?: string;
  onChange: (value: number | null, unit?: string, error?: string | null) => void;
}) {
  const [typed, setTyped] = useState<string | null>(null);
  return (
    <span
      className={`flex h-tap w-24 items-center gap-1 rounded-control border bg-field px-2 text-ink focus-within:ring-2 focus-within:ring-brand-bright ${
        invalid ? "border-danger" : "border-line"
      }`}
    >
      <input
        id={inputId(field.normKey)}
        type="text"
        inputMode="decimal"
        value={typed ?? (value != null ? String(value) : "")}
        placeholder="—"
        aria-label={field.label}
        aria-invalid={invalid}
        aria-describedby={describedBy}
        onChange={(e) => {
          setTyped(e.target.value);
          const r = parseAndValidateFieldInput(field.key, e.target.value);
          onChange(r.value, r.unit, r.error);
        }}
        onBlur={() => {
          if (typed !== null && !parseAndValidateFieldInput(field.key, typed).error) setTyped(null);
        }}
        className="h-full w-full min-w-0 bg-transparent text-right text-sm font-bold placeholder:text-ink-muted focus:outline-none"
      />
      <span className="shrink-0 text-2xs font-medium text-ink-muted">{field.unit}</span>
    </span>
  );
}

/** The sheet photo as a strip; tapping it opens the whole photo. */
function SheetPhoto({ src, onView }: { src: string; onView: () => void }) {
  return (
    <button
      type="button"
      onClick={onView}
      aria-label="View the full sheet photo"
      className="relative mt-5 block h-32 w-full overflow-hidden rounded-card bg-canvas-deep shadow-card focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-bright"
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        alt=""
        src={src}
        className="size-full object-cover object-top"
        onError={(e) => {
          e.currentTarget.style.visibility = "hidden";
        }}
      />
      <span className="absolute bottom-2 right-2 flex items-center gap-1.5 rounded-full bg-brand px-3 py-1 text-xs font-bold text-on-canvas shadow-card">
        <Icon name="eye" size={16} />
        View sheet
      </span>
    </button>
  );
}

export default function Preview() {
  const router = useRouter();
  const [extraction, setExtraction] = useState<SampleExtraction | null>(null);
  const [sampleId, setSampleId] = useState<string | null>(null);
  const [photo, setPhoto] = useState<string | null>(null);
  // `original` is what was read (unread values blank); `draft` is that plus the person's corrections.
  const [original, setOriginal] = useState<InBodyDraft | null>(null);
  const [draft, setDraft] = useState<InBodyDraft | null>(null);
  const [corrections, setCorrections] = useState<Corrections>({});
  const [confirmedFields, setConfirmedFields] = useState<Set<string>>(new Set());
  const [fieldErrors, setFieldErrors] = useState<Record<string, string | null>>({});
  // Rows showing an input. Flagged and unread values start here; once open, a row stays open.
  const [editing, setEditing] = useState<Set<string>>(new Set());
  const [focusKey, setFocusKey] = useState<string | null>(null);
  const [viewingPhoto, setViewingPhoto] = useState(false);

  useEffect(() => {
    // sessionStorage is a browser-only external store, unreadable during SSR.
    const loadedExtraction = loadJSON<SampleExtraction>(SESSION_KEYS.extraction);
    const loadedSampleId = loadJSON<string>(SESSION_KEYS.sampleId);
    const storedReading = loadJSON<InBodyPayload>(SESSION_KEYS.reading);
    const storedCorrections = loadJSON<Corrections>(SESSION_KEYS.corrections) ?? {};
    const storedConfirmations = loadJSON<string[]>(SESSION_KEYS.confirmations) ?? [];

    /* eslint-disable react-hooks/set-state-in-effect */
    setExtraction(loadedExtraction);
    setSampleId(loadedSampleId);
    setPhoto(loadedSampleId ? `${API_URL}/samples/${loadedSampleId}/image` : loadJSON<string>(SESSION_KEYS.photo));
    setCorrections(storedCorrections);
    setConfirmedFields(new Set(storedConfirmations.map(normalizeFieldKey)));

    // Hard refuse on non-InBody documents or zero-read floor cases (ADR-0008 Amendment §3)
    const isHardRefusalCase =
      loadedExtraction?.error === "not_an_inbody_sheet" ||
      (loadedExtraction?.status === "refused" && loadedExtraction?.data == null);
    if (isHardRefusalCase) return;

    const source = storedReading ?? loadedExtraction?.data ?? DEFAULT_READING;
    let read = { ...source, segmental_lean: { ...source.segmental_lean } } as InBodyDraft;
    // An unread field has no value and must not be pre-filled with a made-up one (ADR-0008).
    const unread = new Set((loadedExtraction?.unread ?? []).map(normalizeFieldKey));
    for (const f of ALL_FIELDS) {
      if (unread.has(f.normKey) || valueOf(read, f) === null) read = withValue(read, f, null);
    }

    // Re-apply corrections typed on an earlier visit.
    let withCorrections = read;
    for (const [rawKey, corr] of Object.entries(storedCorrections)) {
      const f = ALL_FIELDS.find((x) => x.normKey === normalizeFieldKey(rawKey));
      const val = typeof corr === "object" && corr !== null && "value" in corr ? corr.value : Number(corr);
      if (f && !Number.isNaN(val)) withCorrections = withValue(withCorrections, f, val);
    }

    const flagged = (loadedExtraction?.flagged ?? []).map(normalizeFieldKey);
    setOriginal(read);
    setDraft(withCorrections);
    setEditing(new Set([...flagged, ...ALL_FIELDS.filter((f) => valueOf(withCorrections, f) === null).map((f) => f.normKey)]));
    /* eslint-enable react-hooks/set-state-in-effect */
  }, []);

  // A tapped value turns into an input; move focus into it.
  useEffect(() => {
    if (focusKey) document.getElementById(inputId(focusKey))?.focus();
  }, [focusKey]);

  // The model isn't installed on this server (ADR-0010). Checked first so a
  // server-side fact is never presented as a problem with the person's photo.
  const isEngineUnavailable = extraction?.error === "engine_unavailable";
  const isNotAnInBodySheet =
    !isEngineUnavailable &&
    (extraction?.error === "not_an_inbody_sheet" ||
      (extraction?.message?.toLowerCase().includes("not appear to be an inbody") ?? false));
  const isRefusedSheet =
    !isEngineUnavailable &&
    !isNotAnInBodySheet &&
    (extraction?.status === "refused" || (draft === null && extraction !== null && extraction?.data == null));

  const photoModal = (
    <Modal open={viewingPhoto} onClose={() => setViewingPhoto(false)} title="Your sheet" widthClass="max-w-[370px]">
      {photo && (
        // eslint-disable-next-line @next/next/no-img-element
        <img alt="The InBody sheet these numbers were read from" src={photo} className="mt-3 w-full rounded-control" />
      )}
      <button type="button" onClick={() => setViewingPhoto(false)} className={`${btn.secondary} mt-4`}>
        Close
      </button>
    </Modal>
  );

  // --- Couldn't read (three honest variants) --------------------------------
  if (isEngineUnavailable || isNotAnInBodySheet || isRefusedSheet) {
    const title = isEngineUnavailable
      ? "Reading isn't available right now"
      : isNotAnInBodySheet
        ? "This doesn't look like an InBody report"
        : "We failed to read your report";
    const body = isEngineUnavailable
      ? "The part of InForm that reads sheets isn't installed on this server. This isn't a problem with your photo, and retaking it won't help. The sample sheets still work."
      : isNotAnInBodySheet
        ? "We couldn't find InBody results in this image. Please use a clear photo of an InBody 270 sheet."
        : sampleId
          ? "We couldn't read the numbers on this sheet clearly enough. Rather than guess, we'd like you to pick another one."
          : "Something went wrong while reading your InBody report. Please make sure the photo is clear, complete, and easy to read, then try again.";
    const ownPhoto = !isEngineUnavailable && !sampleId;

    return (
      <PhoneFrame bg="bg-gradient-to-b from-canvas to-canvas-deep">
        <div className="px-7 pb-12 pt-12 text-on-canvas">
          <ScreenHeader title={title} backHref="/upload" />
          <p role="alert" className="mt-2 text-sm text-on-canvas-muted">
            {body}
          </p>
          {photo && <SheetPhoto src={photo} onView={() => setViewingPhoto(true)} />}

          {ownPhoto && (
            <div className="mt-2 flex justify-center text-on-canvas-muted">
              <InfoSheet title="Getting a good photo" label="Photo tips">
                <ul className="list-disc space-y-1.5 pl-4">
                  <li>Make sure all text and numbers are visible.</li>
                  <li>Avoid blurry or dark photos.</li>
                  <li>Keep the report flat and fully inside the frame.</li>
                </ul>
              </InfoSheet>
            </div>
          )}

          <div className="mt-6 space-y-3">
            {ownPhoto && (
              <div className="flex gap-3">
                <Link href="/upload/capture" className={btn.light}>
                  <Icon name="camera" size={16} />
                  Retake
                </Link>
                <Link href="/upload" className={btn.light}>
                  <Icon name="image" size={16} />
                  Open files
                </Link>
              </div>
            )}
            <Link href="/upload" className={btn.primary}>
              {isEngineUnavailable ? "Use a sample sheet instead" : sampleId ? "Choose another sheet" : "Try again"}
              <Icon name="arrowRight" size={16} />
            </Link>
          </div>
        </div>
        {photoModal}
      </PhoneFrame>
    );
  }

  if (!draft || !original) {
    return (
      <PhoneFrame bg="bg-gradient-to-b from-canvas to-canvas-deep">
        <div className="px-7 pb-12 pt-12 text-on-canvas">
          <ScreenHeader title="No reading to show" backHref="/upload" />
          <Link href="/upload" className={`${btn.primary} mt-6`}>
            Pick a sheet
          </Link>
        </div>
      </PhoneFrame>
    );
  }

  // --- Review and edit in place ----------------------------------------------
  const flaggedFields = new Set((extraction?.flagged ?? []).map(normalizeFieldKey));
  const correctedFields = new Set(Object.keys(corrections).map(normalizeFieldKey));
  const unresolvedFlagged = getUnresolvedFlagged(extraction?.flagged, corrections, confirmedFields);
  // Flagged values the person checked and left as read.
  const checkedFields = [...confirmedFields].filter((k) => flaggedFields.has(k) && !correctedFields.has(k));

  // Why a value can't be accepted yet, if any. Ranges as on the old Edit screen.
  const problemFor = (f: Field): string | null => {
    const value = valueOf(draft, f);
    const typed = fieldErrors[f.normKey];
    if (typed) return typed;
    const range = value !== null ? validateFieldValue(f.normKey, value) : null;
    if (range) return range;
    if (
      f.normKey === "lean_body_mass_kg" &&
      draft.weight_kg != null &&
      draft.lean_body_mass_kg != null &&
      draft.lean_body_mass_kg > draft.weight_kg
    ) {
      return "Lean Body Mass can't be more than your Weight. Check both against your report.";
    }
    return null;
  };

  // The fail-closed gate (issue #39, ADR-0008): a blank, invalid, or flagged
  // and unchecked value blocks the plan outright.
  const blocker = confirmBlocker(
    blankRequiredFields(draft),
    ALL_FIELDS.filter((f) => problemFor(f) !== null).map((f) => f.label),
    unresolvedFlagged.map(getFieldLabel),
  );
  const isDemoReading = !sampleId && JSON.stringify(draft) === JSON.stringify(DEFAULT_READING);

  const updateField = (f: Field, value: number | null, unit?: string, error?: string | null) => {
    setDraft((d) => d && withValue(d, f, value));
    setFieldErrors((p) => ({ ...p, [f.normKey]: error ?? null }));
    setEditing((p) => new Set(p).add(f.normKey));
    // A typed value that differs from the read one is a correction, recorded alongside it, never merged.
    const next = updateFieldCorrection(
      corrections,
      f.key,
      value,
      valueOf(original, f),
      unit ?? FIELD_CONSTRAINTS[f.normKey]?.unit,
    );
    setCorrections(next);
    saveJSON(SESSION_KEYS.corrections, next);
  };

  const confirmAsRead = (normKey: string) => {
    const next = new Set(confirmedFields).add(normKey);
    setConfirmedFields(next);
    saveJSON(SESSION_KEYS.confirmations, [...next]);
  };

  const handleConfirm = () => {
    if (blocker) return;
    router.push(confirmReading(draft as InBodyPayload, corrections, extraction?.data, checkedFields));
  };

  const renderRow = (f: Field) => {
    const value = valueOf(draft, f);
    const problem = problemFor(f);
    const status: ValueStatus | null = correctedFields.has(f.normKey)
      ? "edited"
      : value === null
        ? "unread"
        : flaggedFields.has(f.normKey)
          ? confirmedFields.has(f.normKey)
            ? "checked"
            : "flagged"
          : null;
    const noteId = `${inputId(f.normKey)}-note`;
    const hasNote = problem !== null || status === "flagged" || status === "unread";

    return (
      <ValueRow
        key={f.normKey}
        label={f.label}
        status={status}
        error={problem}
        noteId={noteId}
        note={
          status === "flagged" ? (
            <span className="flex items-center justify-between gap-2">
              May be misread. Compare it with your sheet.
              <button
                type="button"
                onClick={() => confirmAsRead(f.normKey)}
                aria-label={`${f.label} matches my sheet`}
                className="-my-1 -mr-2 min-h-tap shrink-0 rounded-control px-2 font-bold underline focus:outline-none focus-visible:ring-2 focus-visible:ring-flag"
              >
                It matches
              </button>
            </span>
          ) : undefined
        }
        value={
          editing.has(f.normKey) || problem !== null ? (
            <ValueInput
              field={f}
              value={value}
              invalid={problem !== null}
              describedBy={hasNote ? noteId : undefined}
              onChange={(v, u, e) => updateField(f, v, u, e)}
            />
          ) : (
            <button
              type="button"
              onClick={() => {
                setEditing((p) => new Set(p).add(f.normKey));
                setFocusKey(f.normKey);
              }}
              aria-label={`Edit ${f.label}`}
              className="-my-1.5 -mr-2 flex min-h-tap items-center gap-1.5 rounded-control px-2 hover:bg-on-canvas/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-bright"
            >
              <span>
                {value !== null && f.format ? f.format(value) : value}
                {!f.format && <span className="ml-0.5 text-2xs font-medium opacity-80">{f.unit}</span>}
              </span>
              <Icon name="pencil" size={14} className="text-on-canvas-muted" />
            </button>
          )
        }
      />
    );
  };

  return (
    <PhoneFrame bg="bg-gradient-to-b from-canvas to-canvas-deep">
      <div className="px-7 pb-12 pt-12 text-on-canvas">
        <ScreenHeader
          title="Check your numbers"
          subtitle="Compare them with your sheet, then confirm."
          backHref="/upload"
        />

        {isDemoReading && (
          <p role="status" className="mt-3 rounded-control bg-info-soft px-3 py-2 text-xs font-medium text-info">
            These are demo values, not a reading of a sheet. Edit them before continuing.
          </p>
        )}

        {photo && <SheetPhoto src={photo} onView={() => setViewingPhoto(true)} />}

        {SECTIONS.map((section) => (
          <section key={section.title} className="mt-6">
            <h2 className="text-subheading">{section.title}</h2>
            <dl className="mt-2">{section.fields.map(renderRow)}</dl>
          </section>
        ))}

        {(correctedFields.size > 0 || checkedFields.length > 0) && (
          <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-2xs text-on-canvas-muted">
            {correctedFields.size > 0 && (
              <span className="flex items-center gap-1.5">
                <Tag>Edited</Tag> by you
              </span>
            )}
            {checkedFields.length > 0 && (
              <span className="flex items-center gap-1.5">
                <Tag tone="sky">Checked</Tag> by you
              </span>
            )}
          </p>
        )}

        <div className="mt-2 flex justify-center text-on-canvas-muted">
          <InfoSheet title="Checking your numbers" label="What the marks mean">
            <p>
              A model read these numbers from your sheet. It can misread a digit, so anything it
              wasn&apos;t sure about is marked.
            </p>
            <p>
              <strong>Check</strong>: may be misread. Fix it, or tap &ldquo;It matches&rdquo; if it
              matches your sheet. <strong>Not read</strong>: type it in from your sheet.
            </p>
            <p>
              Tap any other number to change it. What you type is kept next to what was read, never
              mixed into it.
            </p>
            <p>Your plan is only built once every marked number is fixed or checked.</p>
          </InfoSheet>
        </div>

        <button
          type="button"
          onClick={handleConfirm}
          disabled={blocker !== null}
          aria-describedby={blocker ? "confirm-blocked" : undefined}
          className={`${btn.primary} mt-4`}
        >
          Confirm
        </button>
        {blocker && (
          <p id="confirm-blocked" className="mt-2 text-center text-xs text-on-canvas-muted">
            {blocker}
          </p>
        )}
      </div>
      {photoModal}
    </PhoneFrame>
  );
}
