# Design system

The code is the source of truth. Tokens live in the `@theme static` block of `frontend/app/globals.css`; each one becomes a Tailwind utility (`--color-brand` gives `bg-brand`, `text-brand`, `border-brand`, and so on) and a CSS variable (`var(--color-brand)`) for plain CSS and chart props. No raw hex or `rgba()` anywhere else, `components/` included. The look (direction D: light canvas, brand teal, Geist, no photos) and the reasons behind it are in `docs/visual-redesign.md`.

## Colors

| Token | Use |
| --- | --- |
| `brand` | Primary button fill, focus rings, selected outlines, chart lines. |
| `brand-strong` | Teal text, links, the calorie number, hover on `brand`. |
| `brand-soft` | Tinted fills (soft button, teal tag, selected option). |
| `on-brand` | Text on `brand` and `danger` fills. |
| `canvas` | The screen background. |
| `on-canvas`, `on-canvas-muted` | Text on the screen background. Same values as `ink` and `ink-muted`. |
| `surface`, `surface-muted` | Cards and dialogs, and their hover. `surface-muted` is also the AI-written block. |
| `field` | Input and select backgrounds. |
| `line` | Dividers inside cards, chart grid. |
| `line-strong` | Input and option-card borders (3:1 on `surface` and `field`). |
| `ink`, `ink-muted` | Text on cards, and its secondary tone. |
| `flag`, `flag-soft` | A value to double-check. |
| `danger`, `danger-soft` | Errors, unread values, destructive actions. |
| `info`, `info-soft` | Neutral notices. |

### Contrast rule

Every text and background pair above meets WCAG AA (4.5:1). White on `brand` is 5.05:1, so don't lighten `brand`; teal text uses `brand-strong`, not `brand`.

Status colors always come as a pair: `text-flag` on `bg-flag-soft`, `text-danger` on `bg-danger-soft`, `text-info` on `bg-info-soft`.

## Type

Geist for everything, Geist Mono (`font-mono`) for provenance labels. Every number gets `tabular-nums`.

| Token | Size | Use |
| --- | --- | --- |
| `text-hero` | 56px semibold | The calorie target only. |
| `text-display` | 32px semibold | The hero line on Home and Profile. |
| `text-title` | 26px semibold | The one screen title (`h1`). |
| `text-heading` | 20px semibold | Dialog and sheet titles. |
| `text-subheading` | 17px semibold | Section headings inside a screen (`h2`). |
| `text-sm` | 14px | Default body text and buttons. |
| `text-xs` | 12px | The smallest body text: rows, hints, errors. |
| `text-2xs` | 11px | Small labels only: units, tags, provenance. |

Heading tokens carry their own line height, tracking and weight, so `className="text-title"` is the whole style. Nothing goes below 11px, and running text never goes below 12px.

## Shape and spacing

- Buttons and tags are pills (`rounded-full`). Inputs and option cards use `rounded-control` (12px). Cards and dialogs use `rounded-card` (20px).
- `shadow-card` on cards; no borders on cards. Buttons are flat.
- `min-h-tap` / `size-tap` (44px): the minimum height of anything tappable. A control that looks smaller pads its hit area to 44px instead.

## Components

All in `frontend/components/`.

### Buttons (`btn` in `ui.tsx`)

Class strings, used as `className={btn.primary}` on a `<button>` or `<Link>`. All are full-width pills and share one focus ring.

- `btn.primary`: the one main action on a screen. One per screen.
- `btn.secondary`: a neutral alternative (Sign in, Cancel, Google).
- `btn.soft`: a gentle alternative to the primary action (Continue as a guest).
- `btn.danger`: confirming something destructive, inside a dialog only.

### Layout

- `Card`: `surface` with `rounded-card` and `shadow-card`. `cardClass` is the same as a string.
- `ScreenHeader`: the Back link, the screen's `h1` (`text-title`) and at most one short sentence. Pass `backHref` whenever the screen knows where Back goes.
- `BackButton`: used on its own only where `ScreenHeader` doesn't fit (a `text-display` title, a camera view).
- `AppHeader`: the text wordmark and the History and Profile bar on signed-in screens.

### Provenance (`Source`)

A small mono label that says where a value came from, always in words: `computed`, `sample`, `sheet`, `checked`, `sample-sheet`, `sample-checked`, `typed`, `written`, `template`. Use the `sample-*` kinds whenever the sheet is a sample, never "your sheet". The fallback narrative uses `template`, never `written`.

### Values and status

- `ValueRow`: one extracted value (label, value, unit) with its `Source` label. Put rows inside a `<dl>`. `status` sets the row state: `flagged` and `unread` fill the whole row with the soft status color and show a `Tag` ("Check", "Not read"), the note and the action inside the row, always visible. `checked` and `edited` show as provenance. `sample` switches the labels to the sample kinds. `error` replaces the note when a typed value can't be accepted yet.
- `Tag`: small pill with tones `teal`, `amber`, `rose`, `sky`.
- Notices (Result's "Not checked"): `flag-soft` card, a bold first line, one sentence, an underlined action. Always visible.
- Refusals: a neutral `Card` with a title, one sentence and the next action. Not `danger`.
- `FieldStatus` markers: older markers still used on Dashboard and History.

### Explanations and dialogs

- `InfoSheet`: an info button (44px) that opens explanation text in a dialog with a "Got it" button. `link` renders the trigger as a plain underlined link without the icon. Use it for background a screen can do without. Refusals, flags and errors never go in an `InfoSheet`.
- `Modal`: the dialog underneath. Escape and a backdrop click close it, focus moves in and comes back.
- `ConfirmDialog`: two-button confirm built on `Modal`.
- `Narrative`: the plan text, on `surface-muted` with a `line` border and no shadow, labelled `written` or `template`. Collapsed by default.

### Forms

`TextField`, `PasswordField`, `SelectField`, `RadioGroup`, `OptionCards`, `FieldLabel`, `FieldError`, `OrDivider`. Inputs are 44px on `field` with a `line-strong` border; errors use `FieldError` (`text-danger`, announced with `role="alert"`).

## Imagery

No decorative photos, illustrations or textures. The only pictures are the person's sheet and sample thumbnails, inside a `Card`. The camera view on Capture stays dark because it shows the live camera.

## One message per screen

A screen shows a title and at most one short sentence (`ScreenHeader`'s `subtitle`). Anything longer goes behind an `InfoSheet`. The exception is anything the person must act on or know about: refusals, flagged or unread values, and errors are always visible.
