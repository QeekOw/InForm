import BackButton from "./BackButton";

/**
 * Back control, the screen's one title, and at most one short sentence under
 * it (docs/redesign-trial.md: one message per screen). Text colour comes from
 * the screen, so it works on dark and light backgrounds alike.
 */
export default function ScreenHeader({
  title,
  subtitle,
  backHref,
  backFallbackHref,
  backLabel,
  onBack,
  className = "",
}: {
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  /** Passed to BackButton as `href`: preferred, it can never leave the app. */
  backHref?: string;
  backFallbackHref?: string;
  backLabel?: string;
  onBack?: () => void;
  className?: string;
}) {
  return (
    <header className={`flex flex-col items-start gap-4 ${className}`}>
      <BackButton href={backHref} fallbackHref={backFallbackHref} label={backLabel} onClick={onBack} />
      <div>
        <h1 className="text-title">{title}</h1>
        {subtitle && <p className="mt-1 text-sm opacity-80">{subtitle}</p>}
      </div>
    </header>
  );
}
