# Design system

The code is the source of truth. Tokens live in the `@theme static` block of `frontend/app/globals.css`; each one becomes a Tailwind utility (`--color-brand` gives `bg-brand`, `text-brand`, `border-brand`, and so on) and a CSS variable (`var(--color-brand)`) for plain CSS and chart props. No raw hex or `rgba()` anywhere else, `components/` included.

## Colors

| Token | Use |
| --- | --- |
| `brand` | Primary buttons, focus rings, selected outlines, chart lines. |
| `brand-strong` | Hover on `brand`; teal text on light surfaces. |
| `brand-soft` | Tinted fills on light surfaces (selected option, soft button, teal tag). |
| `brand-bright` | Teal text and focus rings on dark screens. |
| `canvas`, `canvas-deep` | Dark screen backgrounds and photo overlays. |
| `on-canvas`, `on-canvas-muted` | Text on dark screens, and its secondary tone. Also text on `brand` and `danger` buttons. |
| `surface`, `surface-muted` | Light cards, dialogs, and their hover. |
| `field` | Input and select backgrounds. |
| `line` | Borders, dividers, chart grid. |
| `ink`, `ink-muted` | Text on light surfaces, and its secondary tone. |
| `flag`, `flag-soft` | A value to double-check. |
| `danger`, `danger-soft` | Errors, unread values, destructive actions. |
| `info`, `info-soft` | Neutral notices. |

### Contrast rule

Every text and background pair above meets WCAG AA (4.5:1) except `brand` on `canvas`, which is 2.1:1. So on a dark screen, teal text or a teal focus ring uses `brand-bright`, never `brand`. Teal fills on dark screens (the primary button) are fine because their text is `on-canvas`.

Status colors always come as a pair: `text-flag` on `bg-flag-soft`, `text-danger` on `bg-danger-soft`, `text-info` on `bg-info-soft`. Don't put `text-flag` or `text-danger` straight on `canvas`.

## Type

| Token | Size | Use |
| --- | --- | --- |
| `text-display` | 32px bold | The hero line on Home, Profile, Sign-up. |
| `text-title` | 24px bold | The one screen title (`h1`). |
| `text-heading` | 20px bold | Dialog and sheet titles. |
| `text-subheading` | 16px bold | Section headings inside a screen (`h2`). |
| `text-sm` | 14px | Default body text and buttons. |
| `text-xs` | 12px | The smallest body text: rows, hints, errors. |
| `text-2xs` | 11px | Small labels only: units, tags, notes. |

Heading tokens carry their own line height, tracking and weight, so `className="text-title"` is the whole style. Nothing goes below 11px, and running text never goes below 12px.

## Shape and spacing

- `rounded-control` (10px): buttons, inputs, option cards. `rounded-card` (16px): cards and dialogs.
- `shadow-card` for cards and light buttons on dark screens, `shadow-button` for the primary button.
- `min-h-tap` / `size-tap` (44px): the minimum height of anything tappable. A control that looks smaller (the Back pill is 28px) pads its hit area to 44px instead.

## Components

All in `frontend/components/`.

### Buttons (`btn` in `ui.tsx`)

Class strings, used as `className={btn.primary}` on a `<button>` or `<Link>`. All are full width, 44px tall and share one focus ring.

- `btn.primary`: the one main action on a screen. One per screen.
- `btn.secondary`: a neutral alternative on a light surface (Cancel, Retake).
- `btn.light`: a secondary action on a dark screen (Edit, Choose another file).
- `btn.soft`: a gentle alternative to the primary action (Continue as a guest).
- `btn.danger`: confirming something destructive, inside a dialog only.

### Layout

- `Card`: light surface with `rounded-card` and `shadow-card`. `cardClass` is the same as a string.
- `PhotoBackdrop`: full-bleed photo under a dark gradient.
- `ScreenHeader`: the Back control, the screen's `h1` (`text-title`) and at most one short sentence. Takes the screen's text color. Pass `backHref` whenever the screen knows where Back goes.
- `BackButton`: used on its own only where `ScreenHeader` doesn't fit (Back over a photo).
- `AppHeader`: the logo and History/Profile bar on signed-in screens.

### Values and status

- `ValueRow`: one extracted value (label, value, unit). Put rows inside a `<dl>`. `status` adds a text badge: `flagged` (Check), `unread` (Not read), `edited` (Edited), `checked` (Checked). Flagged and unread rows also show a short note under the value, always visible. `note` replaces the default note text. For in-place editing, `value` can be an input or a button; `error` shows why a value can't be accepted yet, in place of the note.
- `Tag`: small pill with tones `teal`, `amber`, `rose`, `sky`.
- `FieldStatus` markers (`FlagMarker`, `EditedMarker`, `CheckedMarker`, `NoteBubble`): the current Preview and Result markers. `ValueRow` replaces them as those screens are redesigned.

### Explanations and dialogs

- `InfoSheet`: an info button (44px, "Why?" by default) that opens explanation text in a dialog with a "Got it" button. Use it for background a screen can do without: what an InBody sheet is, provenance, computed vs. written. Refusals, flags and errors never go in an `InfoSheet`; they stay on screen.
- `Modal`: the dialog underneath. Escape and a backdrop click close it, focus moves in and comes back.
- `ConfirmDialog`: two-button confirm built on `Modal`.

### Forms

`TextField`, `PasswordField`, `SelectField`, `RadioGroup`, `OptionCards`, `FieldLabel`, `FieldError`, `OrDivider`. Inputs are 44px tall on `field` with a `line` border; errors use `FieldError` (`text-danger`, announced with `role="alert"`).

## One message per screen

A screen shows a title and at most one short sentence (`ScreenHeader`'s `subtitle`). Anything longer goes behind an `InfoSheet`. The exception is anything the person must act on or know about: refusals, flagged or unread values, and errors are always visible.
