import * as THREE from 'three';
import { BODIES, type BodyInfo } from '../sim/bodies';
import { diagramPosition, drawnRadius, moonOffset } from '../sim/scale';
import type { SystemState } from '../sim/system';
import { sub, vec } from '../sim/vec';
import { createEngravedBody, type EngravedBody } from './engraved-body';
import { createEngravedSun, type EngravedSun } from './engraved-sun';
import { createSaturnRings, type SaturnRings } from './saturn-rings';
import { toThree, toThreeInto } from './frame';
import { loadBodyTexture } from './textures';
import type { SharedUniforms } from './uniforms';

/** One drawn body, for the camera rig, picking and Plan 4's interface. */
export interface BodyView {
  info: BodyInfo;
  /** Placed at the body's diagram position each update (world space; the group is at the origin). */
  object: THREE.Object3D;
  /** Drawn radius in diagram units (the Sun: its disc, 0.9). */
  radius: number;
  /** False while the body is hidden (comets outside their window). */
  visible: boolean;
  /** The engraved sphere, or null for the Sun (a camera-facing disc). */
  engraved: EngravedBody | null;
}

export interface SolarSystem {
  group: THREE.Group;
  bodies: Map<string, BodyView>;
  sun: EngravedSun;
  /** Saturn's rings, attached to Saturn's tilted group. */
  rings: SaturnRings;
  /** Place every body for this state; the camera keeps the Sun's disc facing it. */
  update(state: SystemState, camera: THREE.Camera): void;
}

/** The engraved Sun's disc radius as a fraction of its plane's side (see engraved-sun.ts: 0.34 in uv·2−1). */
const SUN_DISC_FRACTION = 0.17;
const BANDED = new Set(['jupiter', 'saturn']);
/** Sim ecliptic J2000 axes: the celestial (ICRF) pole and the March equinox. */
const CELESTIAL_POLE = toThree(vec(0, Math.sin((23.4392911 * Math.PI) / 180), Math.cos((23.4392911 * Math.PI) / 180)));
const EQUINOX = toThree(vec(1, 0, 0));

export function createSolarSystem(shared: SharedUniforms): SolarSystem {
  const group = new THREE.Group();
  const bodies = new Map<string, BodyView>();

  const sunRadius = drawnRadius(0, true);
  const sun = createEngravedSun(shared, sunRadius / SUN_DISC_FRACTION);
  // The disc hides whatever passes behind it (orbit lines, far bodies).
  (sun.mesh.material as THREE.ShaderMaterial).depthWrite = true;

  for (const info of BODIES) {
    if (info.id === 'sun') {
      group.add(sun.mesh);
      bodies.set(info.id, { info, object: sun.mesh, radius: sunRadius, visible: true, engraved: null });
      continue;
    }
    const radius = drawnRadius(info.radiusKm);
    const body = createEngravedBody(shared, { radius, tint: info.tint, bands: BANDED.has(info.id) ? 0.35 : 0 });
    body.group.name = info.id;
    void loadBodyTexture(info.id).then((t) => {
      if (t) body.setMap(t);
    });
    group.add(body.group);
    bodies.set(info.id, { info, object: body.group, radius, visible: true, engraved: body });
  }

  const saturn = bodies.get('saturn')!;
  const rings = createSaturnRings(shared, saturn.radius);
  saturn.object.add(rings.group);
  const sunPos = new THREE.Vector3(0, 0, 0);

  const north = new THREE.Vector3();
  const node = new THREE.Vector3();
  const offset = new THREE.Vector3();

  return {
    group,
    bodies,
    sun,
    rings,
    update(state, camera) {
      for (const view of bodies.values()) {
        const s = state.bodies.get(view.info.id);
        const helio = s?.helio ?? null;
        view.visible = helio !== null;
        view.object.visible = view.visible;
        if (!s || !helio) continue;

        const parentId = view.info.kind === 'moon' ? view.info.parent : null;
        const parent = parentId ? bodies.get(parentId) : undefined;
        const parentHelio = parentId ? state.bodies.get(parentId)?.helio : null;
        if (parent && parentHelio) {
          // Moons: the parent's drawn place plus a compressed planet-centred offset.
          toThreeInto(moonOffset(sub(helio, parentHelio), parent.info.radiusKm), offset);
          view.object.position.copy(parent.object.position).add(offset);
        } else {
          toThreeInto(diagramPosition(helio), view.object.position);
        }

        if (view.engraved && s.spin) {
          toThreeInto(s.spin.north, north).normalize();
          // IAU prime meridians are measured from the ascending node of the body's equator
          // on the ICRF equator, Q = celestial pole × north. For Earth that is undefined
          // (north is the celestial pole); the IAU then puts Q at RA 90°, which is
          // north × equinox. Using it at every date keeps Earth's twist continuous.
          if (view.info.id === 'earth') node.crossVectors(north, EQUINOX);
          else node.crossVectors(CELESTIAL_POLE, north);
          view.engraved.setAxis(north, node);
          view.engraved.setSpin(THREE.MathUtils.degToRad(s.spin.spinDeg));
        }
      }
      rings.update(saturn.object.position, sunPos);
      sun.face(camera);
    },
  };
}
