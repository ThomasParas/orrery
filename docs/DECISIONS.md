# Decisions

## Vesta Kepler bound far from the elements epoch (Plan 2, Task 6)

- Test: `src/sim/kepler.test.ts`, "Vesta 27 years from the epoch".
- Two-body propagation of the SBDB osculating elements (epoch JD 2461200.5, 2026-06-26)
  against JPL Horizons at J2000 measured **1.274°**. The plan's bound was 1°.
- Planetary perturbations (mainly Jupiter) are not modelled, so this is a real model
  limit, not a bug. The bound is now **1.91°** (1.5x the measured value).
- For reference: the near-epoch check (2026-12-05) measured 0.0013° against its 0.05°
  bound, which is unchanged. At AD 1600 the error is 8.3° (no test uses it).
