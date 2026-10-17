import { Tag } from "./ui";

export type ValueStatus = "flagged" | "unread" | "edited" | "checked";

const BADGE: Record<ValueStatus, { text: string; tone: "amber" | "rose" | "teal" | "sky" }> = {
  flagged: { text: "Check", tone: "amber" },
  unread: { text: "Not read", tone: "rose" },
  edited: { text: "Edited", tone: "teal" },
  checked: { text: "Checked", tone: "sky" },
};

// Flags stay visible (docs/redesign-trial.md), so these are shown, not tucked behind a tap.
const NOTE = {
  flagged: "May be misread. Compare it with your sheet.",
  unread: "We couldn't read this. Type it in from your sheet.",
};

/**
 * One extracted value: label left, value and unit right, with a text badge
 * when the value is flagged, unread, edited or checked. Render inside a <dl>.
 * Text colour comes from the surrounding screen; the badge and note carry
 * their own token colours so they read on dark and light backgrounds.
 */
export default function ValueRow({
  label,
  value,
  unit,
  status,
  note,
  error,
  noteId,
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
}) {
  const shownNote = error || (status === "flagged" || status === "unread" ? (note ?? NOTE[status]) : null);
  return (
    <div className="flex flex-wrap items-center gap-x-2 py-1.5 text-xs">
      <dt className="flex min-w-0 flex-1 items-center gap-2">
        <span>{label}</span>
        {status && <Tag tone={BADGE[status].tone}>{BADGE[status].text}</Tag>}
      </dt>
      <dd className="shrink-0 font-bold tabular-nums">
        {value ?? "—"}
        {value != null && unit && <span className="ml-0.5 text-2xs font-medium opacity-80">{unit}</span>}
      </dd>
      {shownNote && (
        <dd
          id={noteId}
          role={error ? "alert" : undefined}
          className={`mt-1 w-full rounded-control px-2 py-1 text-2xs font-medium ${
            error || status === "unread" ? "bg-danger-soft text-danger" : "bg-flag-soft text-flag"
          }`}
        >
          {shownNote}
        </dd>
      )}
    </div>
  );
}
