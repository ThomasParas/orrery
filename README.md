# An Orrery, or a View of the Heavens

The solar system as a hand-tinted engraving that keeps real time. Set any day from
3000 BC to AD 3000, run the clockwork forwards or back, and click a planet, moon, comet,
star or constellation to follow it and read its card.

Play it at [thomasparas.com/arcade/orrery/](https://thomasparas.com/arcade/orrery/).

- 33 bodies: the Sun, eight planets, Pluto, the larger moons, Ceres, Vesta and five comets.
- Planet positions come from Astronomy Engine and match JPL Horizons to within 0.01°
  from 1600 to 2026.
- 8,404 stars from the Yale Bright Star Catalogue, with IAU names and constellation figures.
- An engraving shader draws hatching at a constant on-screen spacing, in two plates:
  parchment and night.

## Run it

```bash
npm install
npm run dev -- --port 5180
```

Then open http://localhost:5180/orrery/.

- `npm test` runs the unit tests (Vitest).
- `npm run typecheck` checks the types.
- `npm run build` writes `dist/` for the `/orrery/` path.
- `npm run build:site` writes `dist/` for `/games/orrery/` on thomasparas.com.

Handy URL parameters: `?date=1066-10-14`, `?focus=jupiter`, `?theme=parchment|night`,
and `?tune` for a panel that adjusts the engraving live.

## Code

- `src/sim/`: time, calendars, orbits and ephemerides, with no rendering. Tested.
- `src/render/`: three.js scene, engraving shaders and themes.
- `src/camera/`, `src/ui/`: camera rig, picking, labels, the regulator, cards and menus.
- `scripts/`: data fetchers and builders for the files in `data/` and `public/`.

Design notes are in `docs/superpowers/`. Judgment calls are logged in `docs/DECISIONS.md`.

## Data

Every data file, with its source and licence, is listed in
[DATA-SOURCES.md](DATA-SOURCES.md). Textures: Solar System Scope (solarsystemscope.com),
CC BY 4.0.
