import {
  Color,
  CylinderGeometry,
  DoubleSide,
  ExtrudeGeometry,
  Group,
  LatheGeometry,
  Mesh,
  MeshStandardMaterial,
  Shape,
  SphereGeometry,
  Vector2,
  Vector3,
  type BufferGeometry,
  type Object3D,
} from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

/**
 * The pieces every 3D part is built from, in grid cells. Like the flat
 * drawings, `y` runs down from the top of the part's body and `d` is how deep
 * a point is: 0 on the front face, 1 at the back. In the 3D world y points up
 * and the back is at z = −1.
 */

/** How a piece's surface takes the light: glossy molded plastic, or a bell of polished metal. */
export type Finish = 'plastic' | 'metal' | 'lamp';

const FINISHES: Record<Finish, { roughness: number; metalness: number; emissive: number }> = {
  plastic: { roughness: 0.28, metalness: 0, emissive: 0 },
  metal: { roughness: 0.25, metalness: 0.7, emissive: 0 },
  lamp: { roughness: 0.18, metalness: 0, emissive: 0.35 },
};

const materials = new Map<string, MeshStandardMaterial>();

/** One shared material per color and finish. */
export function material(color: string, finish: Finish = 'plastic'): MeshStandardMaterial {
  const key = `${color}|${finish}`;
  let found = materials.get(key);
  if (!found) {
    const { roughness, metalness, emissive } = FINISHES[finish];
    found = new MeshStandardMaterial({ color: new Color(color), roughness, metalness, side: DoubleSide });
    found.emissive = new Color(color).multiplyScalar(emissive);
    materials.set(key, found);
  }
  return found;
}

/** A mesh that casts and takes shadows, so pieces that touch look like they touch. */
function solid(geometry: BufferGeometry, color: string, finish: Finish = 'plastic'): Mesh {
  const mesh = new Mesh(geometry, material(color, finish));
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

/** A group of pieces. */
export function group(...children: readonly Object3D[]): Group {
  const out = new Group();
  if (children.length > 0) out.add(...children);
  return out;
}

/** How round the molded edges of a brick are, in cells. */
const EDGE = 0.045;

/** A brick: from (x0, y0) to (x1, y1) on the front face, from `d0` to `d1` deep, with softly rounded edges. */
export function brick(x0: number, y0: number, x1: number, y1: number, color: string, d0 = 0, d1 = 1): Mesh {
  const w = x1 - x0;
  const h = y1 - y0;
  const depth = d1 - d0;
  const radius = Math.max(0.001, Math.min(EDGE, w / 2.2, h / 2.2, depth / 2.2));
  const mesh = solid(new RoundedBoxGeometry(w, h, depth, 3, radius), color);
  mesh.position.set(x0 + w / 2, -(y0 + h / 2), -(d0 + depth / 2));
  return mesh;
}

/** A layer of a stack: its color and its share of the stack's height. */
export type Layer = readonly [color: string, share: number];

/** Bricks stacked from `from` down to `to`, top layer first. */
export function stack(layers: readonly Layer[], from: number, to: number, x0: number, x1: number, d0 = 0, d1 = 1): Group {
  const total = layers.reduce((sum, [, share]) => sum + share, 0);
  let y = from;
  return group(
    ...layers.map(([color, share]) => {
      const bottom = y + ((to - from) * share) / total;
      const piece = brick(x0, y, x1, bottom, color, d0, d1);
      y = bottom;
      return piece;
    }),
  );
}

/** A profile of a round piece, top to bottom: the height on its axis and its radius there. */
export type Profile = readonly (readonly [y: number, r: number])[];

/**
 * A smooth round piece turned on a lathe, like a cone, a bell or a nozzle:
 * its axis stands at `cx`, `d` deep, and `profile` gives its radius from top
 * to bottom.
 */
export function lathe(cx: number, d: number, profile: Profile, color: string, finish: Finish = 'plastic'): Mesh {
  // The lathe turns points listed bottom to top, its axis along y.
  const points = [...profile].reverse().map(([y, r]) => new Vector2(Math.max(0.0005, r), -y));
  const mesh = solid(new LatheGeometry(points, 40), color, finish);
  mesh.position.set(cx, 0, -d);
  return mesh;
}

/** A closed round piece: a profile with a flat lid on top and a flat bottom. */
export function rounded(cx: number, d: number, profile: Profile, color: string, finish: Finish = 'plastic'): Mesh {
  const [yTop] = profile[0];
  const [yBot] = profile[profile.length - 1];
  return lathe(cx, d, [[yTop, 0], ...profile, [yBot, 0]], color, finish);
}

/** Studs across one cell: the same small studs as on the brick models, four by four. */
const STUDS_PER_CELL = 4;

/** A round stud standing on a top face at `x`, `d` deep, its base at `y`: a short cylinder with a softly rounded top edge. */
export function stud(x: number, y: number, d: number, color: string): Mesh {
  const r = 0.075;
  const h = 0.05;
  const bevel = 0.012;
  return rounded(
    x,
    d,
    [
      [y - h, r - bevel],
      [y - h + bevel * 0.3, r - bevel * 0.3],
      [y - h + bevel, r],
      [y, r],
    ],
    color,
  );
}

/** Four by four studs per column on the top face of a part, where the part above clicks on. */
export function topStuds(columns: number, color: string): Group {
  const out = group();
  const at = Array.from({ length: STUDS_PER_CELL }, (_, i) => (i + 0.5) / STUDS_PER_CELL);
  for (let c = 0; c < columns; c++) {
    for (const t of at) {
      for (const d of at) out.add(stud(c + t, 0, d, color));
    }
  }
  return out;
}

/** A ball centered at (x, y), `d` deep. */
export function ball(x: number, y: number, d: number, r: number, color: string, finish: Finish = 'plastic'): Mesh {
  const mesh = solid(new SphereGeometry(r, 32, 20), color, finish);
  mesh.position.set(x, -y, -d);
  return mesh;
}

/** A small domed lamp on the front face (`d` deep, negative stands proud): a clear colored light on a dark rim. */
export function lamp(x: number, y: number, r: number, color: string, d = 0, rim = '#1d1e22'): Group {
  const base = solid(new CylinderGeometry(r * 1.2, r * 1.2, 0.04, 32), rim);
  base.rotation.x = Math.PI / 2;
  base.position.set(x, -y, -d + 0.02);
  const dome = solid(new SphereGeometry(r, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), color, 'lamp');
  dome.rotation.x = Math.PI / 2;
  dome.scale.set(1, 0.6, 1);
  dome.position.set(x, -y, -d + 0.04);
  return group(base, dome);
}

/**
 * A solid piece: the convex outline `pts` (x, y down) on the front face,
 * pushed back from `d0` to `d1`, its edges softly rounded.
 */
export function prism(pts: readonly (readonly [number, number])[], color: string, d0 = 0, d1 = 1): Mesh {
  const bevel = Math.min(EDGE, (d1 - d0) / 3);
  const shape = new Shape(pts.map(([x, y]) => new Vector2(x, -y)));
  const geometry = new ExtrudeGeometry(shape, {
    depth: d1 - d0 - bevel * 2,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelOffset: -bevel,
    bevelSegments: 3,
    curveSegments: 4,
  });
  const mesh = solid(geometry, color);
  mesh.position.z = -d1 + bevel;
  return mesh;
}

/** A thin round rod between two points (x, y down, d deep). */
export function rod(from: readonly [number, number, number], to: readonly [number, number, number], r: number, color: string): Mesh {
  const a = new Vector3(from[0], -from[1], -from[2]);
  const b = new Vector3(to[0], -to[1], -to[2]);
  const length = a.distanceTo(b);
  const mesh = solid(new CylinderGeometry(r, r, length, 12), color);
  mesh.position.copy(a).add(b).multiplyScalar(0.5);
  mesh.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), b.clone().sub(a).normalize());
  return mesh;
}
