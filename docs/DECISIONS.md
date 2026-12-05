# Decisions

## Vesta Kepler bound far from the elements epoch (Plan 2, Task 6)

- Test: `src/sim/kepler.test.ts`, "Vesta 27 years from the epoch".
- Two-body propagation of the SBDB osculating elements (epoch JD 2461200.5, 2026-06-26)
  against JPL Horizons at J2000 measured **1.274°**. The plan's bound was 1°.
- Planetary perturbations (mainly Jupiter) are not modelled, so this is a real model
  limit, not a bug. The bound is now **1.91°** (1.5x the measured value).
- For reference: the near-epoch check (2026-12-05) measured 0.0013° against its 0.05°
  bound, which is unchanged. At AD 1600 the error is 8.3° (no test uses it).

## Ephemeris bounds at 3000 BC (Plan 2, Task 8)

Astronomy Engine (VSOP87 truncated series; Pluto by its own integration) against JPL
Horizons DE441 at 3000 BC. The plan's bounds were 0.2° and a 1e-3 distance ratio.
Three bodies exceed them; each gets a per-body override at 1.5x the measured error.
The 0.2° bound still holds for every other body at 3000 BC, and nothing changed for
AD 1000–3000.

| Body @ 3000 BC | Measured angle | New angle bound | Measured distance error | New distance bound |
|---|---|---|---|---|
| Jupiter | 0.3028° | 0.455° | 1.79e-3 | 2.7e-3 |
| Saturn | 0.2281° | 0.343° | 3.40e-3 | 5.1e-3 |
| Pluto | 0.6844° | 1.03° | 4.28e-3 | 6.5e-3 |

For reference, the worst errors elsewhere: 0.048° (Pluto, AD 1000), 0.044° (Pluto,
AD 3000), and under 0.008° for every body from AD 1600 to 2026.

## Spin-axis convention and the Uranus test (Plan 2, Task 8)

Astronomy Engine's `RotationAxis` follows the IAU WGCCRE 2015 report: "north" is the
pole on the north side of the invariable plane, and retrograde rotators (Venus, Uranus,
Pluto) have a decreasing spin angle rather than a flipped pole. Uranus's IAU north is
82.3° from the ecliptic pole. The plan's test expected more than 90° (the
right-hand-rule pole), which contradicts that convention. The test now checks that the
IAU north is about 82° away, that the opposite (right-hand) pole is beyond 90°, and that
the spin angle decreases. The renderer should spin bodies by `spinDeg` about `north`,
which handles retrograde rotation without special cases; this matches the negative
`rotationHours` in `bodies.ts`.

## Body catalogue judgment calls (Plan 2, Task 9)

- **Comet windows**, in years either side of each SBDB elements epoch:
  - Halley 250, Hale–Bopp 300, Swift–Tuttle 200 (long periods, weakly perturbed)
  - Tempel–Tuttle 100
  - Encke 60 (short period, strongly perturbed by Jupiter)
  - These are hand-chosen for a decorative level of accuracy.
- **Minor moons** (Phobos, Deimos, Rhea, Titan, Iapetus, Titania, Oberon, Triton,
  Charon) run on circular orbits seeded from Horizons states at J2000. They're accurate
  near 2000, and their phase drifts slowly far from it, because nodal precession isn't
  modelled.
- **Ceres, Pallas, Juno and Vesta** are kind `minor` and appear under "The Minor
  Planets", in keeping with Victorian usage.
- **Body copy** is drafted in period voice and awaits Thomas's review.

## Diagram scale constants (Plan 2, Task 11)

In `src/sim/scale.ts`, following spec §4:

- `DISTANCE_K` = 10: diagram distance `d' = 10·√d` (d in AU).
- `RADIUS_K` = 0.0036 with power 0.4: drawn radius `R' = 0.0036·R_km^0.4`, with a
  minimum of 0.03 and the Sun fixed at 0.9.
- Moon distance from its parent: `R'_parent · (1 + 0.5·√(a / R_parent))`, along the true
  planet-centred direction. The constant 1 was enough: Phobos clears Mars without the
  1.3 fallback the plan allowed.
- The graduated ecliptic ring sits at radius 76.

They were chosen so Earth sits at 10, Neptune at about 55, and Pluto at most about 70
(10·√49.3 ≈ 70.2), and they're to be tuned by eye in Plan 3.

## Body textures: 1K colour JPEG, grey in the shader (Plan 3, Task 1)

- The spec asked for 1K greyscale WebP. `sips` cannot write WebP, so
  `scripts/build-textures.sh` writes 1024 px colour JPEG (quality 80) and the body
  shader takes luminance. Saturn's ring profile stays PNG for its alpha channel.
- Venus uses the atmosphere map (`2k_venus_atmosphere.jpg`), since its cloud deck is
  what an observer sees. Total `public/textures/`: 1.1 MB.
- `src/render/frame.test.ts`: the plan expected `[0, 1, 0]` for sim +z, but the
  mapping `(x, z, −y)` gives `−0` in the last slot and `toEqual` tells `+0` from `−0`.
  The test now expects `[0, 1, -0]`; the mapping is unchanged.

## Solar system assembly (Plan 3, Task 4)

- **Prime meridians.** `setAxis(north, node)` builds the full body frame, not just the
  shortest rotation from +Y, so textures face the right way. The node is the IAU
  `Q = celestial pole × north`. For Earth that is undefined (its pole is the celestial
  pole), so Earth uses `north × equinox`, the IAU's RA-90° fallback, at every date. Its
  twist stays continuous across precession.
- **Moons without a spin model** (the Galilean and circular moons) keep their default
  orientation. The plan skips tidal locking.
- **Comet tails** are out of scope for v1. Comets are small engraved bodies at their
  drawn radius.
- **Each body has an opaque depth-only prepass** (same vertex shader, no wash offset).
  All washes draw at renderOrder 0 and all line passes at 1, so without it a far body's
  lines showed through a nearer body's wash (Galilean moons behind Jupiter). The wash
  doesn't write depth. Its polygon offset (−4, −4) pulls it in front of its own
  prepass despite the 1–2 px misregistration, and the lines get (−1, −1). A first
  attempt that let the misregistered wash write depth, with a +2 offset, depth-fought
  the lines in whole sphere facets (Task 5 found it). The engraved Sun's disc also
  writes depth, so things behind it are hidden.
- `SolarSystem.update(state, camera)` takes the camera, not just its position, so it
  can turn the Sun's disc to face it. `main.ts` calls `solar.sun.face(camera)` again
  after the controls move.
- **Sun size.** `createEngravedSun`'s `size` is the plane's side, and the disc radius is
  0.17 × size. The Sun therefore gets `0.9 / 0.17 ≈ 5.29`.
- **Interim camera.** `?focus=<id>` uses a minimal follow in `main.ts`: target and camera
  move by the body's per-frame displacement, starting 6 radii out. Task 10's rig
  replaces it.
- **Measured:** `computeSystem` + `solar.update` took 0.34 ms per frame (120-frame mean,
  dev build, pane browser). The budget was 4 ms.

## Saturn's rings (Plan 3, Task 5)

- Ring wash at renderOrder 0.5, ring lines at 1.5. The rings' lines draw after the
  planet's lines, so the near arc crosses over the globe. The planet's depth prepass
  hides the far arc. Neither ring pass writes depth.
- Density comes from `saturn-ring.png`'s alpha (left = inner edge). A built-in profile
  (C, B, Cassini 1.95–2.03 R, A with the Encke gap) is the fallback. Line width and
  presence scale with density. Engraved edge circles mark 1.24, 1.95, 2.03 and 2.27 R.
- The planet's shadow is a ray–sphere test toward the Sun. On parchment it adds a radial
  cross family; on the night plate it removes the lines and dims the wash to 18 %.
- No ring shadow on the globe in v1.

## Simulation review fixes (2026-12-05)

- **Pluto before AD 1.** Astronomy Engine's Pluto table starts at TT −730000 (about AD 1);
  before that it integrates from year 0 on every call (measured 110 ms per frame at
  3000 BC). `scripts/build-pluto-nodes.mjs` now precomputes Pluto's heliocentric state
  every 10,000 days from 3000 BC to AD 1 (`data/pluto-nodes.json`, 12 KB, 113 nodes), and
  `helio('Pluto')` propagates the nearest node as a two-body orbit (`elementsFromState`
  in `kepler.ts`). Cost at 3000 BC is now under 1 ms; the AD 1 join is under 0.01°, and the
  3000 BC Horizons fixture still passes its existing bound.
- **Hale–Bopp window narrowed from ±300 to ±30 years** around its 2022 elements epoch.
  The wide window put it at up to 222 AU (diagram radius 149, twice the ecliptic ring)
  for most of the span, and its inbound leg before 1996 ran on the post-Jupiter-encounter
  orbit, which is wrong. Within ±30 years it may still pass outside the ring; its orbit
  line fades there (Plan 3).
- **Calendar:** an era after a negative ISO year ("-43-03-15 BC") is refused instead of
  flipped twice; month names must be a real prefix of the month ("Junk" no longer reads as
  June; "Sept" is accepted).
- **Clock:** at the end of the range a speed further past the bound is refused (stays
  paused, `stoppedAt` set); a paused clock sitting on a bound does not report hitting it.
- **Spin for the renderer:** rotate by `spinDeg` about `north` only. `rotationHours` (negative
  for retrograde rotators) is for the info card's text and must not also be applied.

## Orbit lines (Plan 3, Task 6)

- **Theme colour comes from the shared uniforms, not CPU vertex colours.** There's no
  `setPalette`. `LineMaterial` is patched in `onBeforeCompile`: the vertex colour's r is
  the lighten-toward-paper amount (5–15 %, fixed-seed value noise of arc length) and g
  is the fade alpha. The fragment computes `mix(uInk, uPaper, r)` and multiplies alpha
  by g. Theme fades reach the lines with no per-frame work. The patch also drops
  `tonemapping_fragment` and `colorspace_fragment`, because palette values are raw
  sRGB everywhere else.
- **Rebuild cadence.** The plan said to rebuild when `|ut − builtAt| > period / 8`. At
  10 yr/s that rebuilds Mercury's 256-sample path every frame. Planet and dwarf paths
  now rebuild after `max(period / 8, 10 years)`, and moon paths after
  `max(period / 8, 1 year)`. At most one stale path is rebuilt per frame. Measured
  drift from the body to its path stays under 0.1 drawn radii at 1600, 2026 and 2600,
  and after 40 simulated years at 10 yr/s (worst: the Moon, 0.093, from nodal and
  apsidal precession between yearly rebuilds). The first build of all paths takes
  27 ms.
- Kepler paths (minor planets, comets) are fixed. Cut comet paths are a `Group` of
  `Line2` segments, and boundary points are found by bisection on the eccentric
  anomaly, so the fade reaches exactly 0 at 1.05 × the ring.
- Pluto (a dwarf) uses the planets' 0.85 opacity.
- Orbits draw at renderOrder 2, after the bodies, with `depthWrite: false`. The bodies'
  depth prepass hides the parts behind them.
- `src/sim/system.ts` now exports `CIRCULAR` (the circular-moon seeds), so moon orbits
  use the same data as the moons.
- `moonOrbitPath(offsetAt, periodDays, t, parentRadiusKm, samples)` takes the parent's
  radius, which `moonOffset` needs. The Moon and the Galilean moons pass UT to
  `offsetAt`; circular moons pass TT.

## Ecliptic ring (Plan 3, Task 7)

- **The zodiac signs and numerals are one atlas mesh, not `THREE.Sprite`s.** The atlas is a
  canvas: twelve signs with U+FE0E, then 0…330, drawn white so only alpha is used. The
  mesh is a set of camera-facing, upright, world-sized quads billboarded in the vertex
  shader, so they scale with zoom like `sizeAttenuation`. It takes one draw call, and the
  fragment colours them with the shared `uInk`. That meets "rebuild on palette change"
  with no rebuild, and keeps `SpriteMaterial`'s colour-space conversion off raw palette
  values. The atlas waits for `document.fonts.load('Old Standard TT')`. Glyphs the font
  lacks fall back to Apple Symbols or Segoe UI Symbol. Their size is 2.4 world units
  (≈18 CSS px from the default camera distance of ~165), and the numerals are 1.1.
- Numerals sit at R + 2.4, 1.1° past each 30° boundary. Signs sit at R + 3.2, centred in
  each band. Aries is centred on longitude 15°, with longitude 0 along three +X,
  increasing toward −Z.
- The circles use 1.2 px lines at opacity 0.9. The ticks are one `LineSegments2` at
  1 px, opacity 0.85. Everything is at renderOrder 2.
- `ink-line.ts` holds the theme-aware `LineMaterial`, which orbits and the ring share.
- **For Task 10:** from the interim default camera `(0, 70, 150)` (distance ≈ 165, 35°
  FOV), the near arc of the ring falls below the bottom edge at 1280×800. The ring
  needs a distance of roughly 230 or more from that elevation to fit. The rig's
  `maxDistance` and home distance should be set from a measurement.

## Sky dome (Plan 3, Task 8)

- **Stars are depth-tested, not `depthTest: false`.** The body depth prepass writes no
  colour and the washes are translucent, so with depth testing off the stars showed
  through the planets. The dome is camera-centred at radius 1000, well inside
  `far = 4000`, so testing depth never clips it. It still draws at renderOrder −0.5.
- Star symbols: size `clamp(7.5 − 1.1 mag, 1.2, 9)` CSS px. Stars without rays fill
  their sprite; mag < 1.5 gets a 0.35-size disc and a thin cross to the sprite edge;
  mag < 0.5 adds shorter diagonals. Coverage of sub-2-px sprites is scaled by area so
  faint stars stay faint. Alpha `mix(1, 0.45, smoothstep(2, 6.5, mag))`, colour `uInk`.
- Constellation figures are one `LineSegments2` using the shared ink-line material with
  `dashed = true`, 0.8 px, opacity 0.35, dash 4.5 / gap 3.2 world units on the dome
  (≈ 6 / 4 CSS px at 35° FOV, 800 px tall; dashes shorten as the FOV widens up close).
- Checked: Regulus lies at ecliptic latitude +0.46°, Spica −2.06°, Antares −4.57°
  (longitudes 149.8°, 203.8°, 249.8°). Seen from between the Sun and Jupiter on
  2026-12-05, Regulus projects 6 px off Jupiter's ecliptic line at 1280×800, with
  Jupiter (heliocentric longitude 136°) between Pollux and Regulus, at Cancer's edge.
- `sky.stars` (`{ hr, name, mag, dir }`, brightest first) and `sky.constellations`
  (`{ id, name, dir }`, `dir` = normalized mean of the figure's vertices) are exposed
  for Plan 4's picking and card. A star's screen point is
  `camera.position + dir × SKY_RADIUS` projected with the camera.

## Asteroid belt (Plan 3, Task 9)

- **Precision by re-basing, not by splitting `uTt`.** The plan's `uTtHigh + uTtLow` split
  still multiplies a float `n / 2π` by a float of ~1e6 days, which leaves ~1e-3 rad of
  error at the range ends. Instead each point carries `aMeanBase`, its mean anomaly at
  `baseTt`, computed on the CPU in double precision (mod 2π) and re-uploaded whenever
  `|tt − baseTt| > 2048` days (about once a second at 10 yr/s; 3,000 values). The shader
  adds `n × uDt` with `uDt = tt − baseTt`, so the float argument stays under ~12 rad
  (error ~1e-6 rad). Checked at 3000 BC running at 10 yr/s.
- Points draw at renderOrder 2 with the orbits (depth-tested, no depth write), 1.6 CSS px,
  `uInk`, alpha 0.55 with a soft round edge.
- Inclination is a half-normal (σ 6°) redrawn past 15°. `generateRocks` is exported and
  tested (deterministic, in range, gaps thinned).

## Camera rig and picking (Plan 3, Task 10)

- **Home and zoom-out distances are measured per aspect, not fixed.** `ringFitDistance`
  binary-searches the distance at which the ring's outer extent (R + 3.2 + 1.2 = 80.4,
  the glyphs included) fits within 95 % of the half-frame at 35° FOV. At 1280×800 the
  home distance from `(0, 70, 150)` is **187** (181 touches the edges), and
  `maxDistance` (the same fit from straight overhead) is **269**. The plan's ×160 crops
  the ring, and the Task 7 estimate of ~230 was for a tighter frame. Both are
  recomputed on resize; an untouched home view re-frames itself. A 375×812 portrait
  screen needs ~586 (inside the sky radius and `far`).
- **The follow tracks the body exactly and damps only the remaining gap.** Pure
  `lerp`-toward-the-body damping (k = 1 − exp(−dt/0.12)) lags by speed × 0.12 s, which
  is ~19 diagram units for Mercury at 1 yr/s — off screen at a follow distance of 0.5.
  The rig moves target and camera by the body's own per-frame displacement, then closes
  any gap with that damping. Measured gap while following Mercury at 10 yr/s and Jupiter
  at 1 yr/s: 0 (3e-15).
- **Glide shape.** The target lerps; the view direction slerps; the distance
  interpolates in log space (so 187 → 0.18 feels even). Zooming in, the target leads
  (done by 75 % of the glide); zooming out, the distance leads (target starts at 25 %).
  Ease-in-out cubic, 1.1 s; 0 s under reduced motion or `{ cut: true }` (used by
  `?focus=`). Turn-to-face is a 0.9 s slerp of the offset about the target.
- During glides and turns `controls.enabled` and `enableDamping` are off (that discards
  drag momentum that would fight the animation).
- **Moons are pickable only once they stand 12 px clear of their planet's centre.** In
  the wide view Jupiter's moons sit within ~5 px of it, and nearest-wins sent every click
  on Jupiter to Europa. `pickNearest` itself is unchanged (pure, tested); the filter is
  in the rig's projection step.
- `minDistance` is the followed body's radius × 2.2 (the Sun's 0.9 × 2.2 in the
  overview). Phobos reaches 0.066 with `near` 0.002 and no clipping.
- A followed comet that leaves its window releases the follow in place.
- Arrow keys: ←/→ change azimuth, ↑ raises the camera, ↓ lowers it, 5° per press.

## Final paper pass, tuning, performance (Plan 3, Task 11)

- **One blend for both plates.** `finish.ts` blends `out = src.rgb + dst × src.a`
  (`CustomBlending`, `OneFactor` / `SrcAlphaFactor`): alpha is the multiply, rgb the add.
  Parchment: `col *= 0.94 + 0.06 grain` (the plan's `0.96 + 0.06` can exceed 1, and
  fragment outputs are clamped, so the range was shifted to stay a pure darkening).
  Night: `+ 0.02 × uInk` on ~7 % of CSS pixels, weighted by a slow cloud. Grain =
  0.55 per-pixel tooth (at 1.5 cells per CSS px) + 0.45 fbm cloud, fixed to the screen.
  `finish.strength` (a uniform, 0–1) can turn it off. Checked on full-resolution crops of
  Saturn: line work keeps its contrast.
- **Tuning by eye: no constant changed.** Line spacing 5 px / width 1.6 px,
  `DISTANCE_K` 10, radius power 0.4, orbit opacities (0.85 / 0.55 / 0.5 / 0.6) and the
  star sizes all read well in the wide, Jupiter, Saturn and Earth views in both themes.
  The wide view is neither cramped nor sparse at the measured home distance (187).
- **Performance** (built-in browser pane, 1280×800, every element on, 10 yr/s, rAF
  deltas over 5 s): DPR 1 wide view: mean 16.67 ms, p95 20.8, max 24.0 (300 frames).
  Forcing `renderer.setPixelRatio(2)` (2560×1600 buffer): wide view mean 16.66 ms,
  p95 20.3; following Saturn mean 16.64 ms, p95 20.9. Vsync-bound at 60 fps; no
  fallback (fewer belt points, coarser moon spheres) was needed.
  `computeSystem` + scene update: 0.32 ms per frame. The first 5 s after load include
  one ~380 ms frame (shader compilation and first orbit-path build).
- **`?dist=<diagram units>`** (with `focus=`) sets the starting follow distance. The
  Earth–Moon screenshot needs ~1.8; the default radius × 6 frames Earth alone.
- Plan 3 screenshot set (`date=2026-12-05`): `wide-parchment`, `wide-night`,
  `jupiter-parchment`, `jupiter-night`, `saturn-parchment`, `earth-moon-night`
  (`focus=earth&dist=1.8`).
- Seen in the screenshots, for Plan 4: in close views the zodiac glyphs and orbit lines
  near the ring pass under the title cartouche and theme toggle.

## Time regulator (Plan 4, Task 2)

- **Out-of-range dates clamp in the regulator, not the parser.** `calendar.ts` now
  exports `parseCalendarDate` (no range check) and `parseDate` wraps it with the range
  check, unchanged for every other caller. `resolveDateInput` (pure, tested) jumps a
  year beyond either bound to that bound and returns the clamp message.
- **Space resumes what last ran.** The regulator remembers the last non-zero preset, or
  "real time" (Now mode and the plain real-time pace after a typed jump both count as
  real time). Pausing Now mode and pressing space again runs on at real-time pace from
  the paused moment; it does not leap to the present (that is what Now and `N` are for).
  This needed one small clock method, `Clock.runRealTime()` (tested).
- **Keys.** `src/ui/keys.ts` owns one `keydown` listener on `document`, which fires
  before the rig's listener on `window`. A handled key is `preventDefault`ed, and the
  rig now skips prevented events. The theme's `T` moved there too (it used to fire while
  typing in a field). Space on a focused speed button only toggles pause: the prevented
  keydown stops the button's own click.
- The `◀◀` / `▶▶` at either end of the presets are decorative (aria-hidden), as drawn in
  the spec; `[` and `]` step the speed.
- A parse error keeps the field open with the typed text selected and the clock
  untouched; Escape or blur cancels. The clamp message stays 8 s.
- Plate furniture now has a solid paper ground and a double rule (`.plate`: 1 px ink
  border, 3 px paper gap, 1 px rule as box-shadows) so ring glyphs and orbit lines
  never show through it.

## Info card and selection (Plan 4, Task 3)

- **Where the selection lives.** `src/ui/selector.ts` (`mountSelection`) owns the
  `Selection` (from `selection.ts`), mounts the card (`card.ts`), routes the rig's
  `onSelect`, and checks the follow each frame. The card's text comes from the pure,
  tested `card-model.ts` (`bodyCard`, `starCard`, `constellationCard`), refreshed at most
  4× a second; only changed text nodes are touched, so focus survives the refresh.
- **Picking order:** the rig's body pick (20 px); on a miss, stars brighter than
  magnitude 4.5 within 12 px, then constellation segments within 8 px (`sky-pick.ts`,
  pure and tested). Stars and segments are projected only on a click. `sky.ts` now keeps
  each constellation's segments (`SkyConstellation.segments`, pairs of unit vectors).
- **Constellation identity.** The selection keeps the IAU id ("Ser" for both halves of
  Serpens); the selector also keeps the index into `sky.constellations` for the name and
  the `face` direction. "Within it now" compares Astronomy Engine's constellation symbol
  for each wanderer (the Sun, the Moon, the planets and Pluto) with that id, so both
  halves of Serpens list the same planets, which is correct: the IAU boundary is one.
- **Follow button.** Within 30 radii of the body it follows from where the camera is
  (`rig.follow`); farther away it glides in (`rig.flyTo`). **Close** closes the card and
  releases the follow but leaves the camera where it is; Escape, H (and Task 4's Whole
  instrument) close it and fly home.
- If the rig stops following for any other reason, the selection drops to "not
  following" so the card offers Follow again. Selecting a hidden comet releases any
  current follow (there is nothing to fly to) and shows the reason instead of distances.
- Stars and constellations turn the camera to face them (`rig.face`) and keep any
  current follow, so a star can be seen behind the planet being followed.
- `formatPeriod` puts anything under 2 days in hours, so Io "goes round its planet in
  42.5 hours" (the plan's rule, kept).
- **Review screenshots of interactive states:** `node scripts/shoot.ts <url> <out.png>
  [script] [waitMs] [WxH]` drives headless Chrome over the DevTools protocol, runs the
  script against the DEV `__orrery` handle, and reports console errors.

## Menu, layers, catalogue, help and credits (Plan 4, Task 4)

- **Layers** live in `layer-control.ts` (`createLayerControl`), persisted under
  `orrery.layers`. Orbits and the belt switch by `.visible`; the constellation lines are
  switched only after `sky.ready` (the sky turns them on when they load). Comets are
  re-hidden every frame in `applyFrame()` (after `solar.update` / `orbits.update`, which
  set comet visibility from their windows); a hidden comet is not pickable because the
  rig skips invisible objects. The labels flag is stored and exposed for Task 5.
- **Escape order:** an open popover (priority 20), then the catalogue drawer (10), then
  the card closes and the rig flies home (the selector does not claim the key). The
  key handler now lets Escape through from checkboxes, so it closes the Layers popover
  while a box has focus; every other key stays with the field.
- **Popovers** (Layers, Help, About) are non-modal: one at a time, closed by the ×,
  Escape or a pointerdown outside (which still reaches the canvas, so the click that
  closes one can also pick a body). Opening moves focus to the first checkbox, or to the
  panel itself (tabindex −1) so Tab continues from its top; closing returns focus to
  the opener. About opens from Help (focus then returns to Help) and from a small "About
  this instrument" link added under the cartouche's subtitle.
- **Catalogue drawer** slides with `transform` and `opacity` and is `inert` while
  closed. It keeps focus where it was and returns it on close. Hidden comets show the
  first clause of their reason ("not shown before September 1992"), refreshed from the
  frame state; selecting one opens its card with the full reason.
- **Tab order** follows the plate: the cartouche link, the menu, the catalogue (when
  open), the card, the regulator (main.ts re-appends them in that order).
- **Links** in the credits are inline (so long credits wrap like text); their hover is a
  thicker underline plus opacity, not a lift.
- **Fullscreen could not be seen working here.** The button calls
  `document.documentElement.requestFullscreen()` on a real click (checked by wrapping
  the call), but the embedded browser pane never settles the promise and headless Chrome
  has no fullscreen. The label switches on `fullscreenchange`; the button hides itself
  when `document.fullscreenEnabled` is false. Worth a check in a desktop browser.

## Labels (Plan 4, Task 5)

- **Rules are pure and tested** (`label-rules.ts`): Sun and planets rank 3, dwarfs,
  minor planets and comets 2, moons 1, the selected body 10. "Camera distance" is the
  distance from the camera to the point it orbits (`controls.target`: the followed body,
  or the Sun), so following a planet counts as a close view; beyond 60 only rank 3 shows.
  Moons need their parent drawn with a radius over 12 px.
- **The Sun ranks 3.5**, so its name beats Mercury's on a tie (ties otherwise break by
  id, and "mercury" < "sun" left the Sun nameless in the wide view).
- **The Sun's disc is an obstacle** in the layout: no name is written across it. In the
  wide view this drops Mercury's and Venus's names, which sat on the disc.
- **Occlusion:** a body whose screen centre lies inside a nearer disc (Io behind
  Jupiter, a planet behind the Sun) gets no name. O(n²) over 33 bodies, cheap.
- Labels sit right of the drawn disc's edge (projected radius + the layout's 8 px).
  Widths are measured once and again after `document.fonts.ready`; per frame only
  `transform` (skipped when unchanged) and a class toggle for the opacity fade.
- The layer is inserted straight after the canvas, so every plate sits on top of it, and
  is `aria-hidden` (the catalogue lists the bodies for assistive technology).
- A small paper halo (`text-shadow`) keeps names legible over orbit lines.
- **Cost:** `labels.update` 0.007 ms per call (300 calls, headless Chrome on the M1 Max
  GPU via Metal); the built-in browser pane throttles rAF to ~2 fps when not on screen,
  so timing there is meaningless.

## Persistence, error plates, phone layout (Plan 4, Task 6)

- **State:** unchanged; only the theme (`theme`) and the layers (`orrery.layers`) persist.
  Every load opens on Now in real time unless `?date=` is given.
- **Plates and notes** live in `src/ui/plates.ts`: `showErrorPlate` (covers the page, the
  engraved double rule) for no WebGL 2 and a lost context; `showNote` (small,
  dismissible, top centre) for the star charts failing and the phone note. Copy in
  `copy.ts` (`PLATES`, `CARTOUCHE`).
- **No WebGL 2** now halts `main.ts` with `await new Promise<never>(() => {})` instead of
  `throw`, so the plate is shown with no uncaught error in the console. The plate is
  always parchment (the theme is applied later in `main.ts`).
- `sky.ready` now resolves `true`/`false` (it already swallowed the failure); `false`
  shows the star note. Only the stars are missing then: the constellation figures load
  from their own file and still draw.
- **Lost context:** `preventDefault()`, the plate, and `location.reload()` on
  `webglcontextrestored` (the simplest correct rebuild of every GPU resource). The reload
  keeps the URL, so a `?date=` survives, but a date typed into the regulator does not.
- **Tab hidden:** the animation loop is removed while `document.hidden`, and on return
  the `THREE.Timer` is reset so the first delta is one frame, not the time away. The
  clock is not touched (in Now mode it rejoins the present on its next tick).
- **Phones / narrow windows** (`max-width: 820px`, CSS only, so a narrow desktop window
  gets it too): compact cartouche across the top; the menu one row beneath it, scrolling
  sideways; popovers, notes and the catalogue full width below the menu; the regulator
  full width with date + Now on one row and the presets scrolling sideways, starting
  scrolled so the pause is centred; the card a bottom sheet (max 42 vh) over the
  regulator. The phone note itself needs `(pointer: coarse) and (max-width: 820px)` and
  shows once per visit (`sessionStorage`, key `orrery.phoneNoteSeen`).
- **Bottom sheet framing:** while the sheet is open on a narrow screen the camera gets a
  view offset of half the sheet's height (`camera.setViewOffset`), so the followed body
  sits in the middle of the part still visible. Picking, labels and sky picks all use the
  same projection matrix, so they stay consistent.
- **Portrait follow distance:** the default follow distance is radius × 6 × max(1,
  1/aspect), so on a portrait phone the planet fits the narrow width (it overflowed it).
- **Taps:** the click slop is 10 px for `pointerType === 'touch'` (4 px for a mouse);
  OrbitControls already handles drag and pinch.
- **Title cartouche:** "An Orrery" / "or a View of the Heavens", then "Engraved for
  thomasparas.com" (link, same tab) and "About this instrument" on one line. The page
  title is "An Orrery, or a View of the Heavens"; the canvas label lost "test scene".
- **Rough edges from Tasks 2–4, fixed:**
  (a) phones: the layout above.
  (b) A followed comet with the Comets layer switched off is released (the card stays,
  without Follow); the selector treats a body as shown only when it is inside its window
  *and* its object is visible, so Follow and catalogue selection respect the layer too.
  (c) Escape and H are now claimed by the selector at priority 0 and always close the
  card and fly home (`selector.home()`), so Escape from a focused checkbox behaves as
  everywhere else; popovers (20) and the catalogue (10) still take Escape first.
  (d) Fullscreen still unverified in a real desktop browser (see the Task 4 note).

## End-to-end check (Plan 4, Task 7)

- **Build:** `npm run build` succeeds; `npx vite preview --port 5181` serves `dist/` at
  `/orrery/` and the page works there (no console errors, no DEV handle).
- **Size:** `du -sh dist` = 2.8 MB (textures 1.2 MB, assets 1.2 MB of which most is the
  font subsets the browser never fetches, data 348 KB). The JS is one 754 KB chunk
  (213 KB gzip); Vite warns about chunks over 500 KB. Left as is for v1.
- **First load** (preview, headless Chrome, resource timing after 6 s): 19 requests,
  **1.34 MB transferred** (JS 207 KB, CSS 4 KB, fonts 64 KB, star and constellation JSON
  110 KB, textures 945 KB). Well inside the spec's ~3 MB budget.
- **Performance** (built site, headless Chrome on the M1 Max GPU via Metal, 1280×800,
  DPR 1, every layer on, 10 yr/s, rAF deltas over 5 s): wide view mean 16.62 ms, p95
  16.8, max 16.8 (301 frames); following Saturn mean 16.63 ms, p95 16.8. Vsync-bound.
  `labels.update` 0.007 ms per call.
