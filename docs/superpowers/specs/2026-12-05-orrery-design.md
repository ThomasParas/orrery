# Orrery: design spec

**Date:** 2026-12-05
**Status:** approved in brainstorming; awaiting spec review
**Live URL (planned):** `https://thomasparas.com/orrery/`

## 1. Summary

An explorable 3D orrery for the browser, drawn as a Victorian engraved celestial
atlas plate that has come to life. It opens on the present moment running in real
time. The visitor can type any date from 3000 BC to AD 3000 to see where the
planets stood, run time forward or backward at fixed speeds, zoom smoothly from the
whole system to a close-up of one planet, and click any body or constellation to
read about it and follow it.

It is a standalone full-page experience that favours desktop. thomasparas.com
links to it; it is not embedded in the arcade iframe stage.

## 2. Goals and non-goals

### Goals

- Planet positions are correct for the chosen date, to about 1 arcminute for the
  planets and the Moon.
- The engraved look holds at every zoom level: line weight stays constant on
  screen.
- Zooming feels effortless: one gesture covers the whole range, from the full
  system to a close-up that makes the instrument feel enormous.
- Two looks, parchment and night plate, follow the site's theme.

### Non-goals

- True scale. Distances and sizes are compressed the way a table orrery's are;
  directions and alignments stay true.
- A phone-optimised layout. Phones get a working, scaled-down page.
- Anything that needs a server. Hosting is static (Hostinger).
- Constellation figure artwork in version 1. It is phase 2.
- Spacecraft, exoplanets, the galaxy view, shareable links, and sound.

## 3. Decisions made in brainstorming

| Topic | Decision |
|---|---|
| Visual direction | Engraved celestial atlas: line work, hatching, hand-tinted wash |
| Subject | A celestial diagram with no machinery: planets on engraved orbit rings inside a graduated ecliptic ring |
| Ground | Parchment (ink on paper) and night plate (pale lines on dark), following the site theme, with a toggle inside the page |
| Colour | Hand-tinted watercolour wash under the lines (gouache-like on the night plate) |
| Bodies | Sun, 8 planets, Pluto, major moons, famous comets, Ceres/Pallas/Juno/Vesta, a stippled asteroid belt |
| Sky | A full celestial sphere that behaves like a skybox: camera-centred, rotates with the view, never approaches |
| Time control | Fixed speed presets in both directions, plus a Now button |
| Click a body | Info card, and the camera follows it. Stars and constellations: info card, and the camera turns to face them |
| Date range | 3000 BC to AD 3000 |
| Hosting | Its own full page at `/orrery/`, desktop first, linked from the site |
| Stack | Plain three.js + TypeScript + Vite, with a plain HTML/CSS interface |
| Times shown | Greenwich Mean Time |
| Comets | Shown only within each comet's reliable date window |

## 4. Architecture

Code is split into four parts. Each depends only on the parts listed above it.

```
src/
  sim/          pure TypeScript, no three.js, unit-tested
    clock.ts       simulated time as days since J2000, speed presets, reverse, Now mode
    calendar.ts    typed or displayed dates ⇄ day count; BC/AD; Julian before 1582-10-15
    ephemeris.ts   Astronomy Engine wrapper → heliocentric ecliptic-J2000 positions, in AU
    kepler.ts      orbital elements → position (comets, asteroids)
    moons.ts       circular inclined orbits for the minor moons
    bodies.ts      every body: kind, parent, data source, valid date window, tint, facts
    scale.ts       true distance → diagram distance; true radius → drawn radius
  sky/          star and constellation data, built at build time into compact JSON
  render/       three.js: scene, engraving materials, fixed-width lines, sky dome,
                labels, palettes, paper pass
  camera/       zoom, orbit, follow, fly-to, turn-to-face
  ui/           plain DOM: regulator, info card, catalogue, layers, theme, help
  main.ts       wires the parts together; owns the frame loop
scripts/        build-time data preparation, publish:site
data/           source catalogues and fixtures, each with its source cited
```

### Per-frame data flow

1. `clock.tick(realElapsedSeconds)` gives the current day count.
2. `sim` returns every visible body's true position (AU) and its spin orientation.
3. `scale` maps those to diagram positions and drawn sizes.
4. `render` updates mesh transforms and shader inputs.
5. `camera` updates the follow, glide or zoom.
6. The frame is drawn.

The interface changes only the clock (date, speed) and the selection. It never
changes the scene directly.

### Scale mapping

- **Planet distances:** compress each body's distance from the Sun with
  `d' = k·√d` and keep its direction exactly. Eccentric orbits keep their
  eccentric shape, and alignments stay true.
- **Moon distances:** each moon is scaled relative to its parent's *drawn* radius,
  so it always sits clear of the enlarged planet and keeps its true ordering.
- **Radii:** `R' = a·R^0.4`, clamped to a minimum. The Sun is drawn far smaller
  than true relative size.
- The constants are tuned in phase 1. The ecliptic ring sits outside Pluto's
  aphelion.
- Long-period comets can still reach past the ring: Hale–Bopp's aphelion is about
  370 AU. Their orbit lines are drawn to the ring's edge and fade out beyond it, so
  the widest view still frames the ring and not the comets.

## 5. Rendering: the engraved look

### Planet and moon material (custom shader)

- **Tone:** Lambert lighting from the Sun (at the origin), multiplied by a
  greyscale version of the body's surface texture. This is what shows Jupiter's
  bands and Mars's dark regions.
- **Form-following hatching:**
  - Layer 1 runs along the body's own latitude circles, computed from the body's
    own coordinates. No line geometry is needed.
  - Layer 2 cross-hatches the mid-darks.
  - Layer 3, or stippling, covers the night side.
  - Lines swell in width as the tone darkens.
- **Constant line spacing on screen:**
  - Line density is chosen per pixel in powers of two from the surface's on-screen
    rate of change (`fwidth`).
  - The shader blends between neighbouring densities, so spacing stays at a few
    pixels at any zoom.
  - Each finer set contains the coarser lines, so the blend cannot be seen.
- **Wash:**
  - The body's tint colour at low opacity.
  - Its strength and edges are varied by low-frequency noise fixed in screen and
    paper space.
  - It is offset by a pixel or two from the line work, like slightly misaligned
    hand colouring.
- **Palette inputs:** paper colour, ink colour, wash opacity, and a line-polarity
  switch:
  - On parchment, ink means dark: the lit side is bare paper.
  - On the night plate, lines mean light: the lit side carries dense pale lines.
  - Switching themes blends one palette into the other.

### Other elements

- **Sun:** an engraved disc with radiating straight rays. It always faces the
  camera.
- **Saturn's rings:** fine concentric lines, with the planet's shadow across them.
- **Lines:** orbits, the ecliptic ring (degree graduations and the 12 zodiac signs)
  and orbit tick marks.
  - They use `Line2` / `LineMaterial` at a fixed pixel width.
  - The width varies faintly along each line so it looks hand-cut.
- **Asteroid belt:** about 3,000 stipple points. Their positions are computed on
  the GPU from per-point orbital elements, with the day count as the only
  per-frame input.
- **Ground:** a background layer with paper grain and a vignette (parchment), or a
  dark ground with faint speckle (night).
- **Final pass:** paper grain over the whole image, so it all reads as one sheet.
- **Sky dome:**
  - A camera-centred sphere, drawn first, that never writes depth.
  - Stars are drawn as chart symbols, sized by magnitude, with rays on the
    brightest.
  - Constellation lines are fine dashed lines.
  - The catalogue's equatorial coordinates are rotated by the obliquity (23.44°)
    into the ecliptic frame, so planets line up with the right stars.
- **Determinism:** every noise source uses a fixed seed, so screenshot tests are
  repeatable.

## 6. Simulation and data

### Clock

- Simulated time is a double: days since J2000. Astronomy Engine accepts this
  directly, and `Date` objects are made only for display.
- **Speed presets**, in days per real second, each also available backwards:

  | Preset | 1 hr | 1 day | 1 wk | 1 mo | 1 yr | 10 yr |
  |---|---|---|---|---|---|---|
  | Days per second | 1/24 | 1 | 7 | 30.44 | 365.25 | 3652.5 |

- **Pause** is speed 0.
- **Now mode** reads the computer's clock every frame instead of accumulating
  time, so it never drifts. Picking any preset leaves Now mode.
- **Bounds:** reaching 3000 BC or AD 3000 pauses the clock and shows a short
  message.
- **Fast bodies:** anything that orbits in fewer than about four frames at the
  current speed fades to a faint ring. Spin freezes under the same rule. This
  prevents the wagon-wheel effect.

### Calendar

- Dates use the Julian calendar before 1582-10-15 and the Gregorian from then on.
- Years follow the historians' convention, with no year 0: 1 BC is followed by AD 1.
- **Accepted input:** `44 BC`, `1066-10-14`, `14 Oct 1066`, `October 14, 1066`,
  and years alone (`1859`).
- **Display:** *"the 14th of October, 1066 · 21:30 GMT"*.

### Position sources

| Bodies | Source | Accuracy |
|---|---|---|
| Sun, 8 planets, Pluto | Astronomy Engine `HelioVector`, rotated EQJ→ECL | about 1′ |
| Moon | `GeoMoon` added to Earth's position | high |
| Io, Europa, Ganymede, Callisto | `JupiterMoons` | high |
| Spin axes and rotation | `RotationAxis` | high |
| Ceres, Pallas, Juno, Vesta | JPL Small-Body Database elements → `kepler.ts` | good for centuries |
| Comets (Halley, Encke, Hale–Bopp, Swift–Tuttle, Tempel–Tuttle) | JPL SBDB elements → `kepler.ts`; hidden outside each comet's set date window, with a note | rough |
| Phobos, Deimos, Titan, Rhea, Iapetus, Triton, Titania, Oberon, Charon | Circular inclined orbits with real periods and inclinations | approximate |
| Asteroid belt | Random elements, a 2.1–3.3 AU, on the GPU | decorative |

### Sky data

The build script `scripts/build-sky.mjs` writes `public/data/stars.json` and
`public/data/constellations.json` from:

- **Stars:** Yale Bright Star Catalogue, 5th edition, about 9,100 stars down to
  magnitude 6.5. Free to use.
- **Proper names:** the IAU WGSN star-name list.
- **Constellation lines and names:** d3-celestial data, BSD-3.

### Facts and copy

- `bodies.ts` holds each body's radius, orbital and rotation periods, discoverer
  and year, and a one-to-two-sentence description in period voice.
- Every number cites its source in `DATA-SOURCES.md`.
- The descriptions are written for this project. Thomas reviews them before launch.

### Credits

An "About this instrument" panel credits:

- Solar System Scope textures (CC BY 4.0)
- Astronomy Engine (MIT)
- the Yale Bright Star Catalogue
- the IAU WGSN
- d3-celestial
- JPL

## 7. Interface and camera

### Layout (desktop)

The canvas fills the window. The interface is styled as plate furniture: thin ruled
borders, Old Standard TT for text, Cinzel for capitals.

- **Title cartouche (top left):** *"An Orrery, or a View of the Heavens"*, with a
  link back to thomasparas.com.
- **Time regulator (bottom):**
  - The date in period style. Click it to type a date.
  - A **Now** button.
  - The speed presets: `◀◀ 10 yr · 1 yr · 1 mo · 1 wk · 1 day · 1 hr · ▮▮ · 1 hr · 1 day · 1 wk · 1 mo · 1 yr · 10 yr ▶▶`.
  - The current rate spelled out, for example *"one month per second, backwards"*.
- **Info card (right, when something is selected):**
  - Name and description.
  - Distance from the Sun and from Earth on the current date, in miles and in AU.
  - Orbital period and the discovery line.
  - The constellation the body lies in as seen from Earth (Astronomy Engine
    `Constellation`).
  - **Follow** and **Release** buttons.
  - For a star or constellation: magnitude, its constellation, a short note, and
    which planets are currently in front of it as seen from Earth.
- **Top right:**
  - Theme toggle: *Praise the Sun* goes to parchment, *Hail the Moon* goes to the
    night plate.
  - **Layers:** orbits, labels, constellation lines, comets, asteroid belt.
  - **Catalogue:** a drawer listing every body by group.
  - Help.
  - Fullscreen.

### Camera

- **Orbit:** drag orbits the current centre, which is the Sun by default.
- **Zoom:** scroll or pinch zooms toward the centre by a fixed percentage per
  step.
  - The nearest distance is set by the target's drawn radius.
  - The farthest distance frames the whole ecliptic ring.
- **Field of view:** widens from about 35° in the wide view to about 55° up close,
  so close views feel monumental.
- **Clicking a body:**
  - It is picked as the nearest body within a fixed radius of about 20 px around
    the click, so tiny moons can be clicked.
  - The camera glides to it, then follows it with time-step-independent damping.
- **Clicking a star or constellation:** the camera turns to face it and its card
  opens.
- **Back to the overview:** **Esc** and the **Whole instrument** button fly back
  and release the follow.
- **Keys:** space pauses or resumes; `[` and `]` step the speed down or up; `H`
  goes home; arrow keys orbit. Each one calls `preventDefault`, so the page does
  not scroll.

### Labels

- Labels are HTML text placed each frame over the bodies' screen positions.
- They fade by zoom and importance: the wide view shows only planets.
- Overlaps resolve greedily by priority.

### State and persistence

- `localStorage` keeps the theme and the layer toggles only.
- The orrery always opens on the present moment, running in real time.
- The initial theme comes from the site's `localStorage.theme`:
  - not set: night plate (the site's default is dark)
  - `"light"`: parchment
  - The page's own toggle writes back to the same key, so the site and the orrery
    stay in step.

### Accessibility and motion

- Every control is a real `<button>` or `<input>`, with hover, focus-visible and
  active states.
- `prefers-reduced-motion`: camera glides become cuts. The clock still runs,
  because the visitor controls it.

### Phones

The same interface, scaled down, with touch drag and pinch. A dismissible note
says the orrery is best on a larger screen.

## 8. Errors and edge cases

- **No WebGL2:** show an engraved-style message plate saying the orrery needs a
  WebGL-capable browser. The page does not fail silently.
- **Invalid typed date:** the field shows the accepted formats and keeps the
  current date.
- **A date out of range:** clamp it to the bound and say so.
- **A comet outside its window:** it is hidden. Its catalogue entry says
  "not shown before 1700 / after 2100" (or that comet's own window), and selecting
  it explains why.
- **A followed body leaves view or becomes hidden** (a comet leaving its window,
  say): release the follow and keep the card open with the note.
- **Tab hidden:** cap the frame delta, so returning to the tab does not jump years
  at high speeds. Now mode simply re-reads the clock.
- **Context loss:** rebuild GPU resources on `webglcontextrestored`.

## 9. Publishing and site integration

- **Repo:** `~/Documents/orrery`, its own git repository.
- **Toolchain:** Node 24, Vite, TypeScript strict, `three`, `astronomy-engine`,
  `@fontsource/old-standard-tt`, `@fontsource/cinzel`.
- **Build:** Vite `base: '/orrery/'`. The page makes no requests to other sites.
- **`npm run publish:site`**, adapted from analog-math-tools `scripts/publish.mjs`:
  - typecheck, unit tests, browser tests, size budgets, build
  - copy `dist/` into `../personal-website/public/orrery/`
  - check the site's `.gitignore` lines
  - pad same-size HTML files so the size-comparing deploy does not skip them
  - It never deploys. Thomas runs `npm run deploy` in the site.
- **`index.html`:** title, description, canonical URL, Open Graph tags and a social
  preview image, as `/calculators/` has.
- **Budget:** under about 3 MB on first load.
  - Planet textures: 1K greyscale WebP, since colour comes from the wash.
  - Star data: about 150 KB.
- **Site card:** added at launch, following the site CLAUDE.md "New project card"
  workflow:
  - copy approval
  - engraved card art
  - both pages
  - overflow checks at 1280px and 375px
  - The site link needs `data-astro-reload`. `AppCard` adds it only for
    `/calculators/` and `/games/`, so `/orrery/` must be added to that check.

## 10. Testing

- **Unit tests (Vitest), with no network access:**
  - `calendar`: round trips across the range; the October 1582 changeover; BC
    years and the missing year 0; each accepted input format; invalid input.
  - `clock`: every preset in both directions; pause; bounds; Now mode; the
    frame-delta cap.
  - `ephemeris`: planets checked against saved JPL Horizons fixtures for about 6
    dates between 3000 BC and AD 3000, within 0.01°.
  - `kepler`: Halley near its 1986 perihelion and Vesta, against Horizons
    fixtures.
  - `scale`: direction is preserved, order is preserved, moons clear their parent.
- **Browser tests (Playwright):**
  - The page loads with no console errors, and the canvas is not blank.
  - Typing a date updates the display and the positions.
  - Speed buttons and the theme toggle work.
  - Clicking a planet opens its card.
- **Visual regression:** screenshots of a fixed scene (pinned date, camera,
  viewport and seed), in both themes, compared against approved baselines.
- **Performance:** 60 fps on a typical laptop at 10 yr/s with every layer on,
  measured in the browser.

The Horizons fixtures are fetched once from NASA's free public API and committed.
Tests never call it.

## 11. Phases

1. **Phase 0, engraving test (checkpoint):**
   - One hatched, washed sphere lit by a point Sun.
   - Zoomable from far to near, in both themes.
   - **Thomas approves the look before phase 1 starts.**
2. **Phase 1, version 1:** everything in this spec except constellation figures.
   It ends with the site card, published but not deployed until Thomas asks.
3. **Phase 2, constellation figures:**
   - Public-domain artwork from *Urania's Mirror* (c. 1825) and Bode's
     *Uranographia* (1801), registered to real star positions.
   - Lines and star symbols remain wherever no artwork exists.

## 12. References

- Astronomy Engine: https://github.com/cosinekitty/astronomy (MIT)
- Astro.Observer Orrery, for ideas only (AGPL, do not copy code):
  https://github.com/giancarloerra/Astro.Observer-Orrery
- jsOrrery: https://mgvez.github.io/jsorrery/
- Solar System Scope textures: https://www.solarsystemscope.com/textures/ (CC BY 4.0)
- Yale Bright Star Catalogue (5th edition), the IAU WGSN star names, and d3-celestial
  (https://github.com/ofrohn/d3-celestial)
- JPL Horizons and the Small-Body Database
- *Urania's Mirror*: https://publicdomainreview.org/collection/uranias-mirror-or-a-view-of-the-heavens
- Precedent in Thomas's own projects: `~/Documents/analog-math-tools` (the
  `/calculators/` build and publish pipeline)
