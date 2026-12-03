import { BufferAttribute, BufferGeometry, Color as ThreeColor, DoubleSide, Group, Mesh, MeshStandardMaterial, SRGBColorSpace, type Object3D } from 'three';
import type { SpriteKind } from '../../../../domain/parts/PartDefinition';
import { BRICK_H, CELL_STUDS, GAP, PAL, PLATE, ROW_H, brick, button, course, nozzle, plates, round, slope, thinTank } from './kit';
import { MeshBuilder, STRIDE, type Color, type MeshData } from './mesh';

/**
 * Rocket parts built from toy bricks: the shapes made by the brick mesh
 * maker (a stud is 1 wide, a brick 1.2 high), turned into three.js meshes
 * and fitted to the part's box on the build grid. A grid cell is four studs
 * wide and deep and a grid row four bricks tall, so a part is made of many
 * small bricks.
 */

/** The size a part is built in, and how to build it. */
interface Model {
  /** Studs wide, and units tall. */
  readonly w: number;
  readonly h: number;
  readonly build: (b: MeshBuilder) => void;
  /** Turned round, so that the straight side is on the other side: the right-hand fin. */
  readonly mirrored?: boolean;
  /** Clear see-through bricks, built apart and drawn with the glass material: a window. */
  readonly glass?: (b: MeshBuilder) => void;
}

const material = new MeshStandardMaterial({ vertexColors: true, roughness: 0.28, metalness: 0, side: DoubleSide });
/** Clear tinted plastic: what is behind it shows through. */
const glassMaterial = new MeshStandardMaterial({ vertexColors: true, roughness: 0.08, metalness: 0, transparent: true, opacity: 0.34, depthWrite: false });

/** The triangles of the mesh maker as a three.js shape: colors in linear light, seams a little darker. */
function geometryOf(data: MeshData): BufferGeometry {
  const count = data.vertices.byteLength / STRIDE;
  const floats = new Float32Array(data.vertices);
  const signed = new Int8Array(data.vertices);
  const bytes = new Uint8Array(data.vertices);
  const position = new Float32Array(count * 3);
  const normal = new Float32Array(count * 3);
  const color = new Float32Array(count * 3);
  const paint = new ThreeColor();
  for (let i = 0; i < count; i++) {
    for (let k = 0; k < 3; k++) {
      position[i * 3 + k] = floats[(i * STRIDE) / 4 + k]!;
      normal[i * 3 + k] = signed[i * STRIDE + 12 + k]! / 127;
    }
    const shade = 0.12 + 0.88 * Math.max(0, Math.min(1, signed[i * STRIDE + 15]! / 127));
    paint.setRGB(bytes[i * STRIDE + 16]! / 255, bytes[i * STRIDE + 17]! / 255, bytes[i * STRIDE + 18]! / 255, SRGBColorSpace);
    color[i * 3] = paint.r * shade;
    color[i * 3 + 1] = paint.g * shade;
    color[i * 3 + 2] = paint.b * shade;
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(position, 3));
  geometry.setAttribute('normal', new BufferAttribute(normal, 3));
  geometry.setAttribute('color', new BufferAttribute(color, 3));
  geometry.setIndex(new BufferAttribute(data.indices, 1));
  return geometry;
}

/** Fits the model into the part's box: `w` cells wide, `h` cells tall (down from y = 0), one cell deep. */
function fitted(model: Model, w: number, h: number): Object3D {
  const b = new MeshBuilder();
  model.build(b);
  const meshes = [new Mesh(geometryOf(b.build()), material)];
  meshes[0]!.castShadow = true;
  meshes[0]!.receiveShadow = true;
  if (model.glass) {
    const g = new MeshBuilder();
    model.glass(g);
    meshes.push(new Mesh(geometryOf(g.build()), glassMaterial));
  }
  const sx = w / model.w;
  const group = new Group();
  for (const mesh of meshes) {
    mesh.scale.set(model.mirrored ? -sx : sx, h / model.h, sx);
    // The model is centred on its depth: the cell is one deep, from the front at 0 back to -1.
    mesh.position.set(model.mirrored ? w : 0, -h, -0.5);
    group.add(mesh);
  }
  return group;
}

// ---- the parts ---------------------------------------------------------------------

const W = CELL_STUDS;
const D = CELL_STUDS / 2;
/** The middle of a cell, across. */
const MID = W / 2;
const ROW2 = 2 * ROW_H;

/** A four-sided slope from the rectangle `bottom` at `y0` up to `top` at `y1`, built as a left and a right piece. */
function slopePair(b: MeshBuilder, bottom: readonly [number, number, number, number], top: readonly [number, number, number, number], y0: number, y1: number, color: Color): void {
  const mid = (bottom[0] + bottom[2]) / 2;
  const tmid = (top[0] + top[2]) / 2;
  slope(b, [bottom[0], bottom[1], mid, bottom[3]], [top[0], top[1], tmid, top[3]], y0, y1, color);
  slope(b, [mid, bottom[1], bottom[2], bottom[3]], [tmid, top[1], top[2], top[3]], y0, y1, color);
}

/** A point on top of a square: the four slopes of a little pyramid meeting at the middle. */
const POINT = 0.06;

/**
 * A pointed nose of square bricks: a course of red bricks, slope pieces
 * leaning in from 4×4 to 2×2, three 2×2 bricks, and a small pyramid of slope
 * pieces on top.
 */
const nose: Model = {
  w: W,
  h: ROW2,
  build(b) {
    course(b, 0, BRICK_H, PAL.red, 0);
    slopePair(b, [0, -D, W, D], [1, -1, 3, 1], BRICK_H, 3 * BRICK_H, PAL.red);
    for (let i = 0; i < 3; i++) brick(b, 1, (3 + i) * BRICK_H, -1, 2, 2, BRICK_H, PAL.red, { studs: false });
    slopePair(b, [1, -1, 3, 1], [MID - POINT, -POINT, MID + POINT, POINT], 6 * BRICK_H, ROW2, PAL.red);
  },
};

const tank = (courses: number): Model => ({ w: W, h: courses * BRICK_H, build: (b) => thinTank(b, courses) });

/** The machinery between an engine's top plate and its bell: a dark round brick with two grey valves in front. */
function machinery(b: MeshBuilder, y: number): void {
  round(b, MID, y, 0, BRICK_H, PAL.dark, 1.75);
  for (const x of [1.3, 2.7]) button(b, x, y + BRICK_H / 2, 1.55, 0.26, 0.16, PAL.grey);
}

/** A gold engine for the lift-off stage: a grey plate, the machinery, a dark round plate and a long gold bell. */
const robin: Model = {
  w: W,
  h: ROW2,
  build(b) {
    const H = ROW2;
    brick(b, 0, H - PLATE, -D, W, W, PLATE, PAL.grey);
    machinery(b, H - PLATE - BRICK_H);
    round(b, MID, H - 2 * PLATE - BRICK_H, 0, PLATE, PAL.dark, 1.9);
    nozzle(b, MID, 0, 0, H - 2 * PLATE - BRICK_H, 1.92, 0.8, PAL.gold);
  },
};

/** The engine made for space: a blue plate, the machinery and a grey round plate over a wide silver bell. */
const heron: Model = {
  w: W,
  h: ROW_H,
  build(b) {
    const H = ROW_H;
    brick(b, 0, H - PLATE, -D, W, W, PLATE, PAL.blue);
    machinery(b, H - PLATE - BRICK_H);
    round(b, MID, H - 2 * PLATE - BRICK_H, 0, PLATE, PAL.grey, 1.9);
    nozzle(b, MID, 0, 0, H - 2 * PLATE - BRICK_H, 1.98, 0.85, PAL.silver);
  },
};

/** Four black nozzles under four courses of dark bricks with red lamps. */
const ox: Model = {
  w: W,
  h: ROW2,
  build(b) {
    const H = ROW2;
    for (let i = 0; i < 4; i++) course(b, H - (i + 1) * BRICK_H, BRICK_H, PAL.dark, i, i === 0);
    for (const x of [0.5, 1.5, 2.5, 3.5]) button(b, x, H - 1.8, D - GAP, 0.3, 0.16, PAL.red);
    const mount = H - 4 * BRICK_H - PLATE;
    brick(b, 0, mount, -D, W, W, PLATE, PAL.black, { studs: false });
    for (const x of [1, 3]) for (const z of [-1, 1]) nozzle(b, x, 0, z, mount, 0.97, 0.45, PAL.black);
  },
};

/** Four large nozzles under dark bricks and a yellow plate, for the side boosters. */
const mammoth: Model = {
  w: W,
  h: ROW2,
  build(b) {
    const H = ROW2;
    for (let i = 0; i < 4; i++) course(b, H - (i + 1) * BRICK_H, BRICK_H, PAL.dark, i, i === 0);
    for (const x of [0.5, 1.5, 2.5, 3.5]) button(b, x, H - 0.6, D - GAP, 0.28, 0.16, PAL.red);
    const mount = H - 4 * BRICK_H - PLATE;
    course(b, mount, PLATE, PAL.yellow, 1);
    for (const x of [1, 3]) for (const z of [-1, 1]) nozzle(b, x, 0, z, mount, 0.98, 0.5, PAL.black);
  },
};

/** The probe core: courses of grey bricks around a dark band with three lamps (red, yellow, green). */
const probe: Model = {
  w: W,
  h: ROW_H,
  build(b) {
    [PAL.grey, PAL.dark, PAL.grey, PAL.grey].forEach((c, i) => course(b, i * BRICK_H, BRICK_H, c, i, i === 3));
    [PAL.tRed, PAL.tYellow, PAL.tGreen].forEach((c, i) => button(b, 1 + i, 1.8, D - GAP, 0.34, 0.18, c));
  },
};

/**
 * The heat shield, the bottom of the capsule, in square bricks, three bricks
 * tall: a grey plate with studs for the capsule, a course of white bricks, a
 * black plate, a rust plate and the blunt charred face that meets the air,
 * made of inverted slope pieces.
 */
const dish: Model = {
  w: W,
  h: 3 * BRICK_H,
  build(b) {
    slopePair(b, [0.6, -1.4, 3.4, 1.4], [0, -D, W, D], 0, BRICK_H, PAL.charred);
    course(b, BRICK_H, PLATE, PAL.rust, 0);
    course(b, BRICK_H + PLATE, PLATE, PAL.black, 1);
    const wall = BRICK_H + 2 * PLATE;
    course(b, wall, BRICK_H, PAL.white, 0);
    brick(b, 0, wall + BRICK_H, -D, W, W, PLATE, PAL.grey);
  },
};

/**
 * The parachute, packed small, as on the first capsules: a canister two studs
 * wide on the capsule's top plate. A grey 2×2 plate, a white 2×2 brick with a
 * yellow pull tab, an orange plate, and the canopy as a little pyramid of four
 * slope pieces, red and white in turn, with a stud on top.
 */
const chute: Model = {
  w: W,
  h: ROW_H,
  build(b) {
    brick(b, 1, 0, -1, 2, 2, PLATE, PAL.grey, { studs: false });
    brick(b, 1, PLATE, -1, 2, 2, BRICK_H, PAL.white, { studs: false });
    brick(b, 1.6, PLATE + 0.3, 1 - GAP, 0.8, 0.16, 0.5, PAL.yellow, { studs: false });
    brick(b, 1, PLATE + BRICK_H, -1, 2, 2, PLATE, PAL.orange, { studs: false });
    const y0 = 2 * PLATE + BRICK_H;
    const y1 = y0 + BRICK_H;
    [[1, -1, MID, 0], [MID, -1, 3, 0], [1, 0, MID, 1], [MID, 0, 3, 1]].forEach(([x0, z0, x1, z1], i) => {
      const top: [number, number, number, number] = [x0 === 1 ? MID - POINT : MID, z0 === -1 ? -POINT : 0, x1 === 3 ? MID + POINT : MID, z1 === 1 ? POINT : 0];
      slope(b, [x0!, z0!, x1!, z1!], top, y0, y1, i === 1 || i === 2 ? PAL.red : PAL.white);
    });
    b.color = PAL.red;
    b.stud(MID, y1, 0);
  },
};

/**
 * The crew capsule, two grid rows tall, built from square bricks: a dark
 * plate and a course of white bricks; two courses of cabin with white 1×4
 * walls round a big clear window where the block pilot sits (green square
 * head, pixel eyes, orange suit); a white course above it; then steep slope
 * pieces leaning in from 4×4 to 2×2, like the cone of the first capsules, a
 * white plate and a grey 2×2 plate with four studs, where the parachute
 * clicks on.
 */
const capsule: Model = {
  w: W,
  h: ROW2,
  build(b) {
    brick(b, 0, 0, -D, W, W, PLATE, PAL.dark, { studs: false });
    course(b, PLATE, BRICK_H, PAL.white, 0);
    const cabin = PLATE + BRICK_H;
    for (let i = 0; i < 2; i++) {
      const y = cabin + i * BRICK_H;
      brick(b, 0, y, -D, 1, W, BRICK_H, PAL.white, { studs: false });
      brick(b, 3, y, -D, 1, W, BRICK_H, PAL.white, { studs: false });
      brick(b, 1, y, -D, 2, 2, BRICK_H, PAL.white, { studs: false });
    }
    // The dark back wall of the cabin, and the pilot in front of it.
    brick(b, 1, cabin, 0, 2, 0.3, 2 * BRICK_H, PAL.black, { studs: false });
    b.color = PAL.orange;
    b.box(1.1, cabin, 0.3, 1.8, 0.55, 1.1, 0.08);
    b.color = PAL.skin;
    b.box(1.4, cabin + 0.55, 0.45, 1.2, 1.15, 1.0, 0.1);
    b.color = PAL.black;
    for (const x of [1.62, 2.18]) b.box(x, cabin + 1.2, 1.44, 0.2, 0.2, 0.03, 0.006);
    b.box(1.72, cabin + 0.88, 1.44, 0.56, 0.09, 0.03, 0.006);
    const above = cabin + 2 * BRICK_H;
    course(b, above, BRICK_H, PAL.white, 1);
    // The cone: steep slope pieces leaning in from 4×4 to 2×2, a white plate and a grey plate with studs.
    const cone = above + BRICK_H;
    const top = ROW2 - 2 * PLATE;
    slopePair(b, [0, -D, W, D], [1, -1, 3, 1], cone, top, PAL.white);
    brick(b, 1, top, -1, 2, 2, PLATE, PAL.white, { studs: false });
    brick(b, 1, top + PLATE, -1, 2, 2, PLATE, PAL.grey);
  },
  glass(b) {
    // A clear blue window, two bricks tall, in front of the pilot.
    brick(b, 1, PLATE + BRICK_H, D - 0.3, 2, 0.28, 2 * BRICK_H, PAL.tBlue, { studs: false });
  },
};

/** The retro pack: a yellow plate, two courses of dark bricks, a black round plate and three small black nozzles. */
const retro: Model = {
  w: W,
  h: ROW_H,
  build(b) {
    const H = ROW_H;
    brick(b, 0, H - PLATE, -D, W, W, PLATE, PAL.yellow);
    course(b, H - PLATE - BRICK_H, BRICK_H, PAL.dark, 0);
    course(b, H - PLATE - 2 * BRICK_H, BRICK_H, PAL.dark, 1);
    const mount = H - 2 * PLATE - 2 * BRICK_H;
    round(b, MID, mount, 0, PLATE, PAL.black, 1.9);
    for (const [x, z] of [[MID, -1.1], [1, 0.7], [3, 0.7]] as const) nozzle(b, x, 0, z, mount, 0.75, 0.35, PAL.black);
  },
};

/** Three plates, black, yellow and black, one brick tall: the thin joint that lets go. */
const joint: Model = { w: W, h: BRICK_H, build: (b) => plates(b) };

/**
 * A fin, two studs thick: two red 1×4 bricks at the bottom, then three wedge
 * pieces that lean in towards the top, and two grey clips on the straight
 * left edge, where it grips the rocket.
 */
const fin = (mirrored: boolean): Model => ({
  w: W,
  h: ROW2,
  mirrored,
  build(b) {
    for (let i = 0; i < 2; i++) brick(b, 0, i * BRICK_H, -1, W, 2, BRICK_H, PAL.red, { studs: false });
    const base = 2 * BRICK_H;
    const step = (ROW2 - base) / 3;
    const outer = (k: number) => W - 2.6 * (k / 3);
    b.color = PAL.red;
    for (let k = 0; k < 3; k++) {
      const y0 = base + k * step;
      const y1 = y0 + step;
      b.slab([[GAP, y0 + GAP], [outer(k) - GAP, y0 + GAP], [outer(k + 1) - GAP, y1 - GAP], [GAP, y1 - GAP]], -1 + GAP, 1 - GAP);
    }
    for (const y of [3.4, 6.8]) brick(b, 0, y, -1.3, 0.7, 2.6, 1.0, PAL.grey, { studs: false });
  },
});

/** The kinds of part drawn with the brick models. Others keep their own look. */
export function brickKinds(): readonly SpriteKind[] {
  return ['guidance', 'fuel-tank', 'engine', 'vacuum-engine', 'fin-left', 'fin-right', 'nose-cone', 'decoupler', 'booster-separator', 'core-tank', 'core-engine', 'strap-on-engine', 'heat-shield', 'parachute', 'capsule', 'retro'];
}

/** The brick model of a kind, fitted to a box of `w` × `h` cells and `rows` grid rows, or null for kinds that have none. */
export function brickModel(kind: SpriteKind, w: number, h: number, rows: number): Object3D | null {
  // A grid row is four bricks tall.
  const courses = rows * 4;
  switch (kind) {
    case 'guidance': return fitted(probe, w, h);
    case 'fuel-tank': case 'core-tank': return fitted(tank(courses), w, h);
    case 'engine': return fitted(robin, w, h);
    case 'vacuum-engine': return fitted(heron, w, h);
    case 'core-engine': return fitted(ox, w, h);
    case 'strap-on-engine': return fitted(mammoth, w, h);
    case 'fin-left': return fitted(fin(true), w, h);
    case 'fin-right': return fitted(fin(false), w, h);
    case 'nose-cone': return fitted(nose, w, h);
    case 'decoupler': case 'booster-separator': return fitted(joint, w, h);
    case 'heat-shield': return fitted(dish, w, h);
    case 'parachute': return fitted(chute, w, h);
    case 'capsule': return fitted(capsule, w, h);
    case 'retro': return fitted(retro, w, h);
    default: return null;
  }
}
