// Where a value came from, always in words (docs/visual-redesign.md, Provenance).
// The style only backs the text up; it never carries the meaning alone.

export type SourceKind = "computed" | "sample" | "sheet" | "checked" | "sample-sheet" | "sample-checked" | "typed" | "written" | "template";

const SOURCES: Record<SourceKind, { text: string; tone: string; dot?: boolean }> = {
  computed: { text: "computed", tone: "text-brand-strong", dot: true },
  sample: { text: "computed from a sample sheet", tone: "text-brand-strong", dot: true },
  sheet: { text: "from your sheet", tone: "text-ink-muted" },
  checked: { text: "from your sheet, checked by you", tone: "text-ink-muted" },
  // A sample sheet is not the person's own, so "your sheet" would be untrue.
  "sample-sheet": { text: "from a sample sheet", tone: "text-ink-muted" },
  "sample-checked": { text: "from a sample sheet, checked by you", tone: "text-ink-muted" },
  typed: { text: "typed by you", tone: "text-ink" },
  written: { text: "written by AI around your numbers", tone: "text-ink-muted" },
  // The fallback narrative: no AI involved, so it must not say "written by AI".
  template: { text: "summary from a fixed template", tone: "text-ink-muted" },
};

export default function Source({ kind, className = "" }: { kind: SourceKind; className?: string }) {
  const { text, tone, dot } = SOURCES[kind];
  return (
    <span className={`inline-flex items-center gap-1.5 font-mono text-2xs lowercase ${tone} ${className}`}>
      {dot && <span aria-hidden="true" className="size-1.5 shrink-0 rounded-full bg-brand" />}
      {text}
    </span>
  );
}
