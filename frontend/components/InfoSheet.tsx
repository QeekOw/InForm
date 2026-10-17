"use client";

import { useState } from "react";
import Icon from "./Icon";
import { Modal, btn } from "./ui";

/**
 * An info button that opens the explanation in a dialog. Use it for background
 * a screen can do without (what an InBody sheet is, provenance, computed vs.
 * written). Never put refusals, flags or errors in here: those stay on screen.
 */
export default function InfoSheet({
  title,
  label = "Why?",
  children,
  className = "",
  link = false,
}: {
  /** Dialog title; the trigger's accessible name also says "More about <title>". */
  title: string;
  /** Visible trigger text beside the icon. Pass "" for an icon-only trigger. */
  label?: string;
  children: React.ReactNode;
  className?: string;
  /** A plain underlined text link with no icon, for inline use in running text. */
  link?: boolean;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={label ? undefined : `More about ${title}`}
        aria-haspopup="dialog"
        className={`inline-flex min-h-tap min-w-tap items-center justify-center gap-1 rounded-control text-xs font-medium underline-offset-2 ${link ? "underline" : "hover:underline"} focus:outline-none focus-visible:ring-2 focus-visible:ring-brand ${className}`}
      >
        {!link && <Icon name="info" size={16} />}
        {label && (
          <>
            {label}
            <span className="sr-only"> More about {title}</span>
          </>
        )}
      </button>
      <Modal open={open} onClose={() => setOpen(false)} title={title}>
        <div className="mt-3 space-y-2 text-sm leading-relaxed text-ink-muted">{children}</div>
        <button type="button" className={`${btn.secondary} mt-6`} onClick={() => setOpen(false)}>
          Got it
        </button>
      </Modal>
    </>
  );
}
