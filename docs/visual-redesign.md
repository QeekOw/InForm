# Visual redesign

The trial (`docs/redesign-trial.md`) kept the old brand. This spec replaces decision 11 of that brief with a new look. Everything else in the brief still holds: the flow, the Result hierarchy, one message per screen, refusals and flags always visible, 12px body and 11px label minimums, 44px tap targets, WCAG AA.

Mockups: `redesign-shots/directions/mockups.html`. The chosen direction is **D** (`d.png`). A, B and C are kept for the record.

## Direction

A calm, precise instrument with a plain human voice. The numbers are the hero. Nothing shouts, and every value says where it came from.

| Decision | Choice |
| --- | --- |
| Mood | Precise instrument. Exact and quiet in how numbers and status look, plain in the copy. |
| Brand | Keep the name InForm and the teal. Drop the PNG logo, the dark charcoal screens and the dumbbell photos. |
| Imagery | No decorative imagery. The only pictures are the person's own sheet and sample thumbnails. |
| Theme | Light only. Dark mode can come later as a second set of token values. |
| Density | Balanced. The hero gets room, value lists are compact with right-aligned numbers. |
| Type | Geist for UI, Geist Mono for provenance labels. Tabular figures on every number. |
| Color | One accent, the brand teal. Color never carries meaning alone; every status has words. |
| Shape | Pill buttons, 20px cards, 12px inputs and option cards, pill tags. |

## Tokens

Same `@theme static` block in `frontend/app/globals.css`, same names where the meaning holds. Contrast ratios were checked pair by pair.

### Colors

| Token | Old | New | Notes |
| --- | --- | --- | --- |
| `brand` | `#117d69` | `#117d69` | Button fill. White on it is 5.05:1, so don't lighten it. |
| `brand-strong` | `#0b5e4f` | `#0b6a59` | Teal text, links, the calorie number, hover on `brand`. 5.89:1 on `canvas`. |
| `brand-soft` | `#e8f3f0` | `#e3f2ee` | Tinted fills and teal tags. `brand-strong` on it is 5.65:1. |
| `brand-bright` | `#7ee0cf` | removed | Only existed for dark screens. Its 8 files switch to `brand-strong`. |
| `on-brand` | | `#ffffff` | New. Text on `brand` and `danger` fills (was `on-canvas`). |
| `canvas` | `#3e3e3e` | `#f1f4f3` | The screen background, now light. |
| `canvas-deep` | `#222222` | removed | Only used for photo overlays. |
| `on-canvas` | `#fcfcfc` | `#0f1a17` | Text on the screen background. Same as `ink`. |
| `on-canvas-muted` | white 72% | `#545e5b` | 6.06:1 on `canvas`. Same as `ink-muted`. |
| `surface` | `#fcfcfc` | `#ffffff` | Cards and dialogs. |
| `surface-muted` | `#f3f3f3` | `#f6f8f7` | Hover, the AI-written block. `ink-muted` on it is 6.29:1. |
| `field` | `#f1f3f2` | `#f6f8f7` | Input and select backgrounds. |
| `line` | `#dfe3e1` | `#e4e9e7` | Dividers inside cards. |
| `line-strong` | | `#7d8884` | New. Input and option-card borders, at least 3:1 on `surface` and `field` (WCAG 1.4.11). |
| `ink` | `#171717` | `#0f1a17` | |
| `ink-muted` | `#555d59` | `#545e5b` | |
| `flag` / `flag-soft` | `#b45309` / `#fef3c7` | `#8f4a00` / `#fff3df` | 6.08:1. |
| `danger` / `danger-soft` | unchanged | `#b42318` / `#fee4e2` | 5.45:1. |
| `info` / `info-soft` | unchanged | `#075985` / `#e0f2fe` | |

### Type

Load `Geist_Mono` next to `Geist` in `app/layout.tsx` and add `--font-mono`. Use Tailwind's `tabular-nums` on every number.

| Token | Old | New |
| --- | --- | --- |
| `text-hero` | | New. 56px, weight 600, line height 1, tracking -0.03em. The calorie target only. |
| `text-display` | 32px bold, +0.02em | 32px, weight 600, line height 1.12, tracking -0.025em |
| `text-title` | 24px bold, +0.02em | 26px, weight 600, line height 1.2, tracking -0.02em |
| `text-heading` | 20px bold | 20px, weight 600 |
| `text-subheading` | 16px bold | 17px, weight 600, tracking -0.01em |
| `text-sm`, `text-xs`, `text-2xs` | 14 / 12 / 11px | unchanged |

Headings move from bold with loose tracking to semibold with tight tracking. That is most of the "clean and smooth" feel.

### Shape and depth

- `radius-control`: 10px to 12px (inputs, option cards). Buttons and tags use `rounded-full`.
- `radius-card`: 16px to 20px.
- `shadow-card`: `0 1px 2px rgb(15 26 23 / .04), 0 8px 24px rgb(15 26 23 / .06)`. Cards have no border.
- `shadow-button`: removed. Buttons are flat.

## Where new token values aren't enough

1. **`on-canvas` changes meaning.** It was "light text, also on teal buttons". After the swap it's dark text, so `btn.primary`, `btn.danger` and anything else with a teal or red fill must use `text-on-brand`. Grep for `bg-brand` and `bg-danger` next to `text-on-canvas`.
2. **`PhotoBackdrop` goes.** In step 1 it returns `null`, so no screen shows dark text over a photo. The component, the `/public/bg` and `/public/hero` images, and the `.sign-in-*` photo rules (the text shadow on the footer) are deleted at the end.
3. **The logo is a PNG drawn for dark backgrounds** (`/brand/inform-logo-on-dark.png`). Replace it with a text wordmark: "InForm" in Geist 600, 20px, with "In" in `brand-strong`. Used on Home and in `AppHeader`.
4. **Provenance needs a component**, not just colors (see below).
5. **`ValueRow`'s flagged and unread notes** move from a separate bar into the row itself.

## Components

### Buttons (`btn` in `ui.tsx`)

Pill, 48px tall, weight 600, flat.

- `primary`: `bg-brand text-on-brand`, hover `bg-brand-strong`.
- `secondary`: `bg-surface text-ink`, 1px `line` border.
- `light`: removed, `secondary` covers it now that there are no dark screens.
- `soft`: `bg-brand-soft text-brand-strong`.
- `danger`: `bg-danger text-on-brand`, dialogs only.

### Layout

- `Card`: `surface`, `rounded-card`, `shadow-card`, no border.
- `ScreenHeader` and `BackButton`: Back becomes a plain text link with an arrow and a 44px hit area, with no pill. `h1` is `text-title`. The subtitle is `ink-muted`.
- `AppHeader`: the text wordmark on the left.

### Provenance (`Source`, new)

A small label that says where a value came from. Geist Mono, `text-2xs` (11px), lowercase, always words. Style is secondary to the text, never a replacement for it.

| Kind | Text | Style |
| --- | --- | --- |
| `computed` | computed | `brand-strong`, a 6px teal dot before it |
| `sample` | computed from a sample sheet | same as `computed` |
| `sheet` | from your sheet | `ink-muted` |
| `checked` | from your sheet, checked by you | `ink-muted` |
| `typed` | typed by you | `ink` |
| `written` | written by AI around your numbers | `ink-muted` |

Mapping from `ValueRow` statuses: `checked` shows `checked`, `edited` shows `typed`. `flagged` and `unread` keep their `Tag` ("Check", "Not read") because the person has to act on them.

### Values and status

- `ValueRow`: label on the left, value right-aligned in `tabular-nums` with the unit in `ink-muted`, the `Source` label on the line below. Rows are separated by `line` with no border on the last row.
- Flagged and unread rows: the whole row gets the soft status fill (`flag-soft` or `danger-soft`) with the `Tag`, the note and the action ("It matches", or the input) inside the row. Target: a flagged row is at most about 100px tall at 375px, about half today's height.
- `Notice` (Result's "Not checked: arm and leg balance"): `flag-soft` fill, `rounded-card`, a bold first line in `text-xs`, one sentence, an underlined action. Always visible.
- Refusals: a `Card` with a title, one sentence and the next action. Neutral colors, not `danger`. CONTEXT.md calls for a calm explanation, not an error.
- `Tag`: `rounded-full`, `text-2xs` weight 600, tones unchanged.

### The AI-written block (`Narrative.tsx`)

`surface-muted` fill, 1px `line` border, no shadow, so it never looks like a computed card. Its header carries `Source kind="written"`. It stays collapsed by default.

### Forms and dialogs

Inputs are 44px on `field` with a `line-strong` border and a `brand` focus ring. `Modal` and `InfoSheet` use `rounded-card` and `shadow-card`. `OptionCards` use `radius-control` with a `line-strong` border, and selected is a `brand` border on `brand-soft`.

### Icons

Keep `components/Icon.tsx` (inline Material paths, no new dependency). Add any missing glyph there (info, caret, arrow). The mockups use Phosphor only because they're static HTML.

## Imagery rules

- No stock or decorative photos, no illustrations, no background textures.
- The person's sheet photo (`ReportPhoto`, `PhotoConfirm`) sits in a `Card` with `rounded-card`, never full-bleed.
- Sample thumbnails in the gallery use the same card.
- Home's visual is a real result: the calorie target and macros from a sample sheet, in a card tagged "Sample" with `Source kind="sample"`. Take the numbers from a stored sample run rather than typing them, so they can't drift from what the engine outputs.
- Charts (`TrendChart`, the macro split) use `brand` for the line or the main series and `line` for the grid. The trial's chart props already read CSS variables.

## Build order

Each step keeps the app working and the vitest suite green. Take before and after screenshots at 375px as you go.

1. **Tokens and fonts.** New values in `globals.css`, add `on-brand`, `line-strong`, `text-hero` and `--font-mono`, load Geist Mono. Swap `brand-bright` to `brand-strong` (8 files). Make `PhotoBackdrop` return `null`. Point every teal or red fill at `text-on-brand`.
2. **Shared components.** `btn`, `Card`, `Tag`, `ScreenHeader` and `BackButton`, the `AppHeader` wordmark, inputs, `Modal`, `InfoSheet`, `OptionCards`. Add `Source`. Rework `ValueRow`'s flagged and unread state. Restyle `Narrative`.
3. **Home.** Wordmark, headline, one sentence, the sample result card, Scan a sheet, Sign in, the info link, the footer.
4. **Result.** The hero card with `text-hero` and the computed label, the workout notice and list, the sheet and numbers section with `Source` labels, the written block, Save.
5. **Preview** (merged with Edit). The inline flagged rows are the main change. Check that a sheet with four flagged values fits in about two screens.
6. **Upload and Analyzing.** The sheet photo goes into a card; no backdrop.
7. **Profile.**
8. **Sign-in and Sign-up.** Remove the photo-specific `.sign-in-*` rules and use the shared components.
9. **Token-only screens.** Dashboard, History and Account: check them at 375px and fix anything the swap broke, including `TrendChart`.
10. **Clean-up and check.** Delete `PhotoBackdrop`, the background and hero images and the dark-only CSS. Grep for raw hex outside the token block. Re-run the contrast pairs above. Screenshots of the guest path at 375px and 320px. Update `docs/design-system.md` to match. Motion stays a separate final step.
