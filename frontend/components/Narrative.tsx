// The written plan, and where it came from.
//
// The provenance label is the point of this component existing: a reader has to
// be able to tell prose an AI wrote from a deterministic summary of the same
// numbers (issue #36, issue #29 stories 50-52). The numbers themselves are never
// generated either way — they come out of the pipeline's fixed formulas — and the
// note says so, so the label can't be mistaken for a claim about the figures.

import Icon from "./Icon";
import Source from "./Source";

export type NarrativeSource = "generated" | "fallback";

export const NARRATIVE_SOURCES: Record<NarrativeSource, { label: string; note: string }> = {
  generated: {
    label: "Written plan",
    note: "Written by AI around your computed figures. The figures themselves are computed, not generated.",
  },
  fallback: {
    label: "Summary",
    note: "No AI wrote this one. It's a plain summary of the same computed figures, assembled from a fixed template.",
  },
};

/** The narrative's own text, rendered as plain lines.
 *
 * It may carry light markdown — the fallback plan always does — so asterisks and
 * hashes are turned into emphasis and headings rather than shown raw. */
export function NarrativeText({ text }: { text: string }) {
  return (
    <>
      {text.split("\n").map((line, i) => {
        const plain = line.replace(/\*\*/g, "").trim();
        if (!plain) return null;
        const heading = plain.match(/^#+\s*(.*)$/);
        return heading ? (
          <p key={i} className="pt-2 font-bold first:pt-0">
            {heading[1]}
          </p>
        ) : (
          <p key={i}>{plain}</p>
        );
      })}
    </>
  );
}

/** The label and its explanatory note, for wherever a narrative is shown. */
export function NarrativeProvenance({
  source,
  className = "",
}: {
  source: NarrativeSource;
  className?: string;
}) {
  return (
    <div className={className}>
      <Source kind={source === "generated" ? "written" : "template"} />
      <p className="mt-1 text-xs leading-relaxed text-ink-muted">{NARRATIVE_SOURCES[source].note}</p>
    </div>
  );
}

/** The written plan as a collapsed block. Flat and tinted, so it never looks like a computed card. */
export function Narrative({
  source,
  text,
  title = "Read your full plan",
  children,
  className = "",
}: {
  source: NarrativeSource;
  text: string;
  title?: string;
  /** Anything under the text, such as the not-medical-advice line. */
  children?: React.ReactNode;
  className?: string;
}) {
  return (
    <details className={`group rounded-card border border-line bg-surface-muted text-ink ${className}`}>
      <summary className="flex min-h-tap cursor-pointer list-none items-center justify-between gap-3 rounded-card px-4 py-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand [&::-webkit-details-marker]:hidden">
        <span className="flex flex-col gap-0.5">
          <span className="text-sm font-semibold">{title}</span>
          <Source kind={source === "generated" ? "written" : "template"} />
        </span>
        <Icon name="caretDown" size={20} className="shrink-0 transition-transform group-open:rotate-180" />
      </summary>
      <div className="px-4 pb-4">
        <p className="text-xs leading-relaxed text-ink-muted">{NARRATIVE_SOURCES[source].note}</p>
        <div className="mt-3 space-y-2 text-sm leading-relaxed">
          <NarrativeText text={text} />
        </div>
        {children}
      </div>
    </details>
  );
}
