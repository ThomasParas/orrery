import GUI from 'lil-gui';
import type { EngravedBody } from './render/engraved-body';
import type { SharedUniforms } from './render/uniforms';

/** Dev-only sliders for judging the look at the Phase 0 checkpoint. */
export function openTuningPanel(shared: SharedUniforms, bodies: Record<string, EngravedBody>): void {
  const gui = new GUI({ title: 'Engraving' });
  gui.add(shared.uLineSpacingPx, 'value', 2, 14, 0.1).name('line spacing (px)');
  gui.add(shared.uLineWidthPx, 'value', 0.4, 4, 0.05).name('line width (px)');
  gui.add(shared.uWashOpacity, 'value', 0, 1, 0.01).name('wash');
  gui.add(shared.uWashOffsetPx.value, 'x', -4, 4, 0.1).name('wash offset x');
  gui.add(shared.uWashOffsetPx.value, 'y', -4, 4, 0.1).name('wash offset y');
  for (const [name, body] of Object.entries(bodies)) {
    gui.add(body.uniforms.uBands, 'value', 0, 1, 0.01).name(`${name} bands`);
  }
}
