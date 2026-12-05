import * as THREE from 'three';
import type { Rig } from '../camera/rig';
import type { BodyView, SolarSystem } from '../render/solar-system';
import { layoutLabels, type LabelItem } from './label-layout';
import { labelPriority } from './label-rules';
import type { LayerControl } from './layer-control';

export interface LabelsDeps {
  solar: SolarSystem;
  camera: THREE.PerspectiveCamera;
  canvas: HTMLCanvasElement;
  rig: Rig;
  layers: LayerControl;
  /** The selected body's id, or null. */
  selectedId(): string | null;
}

export interface Labels {
  element: HTMLElement;
  /** Once per frame, after rig.update. */
  update(): void;
  /** Mean cost of update() in ms over the last measured frames (DEV measurement). */
  readonly cost: number;
}

interface Entry {
  view: BodyView;
  span: HTMLSpanElement;
  width: number;
  height: number;
  item: LabelItem;
  /** Last written transform, to skip unchanged writes. */
  transform: string;
  shown: boolean;
  /** Screen radius of the body this frame (CSS px). */
  radiusPx: number;
  /** Screen centre and view depth this frame. */
  sx: number;
  sy: number;
  depth: number;
}

/** A label sits this far right of the body's drawn edge (layoutLabels adds 8 px itself). */
const GAP_PX = 0;

/**
 * Names over the bodies (spec §7): one span per body in a pointer-events-free layer,
 * placed with `transform`, faded with `opacity` when it joins or leaves the set that
 * `layoutLabels` keeps. Widths are measured once (after the fonts load), never per frame.
 */
export function mountLabels(deps: LabelsDeps): Labels {
  const { solar, camera, canvas, rig, layers } = deps;
  const layer = document.createElement('div');
  layer.className = 'labels';
  layer.setAttribute('aria-hidden', 'true');   // the catalogue lists every body for assistive tech

  const entries: Entry[] = [];
  for (const view of solar.bodies.values()) {
    const span = document.createElement('span');
    span.className = `label label--${view.info.kind}`;
    span.textContent = view.info.name;
    layer.append(span);
    entries.push({
      view, span, width: 0, height: 0, transform: '', shown: false, radiusPx: 0, sx: 0, sy: 0, depth: 0,
      item: { id: view.info.id, x: 0, y: 0, width: 0, height: 0, priority: 0, visible: false },
    });
  }
  const byId = new Map(entries.map((e) => [e.view.info.id, e]));
  canvas.after(layer);   // under all the plate furniture

  function measure(): void {
    for (const e of entries) {
      e.width = e.span.offsetWidth;
      e.height = e.span.offsetHeight;
    }
  }
  measure();
  void document.fonts.ready.then(measure);

  function applyLayer(): void {
    layer.hidden = !layers.layers.labels;
  }
  layers.onChange(applyLayer);
  applyLayer();

  const p = new THREE.Vector3();
  const items: LabelItem[] = [];
  const sunDisc: LabelItem = { id: '\u0000sun-disc', x: 0, y: 0, width: 0, height: 0, priority: 100, visible: true };
  let costSum = 0;
  let costFrames = 0;
  let cost = 0;

  function update(): void {
    if (!layers.layers.labels) return;
    const t0 = performance.now();
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    if (width === 0 || height === 0) return;
    camera.updateMatrixWorld();
    const pxPerUnitAtOne = height / 2 / Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2);
    const cameraDistance = camera.position.distanceTo(rig.controls.target);
    const selectedId = deps.selectedId();

    // Project every body first: moons need their parent's screen radius.
    for (const e of entries) {
      const it = e.item;
      it.visible = false;
      e.radiusPx = 0;
      e.depth = 0;
      const obj = e.view.object;
      if (!e.view.visible || !obj.visible) continue;
      p.copy(obj.position).applyMatrix4(camera.matrixWorldInverse);
      const depth = -p.z;
      if (depth <= camera.near) continue;   // behind the camera
      e.radiusPx = (e.view.radius / depth) * pxPerUnitAtOne;
      p.applyMatrix4(camera.projectionMatrix);
      e.depth = depth;
      e.sx = ((p.x + 1) / 2) * width;
      e.sy = ((1 - p.y) / 2) * height;
      it.x = e.sx + e.radiusPx + GAP_PX;
      it.y = e.sy;
      if (it.x < -e.width - 20 || it.x > width + 20 || it.y < -20 || it.y > height + 20) continue;
      it.visible = true;
    }

    // A body whose centre is hidden behind a nearer, larger disc (Io behind Jupiter) gets no name.
    for (const front of entries) {
      if (front.radiusPx < 3 || front.depth <= 0) continue;
      for (const e of entries) {
        if (e === front || !e.item.visible || e.depth <= front.depth) continue;
        if (Math.hypot(e.sx - front.sx, e.sy - front.sy) < front.radiusPx) e.item.visible = false;
      }
    }

    items.length = 0;
    for (const e of entries) {
      const it = e.item;
      if (!it.visible) continue;
      const parent = e.view.info.parent ? byId.get(e.view.info.parent) : undefined;
      const priority = labelPriority(e.view.info, {
        selectedId,
        cameraDistance,
        parentRadiusPx: parent && e.view.info.kind === 'moon' ? parent.radiusPx : 0,
      });
      if (priority === null) {
        it.visible = false;
        continue;
      }
      it.priority = priority;
      it.width = e.width;
      it.height = e.height;
      items.push(it);
    }
    // The Sun's disc is an obstacle: no name is written across it.
    const sun = byId.get('sun');
    if (sun && sun.radiusPx > 0) {
      const r = sun.radiusPx;
      sunDisc.x = sun.sx - r - 8;
      sunDisc.y = sun.sy;
      sunDisc.width = 2 * r;
      sunDisc.height = 2 * r;
      items.push(sunDisc);
    }
    const kept = layoutLabels(items);

    for (const e of entries) {
      const it = e.item;
      const show = kept.has(it.id);
      if (it.visible || show) {
        // Same anchor as layoutLabels: x + 8, vertically centred on y.
        const transform = `translate(${(it.x + 8).toFixed(1)}px, ${(it.y - e.height / 2).toFixed(1)}px)`;
        if (transform !== e.transform) {
          e.span.style.transform = transform;
          e.transform = transform;
        }
      }
      if (show !== e.shown) {
        e.span.classList.toggle('label--shown', show);
        e.shown = show;
      }
    }

    costSum += performance.now() - t0;
    if (++costFrames === 120) {
      cost = costSum / costFrames;
      costSum = 0;
      costFrames = 0;
    }
  }

  return {
    element: layer,
    update,
    get cost() {
      return cost;
    },
  };
}
