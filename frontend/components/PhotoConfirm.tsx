"use client";

import Icon, { type IconName } from "./Icon";
import { btn } from "./ui";

/**
 * Full-screen "is this the photo you meant?" step between picking or taking a
 * photo and sending it to be read (Figma "Preview"). Nothing is sent until
 * Confirm and Analyze is pressed.
 */
export default function PhotoConfirm({
  photo,
  onConfirm,
  onAlternate,
  alternateLabel,
  alternateIcon,
  onBack,
  busy = false,
  error,
}: {
  photo: string;
  onConfirm: () => void;
  /** Retake (camera) or Choose other file (upload). */
  onAlternate: () => void;
  alternateLabel: string;
  alternateIcon: IconName;
  onBack: () => void;
  busy?: boolean;
  error?: string | null;
}) {
  return (
    <div className="fixed inset-y-0 left-1/2 z-40 flex w-full max-w-[402px] -translate-x-1/2 flex-col bg-canvas px-[30px] pb-[48px] pt-[48px]">
      <button
        type="button"
        onClick={onBack}
        disabled={busy}
        aria-label="Back"
        className="relative inline-flex h-[28px] w-[75px] after:absolute after:inset-x-0 after:-inset-y-2 items-center justify-center gap-[5px] self-start rounded-[60px] bg-gradient-to-b from-surface to-surface-muted text-xs font-bold tracking-[0.04em] text-ink shadow-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-brand"
      >
        <Icon name="arrowLeft" size={16} />
        <span aria-hidden="true">Back</span>
      </button>

      <div className="mt-[32px] min-h-0 flex-1 overflow-hidden rounded-card bg-canvas-deep/40">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img alt="The photo you're about to send" src={photo} className="size-full object-contain" />
      </div>

      {error && (
        <p role="alert" className="mt-3 rounded-control bg-danger-soft px-3 py-2 text-center text-xs font-medium text-danger">
          {error}
        </p>
      )}

      <button type="button" onClick={onAlternate} disabled={busy} className={`${btn.light} mt-6`}>
        <Icon name={alternateIcon} size={16} className="text-brand" />
        {alternateLabel}
      </button>
      <button type="button" onClick={onConfirm} disabled={busy} className={`${btn.primary} mt-3`}>
        {busy ? "Sending…" : "Confirm and Analyze"}
        {!busy && <Icon name="arrowRight" size={16} />}
      </button>
    </div>
  );
}
