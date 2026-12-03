import type { Object3D } from 'three';
import type { SpriteKind } from '../../../domain/parts/PartDefinition';
import { shade } from '../brickPalette';
import { partColors as P } from '../partColors';
import { brickKinds, brickModel } from './bricks/brickParts';
import { ball, brick, group, lamp, prism, rod, rounded, stack, type Layer } from './brickKit';

/**
 * The size of a part's body, in grid cells: `w` wide and `h` tall, from the
 * top of the body down to where its socket starts. `rows` is how many grid
 * rows tall the part is.
 */
export interface ModelFrame {
  readonly w: number;
  readonly h: number;
  readonly rows: number;
}

type Builder = (f: ModelFrame) => Object3D;

/** Four bricks to a grid row: the top one `top`, the others `rest`. */
const bricks = (f: ModelFrame, top: string, rest = top) =>
  stack(Array.from({ length: f.rows * 4 }, (_, i): Layer => [i === 0 ? top : rest, 1]), 0, f.h, 0, f.w);

/**
 * The pointed top of a side booster: the inner edge runs straight up along the
 * core, the outer edge leans in to a rounded tip. Slope pieces in the side
 * booster's white and orange. `mirrored` builds the one right of the core.
 */
function strapOnCone(f: ModelFrame, mirrored: boolean) {
  const mx = (x: number) => (mirrored ? f.w - x : x);
  const outerAt = (t: number) => f.w * 0.62 * t;
  const tipY = 0.06 + f.w * 0.1;
  const pieces = 4;
  const out = Array.from({ length: pieces }, (_, k) => {
    const yb = f.h - ((f.h - tipY) * k) / pieces;
    const yt = f.h - ((f.h - tipY) * (k + 1)) / pieces;
    const pts: [number, number][] = [[mx(outerAt(k / pieces)), yb], [mx(f.w), yb], [mx(f.w), yt], [mx(outerAt((k + 1) / pieces)), yt]];
    return prism(pts, k === 1 ? P.orange : P.white);
  });
  return group(...out, ball(mx((outerAt(1) + f.w) / 2), tipY, 0.5, Math.max(0.03, f.w * 0.13), P.white));
}

/** A red cone like a toy cone piece: straight sides, a small flat top and a thin lip at the base. */
function redCone(f: ModelFrame, top: number, base: number) {
  const lip = 0.08;
  const tip = (base - top) * 0.03;
  return group(
    rounded(f.w / 2, 0.5, [[base - lip, f.w * 0.47], [base, f.w * 0.47]], shade(P.red, -0.08)),
    rounded(f.w / 2, 0.5, [[top, f.w * 0.06], [top + tip, f.w * 0.1], [base - lip, f.w * 0.44]], P.red),
  );
}

/** One builder per kind of part, the 3D twin of each flat drawing. */
/** The kinds that keep a model of their own; the others are built from the brick models (bricks/brickParts.ts). */
const ownModels: Partial<Record<SpriteKind, Builder>> = {
  // A white brick with a printed screen showing the green computer board: the autopilot.
  'rule-chip': (f) => {
    const px = f.w * 0.16;
    const pw = f.w * 0.68;
    const py = f.h * 0.18;
    const ph = f.h * 0.64;
    const s = Math.min(pw, ph) * 0.42;
    const cx = f.w / 2;
    const cy = py + ph * 0.58;
    const inset = 0.05;
    return group(
      bricks(f, P.white),
      brick(px, py, px + pw, py + ph, P.black, -0.05, 0.02),
      brick(px + inset, py + inset, px + pw - inset, py + ph - inset, P.green, -0.07, -0.03),
      ...[-1, 0, 1].map((i) => brick(cx - s * 0.68, cy + i * s * 0.28 - s * 0.05, cx + s * 0.68, cy + i * s * 0.28 + s * 0.05, P.yellow, -0.09, -0.05)),
      brick(cx - s / 2, cy - s / 2, cx + s / 2, cy + s / 2, P.black, -0.12, -0.05),
      lamp(px + pw * 0.24, py + ph * 0.2, f.w * 0.05, P.red, -0.07),
      lamp(px + pw * 0.76, py + ph * 0.2, f.w * 0.05, shade(P.green, 0.4), -0.07),
    );
  },
  // A yellow brick with a small grey hatch and a red lamp: the science box.
  payload: (f) =>
    group(
      bricks(f, P.yellow),
      brick(f.w * 0.24, f.h * 0.3, f.w * 0.76, f.h * 0.74, P.lightGray, -0.05, 0.02),
      lamp(f.w * 0.38, f.h * 0.52, f.w * 0.07, P.red, -0.05),
      brick(f.w * 0.56, f.h * 0.42, f.w * 0.64, f.h * 0.62, P.darkGray, -0.09, -0.04),
    ),
  // A small square adapter plate with a polished ball on it and four long antennas swept back: the first satellite.
  satellite: (f) => {
    const plateH = f.h * 0.2;
    const r = Math.min(f.w * 0.2, f.h * 0.26);
    const cx = f.w / 2;
    const cy = f.h * 0.4;
    const antenna = (dir: number, spread: number, d: number) =>
      group(rod([cx + dir * r * 0.55, cy + r * 0.4, 0.5], [cx + dir * f.w * spread, f.h - 0.03, d], 0.025, P.lightGray), ball(cx + dir * f.w * spread, f.h - 0.03, d, 0.04, P.darkGray));
    return group(
      brick(f.w * 0.2, f.h - plateH, f.w * 0.8, f.h, P.darkGray, 0.2, 0.8),
      ball(cx, cy, 0.5, r, P.silver, 'metal'),
      antenna(-1, 0.3, 0.85),
      antenna(1, 0.3, 0.85),
      antenna(-1, 0.47, 0.15),
      antenna(1, 0.47, 0.15),
    );
  },
  // A hollow shield: a skirt of white bricks around the bay at the bottom, then a red cone.
  shield: (f) => {
    const skirtTop = f.h - f.h / f.rows;
    return group(stack([[P.white, 1], [P.white, 1], [P.white, 1], [P.white, 1]], skirtTop, f.h, 0, f.w), redCone(f, 0.03, skirtTop));
  },
  'strap-on-cone-left': (f) => strapOnCone(f, false),
  'strap-on-cone-right': (f) => strapOnCone(f, true),
  // A white side booster: three white bricks and an orange one on every grid row.
  'strap-on-tank': (f) => stack(Array.from({ length: f.rows * 4 }, (_, i): Layer => (i % 4 === 3 ? [P.orange, 0.7] : [P.white, 1])), 0, f.h, 0, f.w),
};

/** The color of the studs on top of a part: the color of its top layer of bricks. */
export const studColors: Record<SpriteKind, string> = {
  guidance: P.lightGray,
  'rule-chip': P.white,
  'fuel-tank': P.blue,
  engine: P.lightGray,
  'vacuum-engine': P.blue,
  'fin-left': P.red,
  'fin-right': P.red,
  'nose-cone': P.red,
  decoupler: P.black,
  payload: P.yellow,
  satellite: P.darkGray,
  shield: P.white,
  'booster-separator': P.black,
  'core-tank': P.blue,
  'core-engine': P.darkGray,
  'strap-on-cone-left': P.white,
  'strap-on-cone-right': P.white,
  'strap-on-tank': P.white,
  'strap-on-engine': P.darkGray,
  'heat-shield': P.lightGray,
  parachute: P.red,
  capsule: P.white,
  retro: P.darkGray,
};

/** The brick models of the kinds that have one, the others as they were drawn before. */
export const partModels: Record<SpriteKind, Builder> = Object.fromEntries(
  (Object.keys(studColors) as SpriteKind[]).map((kind) => [kind, (f: ModelFrame) => brickModel(kind, f.w, f.h, f.rows) ?? ownModels[kind]!(f)]),
) as Record<SpriteKind, Builder>;

/** Kinds whose model has its own studs on top, so no more are added. */
export const ownStuds: ReadonlySet<SpriteKind> = new Set(brickKinds());

/** Kinds that sit on a small 2×2 top, like the parachute on the capsule: their socket is half as wide. */
export const narrowSockets: ReadonlySet<SpriteKind> = new Set(['parachute']);

/**
 * The socket under a part that takes another part below it: a slightly
 * smaller dark grey plate from `top` down to `bottom`, with one dark slot per
 * column on its front where the studs of the part below click in. A `narrow`
 * socket is half a column wide, in the middle, and half as deep.
 */
export function socketModel(top: number, bottom: number, columns: number, narrow = false): Object3D {
  const inset = narrow ? 0.25 : 0.08;
  const [d0, d1] = narrow ? [0.25, 0.75] : [0.1, 0.9];
  const h = bottom - top;
  const slot = narrow ? 0.34 : 0.18;
  return group(
    brick(inset, top - 0.03, columns - inset, bottom, P.darkGray, d0, d1),
    ...Array.from({ length: columns }, (_, i) => brick(i + slot, top + h * 0.35, i + 1 - slot, top + h * 0.75, shade(P.darkGray, -0.62), d0 - 0.02, (d0 + d1) / 2)),
  );
}
