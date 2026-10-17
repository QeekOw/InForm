# Redesign trial brief

A throwaway trial on branch `redesign/trial` (cut from `main`). If it doesn't work out, delete the branch. Nothing is pushed unless asked.

## Decisions

**Audience.** Demo audiences first (assessors, reviewers, people without a sheet), real gym members as the long-term goal.

**Platform.** Mobile-first, fluid from 320 to 430px wide, centered column on desktop. Light theme only for now.

**Flow.** Keep `main`'s routes, with two changes:

- Home's primary action for signed-out users is "Scan a sheet", which goes straight to Upload as a guest. "Sign in" becomes the secondary action.
- Preview and Edit become one screen. Values are edited in place, flagged values open in edit mode, and `/preview/edit` goes away.

**Result hierarchy.**

1. Daily calorie target and macros (the hero).
2. The workout.
3. The sheet and extracted numbers, collapsed.
4. "Read your full plan" (the AI narrative), collapsed, still labelled as written around computed figures.

**Visual system.** Keep the current brand: teal, charcoal, logo, photo backgrounds. Colors, type, spacing and radius become tokens in `globals.css` `@theme`. Components in `components/ui.tsx` use the tokens. No raw hex outside the token file. Code is the source of truth, not Figma.

**Minimums.** Body text 12px, small labels 11px. Tap targets 44px.

**Copy.** One message per screen: a title plus at most one short sentence. Explanations (what an InBody sheet is, provenance, computed vs. written) move behind an info tap. Refusals, flags and errors stay fully visible. Sample cards show thumbnail, name and provenance badge; details open on tap.

**Scope.**

- Redesigned by hand: Home, Upload, Analyzing, Preview, Profile, Result.
- Changed only through shared tokens and components: Sign-in, Sign-up, Dashboard, History, Account.
- Motion is a separate final step.

## How we judge it

- Before and after screenshots of the core path at 375px.
- A click-through of the guest path.
- The minimums above hold, with no raw hex outside the token file and fewer words per screen.
- The existing vitest suite still passes.

## Build order

Tokens, components, Home, Upload, Preview (merged), Profile, Result, Analyzing, screenshots, then optional motion.
