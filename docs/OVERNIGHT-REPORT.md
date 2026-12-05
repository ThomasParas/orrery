# Overnight report

## What doesn't work yet

Walked against spec §7 (and §8) after Plan 4. Everything in §7 is built; these are the
gaps and rough edges.

- **Fullscreen is unverified.** The button calls `requestFullscreen()` on a real click,
  but neither the embedded browser pane nor headless Chrome can enter fullscreen. Check
  it once in a desktop Chrome, Firefox and Safari.
- **Touch is unverified on a real phone.** The phone layout was checked in a 375×812
  emulated viewport (where clicks arrive as mouse events). Drag, pinch and
  tap-to-select (10 px slop for touch) need a try on an actual phone.
- **Phones: the bottom sheet and the catalogue cover the time regulator** while open.
  Close them to reach the speeds again.
- **Labels:**
  - Saturn's name is placed at the edge of its disc, so it falls on the rings.
  - Names avoid each other and the Sun's disc, and a body hidden behind a nearer disc
    gets no name, but a name can still lie across another planet's or moon's disc
    (Saturn's over Titan in close phone views).
  - Names can pass beneath the plate furniture (cartouche, menu, card, regulator); the
    plates are drawn on top.
- **A lost WebGL context reloads the page.** The URL's `?date=` survives; a typed date,
  the selection and the camera do not.
- **The no-WebGL plate is always parchment**, even for a visitor whose theme is night
  (the theme is applied after the WebGL check).
- **If the star catalogue fails to load,** the note appears and the stars are missing,
  but the constellation figures (a separate file) still draw.
- **One large JS chunk:** 754 KB (213 KB gzip); Vite warns about chunks over 500 KB.
  First load is 1.34 MB in all, inside the ~3 MB budget.
- **Performance measured on one machine only** (M1 Max, 60 fps everywhere). No low-end
  or mobile GPU has been tried.
- **All interface copy is a draft** awaiting Thomas's review: `src/ui/copy.ts`
  (`COPY_STATUS`) and the body descriptions in `src/sim/bodies.ts`. That includes the
  new cartouche line "Engraved for thomasparas.com" and the notes and error plates.
