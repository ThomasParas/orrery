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
