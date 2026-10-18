import Source from "./Source";
import { Tag } from "./ui";

export type ValueStatus = "flagged" | "unread" | "edited" | "checked";

// Flagged and unread keep a Tag because the person has to act on them;
// checked and edited are just provenance (docs/visual-redesign.md).
const TAG = {
  flagged: { text: "Check", tone: "amber" },
  unread: { text: "Not read", tone: "rose" },
} as const;

// Flags stay visible (docs/redesign-trial.md), so these are shown, not tucked behind a tap.
const NOTE = {
  flagged: "May be misread. Compare it with your sheet.",
  unread: "We couldn't read this. Type it in from your sheet.",
};

/**
 * One extracted value: label left, value and unit right, where it came from
 * underneath. A flagged, unread or invalid value fills the whole row with its
 * status colour and carries the note and action inside it. Render inside a <dl>.
 */
export default function ValueRow({
  label,
  value,
  unit,
  status,
  note,
  error,
  noteId,
  sample = false,
}: {
  label: string;
  /** The value, or an input or button when the value is editable in place. */
  value: React.ReactNode;
  unit?: string;
  status?: ValueStatus | null;
  /** Overrides the default note for flagged and unread values. */
  note?: React.ReactNode;
  /** Why the value can't be accepted yet. Shown in place of any note. */
  error?: string | null;
  /** Id of the note, so an input can point aria-describedby at it. */
  noteId?: string;
  /** The value was read from a sample sheet, not the person's own. */
  sample?: boolean;
}) {
  const needsAction = status === "flagged" || status === "unread";
  const shownNote = error || (needsAction ? (note ?? NOTE[status]) : null);
  const danger = Boolean(error) || status === "unread";
  const row = shownNote
    ? `-mx-2 my-1 rounded-control px-2 py-2 text-ink ${danger ? "bg-danger-soft" : "bg-flag-soft"}`
    : "border-b border-line py-2 last:border-b-0";
  return (
    <div className={`flex flex-wrap items-center gap-x-2 text-xs ${row}`}>
      <dt className="flex min-w-0 flex-1 items-center gap-2">
        <span>{label}</span>
        {needsAction && <Tag tone={TAG[status].tone}>{TAG[status].text}</Tag>}
      </dt>
      <dd className="shrink-0 font-semibold tabular-nums">
        {value ?? "—"}
        {value != null && unit && <span className="ml-0.5 text-2xs font-medium text-ink-muted">{unit}</span>}
      </dd>
      {shownNote ? (
        <dd
          id={noteId}
          role={error ? "alert" : undefined}
          className={`mt-1 w-full text-2xs font-medium ${danger ? "text-danger" : "text-flag"}`}
        >
          {shownNote}
        </dd>
      ) : (
        // Fades in when a flagged or unread row resolves, so the change reads as "settled".
        <dd className={`w-full ${status === "checked" || status === "edited" ? "animate-fade-up" : ""}`}>
          <Source
            kind={
              status === "edited"
                ? "typed"
                : status === "checked"
                  ? sample ? "sample-checked" : "checked"
                  : sample ? "sample-sheet" : "sheet"
            }
          />
        </dd>
      )}
    </div>
  );
}
