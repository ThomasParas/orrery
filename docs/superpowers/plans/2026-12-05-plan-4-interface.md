# Plan 4: Interface Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The plate furniture around the scene: the time regulator, the info card,
the catalogue drawer, layers, help, labels, the phone note, error plates, the
"About this instrument" credits, and persistence. After this plan the orrery is a
complete v1 demo (publishing is Plan 5).

**Architecture:** plain DOM in `src/ui/`, no framework. Each module exports a
`mount…(root, deps)` function that builds its own elements with DOM calls (never
`innerHTML`), subscribes to what it needs, and returns `{ update(frame) }` if it must
change every frame. The UI changes only the clock (date, speed) and the selection
(spec §4). Pure helpers (formatting, selection model, label layout, layer settings)
live beside them and are unit-tested.

**Tech Stack:** TypeScript strict, Vitest (node environment; DOM modules are checked
in the browser, not in Vitest), CSS in `src/style.css` using the existing
`--plate-paper` / `--plate-ink` custom properties, Old Standard TT and Cinzel.

**Spec:** §7 (layout, labels, state, accessibility, phones), §8 (errors), §6 (credits).

**Conventions:**

- Every control is a real `<button>` or `<input>` with hover, focus-visible and
  active states. Animate only `transform` and `opacity`; never `transition: all`.
  Durations go to 0 under `prefers-reduced-motion`.
- Theme labels stay as Phase 0 built them: "Praise the Sun" (→ parchment),
  "Hail the Moon" (→ night).
- Keyboard handlers ignore events whose target is an `input`/`textarea`, and call
  `preventDefault` for the keys they handle.
- All period-voice copy written here is a draft: keep it in `src/ui/copy.ts` with
  `export const COPY_STATUS = 'draft, awaiting review'`, so Thomas can review it in
  one file.
- Never write the five characters e,x,e,c,( consecutively in any file.
- `npm run typecheck && npm test` before every commit; message ends with
  `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Local commits only.
- Browser checks at 1280×800 with no console errors; screenshot each feature to
  `docs/review/plan-4/`. Dev server: `npm run dev -- --port 5180 --strictPort`, or
  `CHOKIDAR_USEPOLLING=1 npx vite --port 5180 --strictPort` if the watcher crashes.

**Inputs from Plans 2–3 (read their code first):** `Clock` (`src/sim/clock.ts`),
`computeSystem` / `SystemState`, `BODIES` / `bodyById`, `parseDate` / `formatDate` /
`calendarFromUt` / `utFromCalendar`, `constellationOf`, the solar-system views
(`src/render/solar-system.ts`), the rig (`src/camera/rig.ts`: `flyTo`, `home`, `face`,
`follow`, `onSelect`), the sky (`src/render/sky.ts`: star and line layers), orbits,
belt, and `main.ts`'s frame loop.

---

## File structure

| File | Responsibility |
|---|---|
| `src/ui/copy.ts` | All interface copy (draft) |
| `src/ui/format.ts` | Pure: distances in miles and AU, periods, discovery line (tested) |
| `src/ui/selection.ts` | Pure: the selection model and follow state machine (tested) |
| `src/ui/layers.ts` | Pure: layer settings, load/save to localStorage (tested) |
| `src/ui/label-layout.ts` | Pure: greedy overlap removal by priority (tested) |
| `src/ui/regulator.ts` | Time regulator: date, typed date, Now, presets, rate text |
| `src/ui/card.ts` | Info card for bodies and stars/constellations |
| `src/ui/catalogue.ts` | Drawer listing every body by group |
| `src/ui/menu.ts` | Top-right: theme toggle (moved), Layers, Catalogue, Help, Fullscreen, About |
| `src/ui/labels.ts` | HTML labels over bodies each frame |
| `src/ui/plates.ts` | Error plates, the phone note, the About panel |
| `src/ui/keys.ts` | Global keys: space, `[`, `]`, `N` (Now), `C` (catalogue), `?` (help) |
| `src/style.css` | Plate-furniture styles |
| `src/main.ts` | Mount everything, pass the frame state |

---

### Task 1: Pure helpers

**Files:** Create `src/ui/copy.ts`, `src/ui/format.ts` (+ test), `src/ui/selection.ts`
(+ test), `src/ui/layers.ts` (+ test), `src/ui/label-layout.ts` (+ test).

- [ ] **format.ts** — TDD:
  - `formatDistance(au)` → `"93.0 million miles (0.995 AU)"`; under 0.01 AU use
    thousands of miles (`"238,900 miles (0.00257 AU)"`); over 1,000 million miles use
    billions (`"2.79 billion miles (30.07 AU)"`). 1 AU = 92,955,807.3 miles.
  - `formatPeriod(days)` → under 2 days `"7.6 hours"`; under 400 days
    `"87.97 days"`; else `"11.86 years"` (Julian years of 365.25 days).
  - `discoveryLine(info)` → `"Known since antiquity"` when `discovered` is null, else
    `"Discovered by William Herschel, 1781"`.
  - `groupOf(info)` → `'The Sun' | 'The Planets' | 'Dwarf Planets' | 'Moons' | 'The Minor Planets' | 'Comets'`.
- [ ] **selection.ts** — a tiny state machine (TDD):
  `type Selection = { kind: 'none' } | { kind: 'body'; id: string; following: boolean } | { kind: 'star'; hr: number } | { kind: 'constellation'; id: string }`.
  Functions: `select(sel, target)`, `follow(sel)`, `release(sel)`,
  `onBodyHidden(sel, id)` (releases the follow but keeps the card, spec §8),
  `clear()`. Tests cover each transition and that hiding a non-selected body changes
  nothing.
- [ ] **layers.ts** — `type Layers = { orbits; labels; constellations; comets; belt }`
  all booleans, default all `true`. `loadLayers(storage)` tolerates missing or corrupt
  JSON under key `orrery.layers` (returns defaults); `saveLayers(storage, layers)`.
  Tests with a fake storage object.
- [ ] **label-layout.ts** — `layoutLabels(items: {id, x, y, width, height, priority, visible}[]) → Set<id>`:
  sort by priority descending, keep a label if its rect (anchored at x+8, y−height/2)
  overlaps no kept rect; skip invisible ones. Tests: priority wins an overlap; disjoint
  labels all kept; deterministic order on ties by id.
- [ ] Commit "UI helpers: formatting, selection, layers, label layout".

---

### Task 2: Time regulator

**Files:** Create `src/ui/regulator.ts`; modify `src/style.css`, `src/main.ts`,
`index.html` (remove the Phase 0 hint line).

Layout (spec §7), a plate-furniture bar centred at the bottom:

```
[ the 5th of December, 2026 · 21:30 GMT ]  [Now]
◀◀ 10 yr · 1 yr · 1 mo · 1 wk · 1 day · 1 hr · ▮▮ · 1 hr · 1 day · 1 wk · 1 mo · 1 yr · 10 yr ▶▶
            the present moment, in real time
```

- The date is a `<button>`; clicking (or Enter on it) swaps in an `<input>` prefilled
  with the formatted date, selected. Enter → `parseDate`; ok → `clock.jumpTo(utFromCalendar(date))`;
  error → show the parser's message in a small line under the field (`role="status"`)
  and keep the input open with the current date intact; Escape or blur cancels.
- Out-of-range (`parseDate` returns the range message): spec §8 says clamp and say so:
  for a parsed year beyond the bounds, jump to the nearest bound and show
  "The orrery runs from 3000 BC to AD 3000; showing the nearest date it can."
- Thirteen speed buttons (`aria-pressed` on the active one; Now mode presses none and
  Now is pressed). Backward presets use index −1…−6, pause 0, forward +1…+6.
- `Now` → `clock.goNow(Date.now())`.
- The rate line shows `clock.describe()`; when `clock.stoppedAt` is set, append
  ", stopped at the edge of the orrery's range".
- `update()` each frame refreshes the date text only when the displayed minute
  changes (avoid layout every frame) and the pressed state when the speed changes.
- Keys (in `keys.ts`): space toggles pause/resume (remember the last non-zero index;
  from Now mode, space pauses), `[`/`]` → `clock.step(−1 / +1)`, `N` → Now.
- [ ] Browser: type each format from the calendar tests (`14 Oct 1066`, `44 BC`, …),
  an invalid date, and an out-of-range date; run every preset both ways; check the
  rate text. Screenshot the regulator in both themes. Commit "Time regulator".

---

### Task 3: Selection, info card, follow

**Files:** Create `src/ui/card.ts`; modify `main.ts` (route the rig's `onSelect`
through `selection.ts`).

- Right-hand card (max width 340 px, plate border, scrollable if tall):
  - Name (Cinzel), group line (italic), description (the body's draft copy).
  - "From the Sun: …" and "From the Earth: …" using `formatDistance` on the current
    frame's positions (update at most 4×/s).
  - "Year: …" (`formatPeriod(orbitalPeriodDays)`, labelled "Goes round its planet in …"
    for moons), "Day: …" (rotation; "turns backwards" when negative), discovery line.
  - "Seen from Earth, it lies in <constellation>" via `constellationOf(body − earth)`
    (skip for the Earth itself; for the Sun use the Sun's direction).
  - Buttons **Follow** / **Release** (one visible at a time), and **Close**.
  - Hidden comet: the card shows `hiddenReason` instead of the distances.
- Selecting a body glides to it and follows (`rig.flyTo` then follow); **Release** keeps
  the card but frees the camera; **Escape** / `H` / **Whole instrument** close the card
  and go home.
- If a followed body becomes hidden (comet leaving its window): `onBodyHidden` →
  release, keep the card with the reason (spec §8).
- Stars and constellations: extend picking so a click that finds no body within
  20 px tests the sky. Project star positions near the click (only stars brighter than
  mag 4.5, to keep it cheap: precompute their unit vectors) and pick within 12 px;
  else, pick the constellation whose line segment is within 8 px. The card shows: for a
  star its proper name or "HR n", magnitude, its constellation (from
  `constellationOf` of the star's direction), and "In front of it from Earth: …"
  listing any planet within 15° of that direction now (or "No planet stands before it
  tonight."); for a constellation its name and the planets currently within it.
  Selecting a star calls `rig.face(direction)`.
- [ ] Browser: click each planet type, a moon, a comet (`?date=1986-02-09`), a hidden
  comet via the catalogue (Task 4), a star (Sirius), a constellation line. Screenshot
  three cards. Commit "Info card and selection".

---

### Task 4: Catalogue drawer, menu, layers, help, fullscreen

**Files:** Create `src/ui/catalogue.ts`, `src/ui/menu.ts`; modify `main.ts`, `index.html`.

- **Menu** (top right, a row of plate buttons): the theme toggle (move the Phase 0
  button here, behaviour unchanged), **Layers**, **Catalogue**, **Help**, **Fullscreen**
  (`requestFullscreen` on `document.documentElement`; label toggles to "Leave
  fullscreen"; hide the button if the API is missing), and **Whole instrument** (home).
- **Layers** popover: five checkboxes (`<input type="checkbox">` with labels) for
  orbits, labels, constellation lines, comets, asteroid belt; changes apply at once
  (set `.visible` on the render objects; comets hides comet bodies and their orbits)
  and persist with `saveLayers`.
- **Catalogue** drawer (left side, slides in with `transform`): sections by
  `groupOf`, each body a button; hidden comets show the window note in small italics
  ("not shown before … / after …") and selecting one opens its card with the reason.
  `C` toggles the drawer; Escape closes it first if open.
- **Help** panel: the controls in plain words (drag, scroll, click, keys), from `copy.ts`.
- **About this instrument** panel (link from Help and the cartouche): the credits from
  spec §6 — Solar System Scope textures (CC BY 4.0), Astronomy Engine (MIT), the Yale
  Bright Star Catalogue, the IAU WGSN, d3-celestial (BSD-3), JPL — each with a link, and
  a link back to thomasparas.com. All copy in `copy.ts`.
- Popovers close on outside click and Escape, return focus to their button, and trap
  nothing (they are non-modal).
- [ ] Browser: every button by mouse and keyboard (Tab order sensible, focus ring
  visible), each layer toggle, the catalogue in both themes. Commit "Menu, layers,
  catalogue, help and credits".

---

### Task 5: Labels

**Files:** Create `src/ui/labels.ts`; modify `main.ts`.

- One absolutely positioned `<span>` per body in a `pointer-events: none` layer;
  position with `transform: translate(...)` (never top/left) from the projected
  position; hidden when behind the camera or the body is hidden.
- Importance: Sun and planets 3, dwarf/minor/comets 2, moons 1. Visibility by the
  body's projected radius and distance: the wide view (camera distance > 60) shows only
  priority 3; moons appear when their parent's projected radius exceeds 12 px;
  the selected body's label always shows (priority 10).
- Fade with `opacity` (CSS transition 200 ms, 0 under reduced motion) when a label
  enters or leaves the kept set from `layoutLabels`.
- Labels layer toggle hides them all.
- Italic Old Standard TT, 13 px, ink colour, small-caps for planets.
- [ ] Browser: wide view shows planets only and no overlaps; zoom into Jupiter, its
  moons appear; zoom into Earth, the Moon appears. Measure that `labels.update` costs
  under 1 ms per frame. Commit "Labels with priority and overlap removal".

---

### Task 6: Persistence, errors, phones, polish

**Files:** Create `src/ui/plates.ts`, `src/ui/keys.ts` (if not yet split out); modify
`main.ts`, `src/style.css`.

- **State** (spec §7): only the theme (Phase 0, key `theme`) and the layers persist.
  The orrery always opens on Now in real time unless `?date=` is given.
- **Error plates** (spec §8), engraved style (double ruled border, centred, Old
  Standard TT):
  - No WebGL2: keep the Phase 0 message but render it as the plate.
  - Star data failed to load: a small dismissible note "The star charts could not be
    fetched; the planets are unaffected." (the sky stays empty).
  - Texture failures: silent fallback to procedural tone (already in Plan 3), no plate.
  - `webglcontextlost`: `preventDefault()`, show "The engraving was interrupted;
    restoring…", and on `webglcontextrestored` reload the page state by calling
    `location.reload()` (simplest correct rebuild; log as a decision).
- **Phones** (spec §7 Phones): when `matchMedia('(pointer: coarse) and (max-width: 820px)')`
  matches, show a dismissible note "This orrery is best seen on a larger screen." once
  per visit (sessionStorage); the regulator compresses to two rows (date + Now; the
  presets scroll horizontally); the card becomes a bottom sheet. Touch: OrbitControls
  already handles drag and pinch; make sure tap-to-select works (`pointerup` with small
  movement).
- **Tab hidden:** the clock already caps the frame delta; also pause rendering when
  `document.hidden` (resume on `visibilitychange`), without touching the clock state.
- **Title cartouche:** "An Orrery, or a View of the Heavens", with a link back to
  thomasparas.com (`https://thomasparas.com/`), replacing the Phase 0 "engraving test"
  subtitle.
- [ ] Browser: 1280×800 and 375×812 (mobile preset) in both themes; force a context
  loss from the console
  (`renderer.getContext().getExtension('WEBGL_lose_context').loseContext()` via the
  DEV `window.__orrery`), and block `stars.json` (rename temporarily) to see the note.
  Screenshots: `full-parchment.png`, `full-night.png`, `phone-night.png`,
  `card-jupiter.png`, `catalogue.png`. Commit "Persistence, error plates, phone layout".

---

### Task 7: End-to-end check

- [ ] `npm run build` succeeds; `npx vite preview --port 5181` serves `dist/`, and the
  page works there (base path `/orrery/`). Record `du -sh dist` and the first-load
  transfer (Network panel) against the spec's ~3 MB budget in `docs/DECISIONS.md`.
- [ ] Performance at 10 yr/s with every layer on: average frame time over 5 s, logged.
- [ ] Walk the spec §7 list item by item and note anything not done in
  `docs/OVERNIGHT-REPORT.md` under "What doesn't work yet".
- [ ] Commit "Plan 4 complete: end-to-end check".
