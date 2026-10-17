import Link from "next/link";
import Icon from "./Icon";
import { Wordmark } from "./ui";

/**
 * Top bar on signed-in screens (Dashboard). Wordmark on the left; History and
 * Profile on the right.
 */
export default function AppHeader() {
  const iconLink =
    "grid size-tap place-items-center rounded-full text-ink hover:bg-surface-muted focus:outline-none focus-visible:ring-2 focus-visible:ring-brand";
  return (
    <header className="flex items-center justify-between px-[30px] pb-4 pt-12">
      <Link href="/" aria-label="InForm home" className="-ml-1 flex min-h-tap items-center rounded-full px-1 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand">
        <Wordmark />
      </Link>
      <nav aria-label="Account" className="-mr-2.5 flex items-center gap-1">
        <Link href="/history" aria-label="Scan history" className={iconLink}>
          <Icon name="history" size={28} />
        </Link>
        <Link href="/account" aria-label="Your profile" className={iconLink}>
          <Icon name="accountCircle" size={28} />
        </Link>
      </nav>
    </header>
  );
}
