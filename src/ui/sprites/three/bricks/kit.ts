// The box of toy bricks that the rocket parts are built from.
// x right, y up, z towards the viewer. A stud is 1 wide, a brick 1.2 high, a plate 0.4.
// One grid cell is four studs wide and four deep, and one grid row is four bricks tall.

import { chain, shift, turn } from './mat';
import { hex, type Color, type MeshBuilder } from './mesh';

/** The height of a brick. */
export const BRICK_H = 1.2;
/** The height of a plate: a third of a brick. */
export const PLATE = 0.4;
/** Half the gap between two bricks. */
export const GAP = 0.014;
/** Studs across one grid cell, and its depth. */
export const CELL_STUDS = 4;
/** The height of one grid row: four bricks. */
export const ROW_H = 4 * BRICK_H;

export const PAL = {
  white: hex('#f4f4f2'),
  red: hex('#c8150b'),
  blue: hex('#0a52b5'),
  yellow: hex('#f7c815'),
  black: hex('#20262b'),
  grey: hex('#a3a9ad'),
  dark: hex('#62676b'),
  gold: hex('#c8973a'),
  silver: hex('#8f969c'),
  brown: hex('#5b3a1e'),
  /** The scorched dish of the heat shield. */
  rust: hex('#7a3b1a'),
  tan: hex('#c9a46b'),
  /** The burnt bottom of the heat shield. */
  charred: hex('#2e211a'),
  orange: hex('#f57f17'),
  tBlue: hex('#9fdcf5'),
  tYellow: hex('#ffd23a'),
  tRed: hex('#e02618'),
  tGreen: hex('#39c45a'),
  /** The block pilot's head. */
  skin: hex('#a6b45c'),
} as const satisfies Record<string, Color>;

interface BrickOptions {
  readonly studs?: boolean;
}

/** A rectangular brick, plate or tile. */
export function brick(b: MeshBuilder, x: number, y: number, z: number, w: number, d: number, h: number, color: Color, o: BrickOptions = {}): void {
  b.color = color;
  b.box(x + GAP, y, z + GAP, w - 2 * GAP, h - 0.006, d - 2 * GAP, 0.036, [1, o.studs === false ? 1 : 0.8, 0.35]);
  if (o.studs === false) return;
  for (let i = 0; i < w; i++) for (let k = 0; k < d; k++) b.stud(x + i + 0.5, y + h, z + k + 0.5);
}

/** A round plate under an engine bell, `r` across, without studs. */
export function round(b: MeshBuilder, cx: number, y: number, cz: number, h: number, color: Color, r: number): void {
  b.color = color;
  b.tube(cx, cz, y, y + h - 0.006, r - GAP, r - GAP, 28, 0.04);
}

/** A nozzle: a cone wide at the bottom, hollow underneath. */
export function nozzle(b: MeshBuilder, cx: number, y: number, cz: number, h: number, wide: number, neck: number, color: Color): void {
  b.color = color;
  b.turned(cx, cz, [[wide - 0.12, y + 0.02], [wide - 0.03, y], [wide, y + 0.05], [wide, y + 0.16], [wide - 0.05, y + 0.2], [neck, y + h - 0.12], [neck, y + h]], 24, (i) => i === 1 || i === 2 || i === 5);
  b.color = PAL.black;
  b.turned(cx, cz, [[0, y + h * 0.6], [wide - 0.12, y + 0.02]], 20, () => false);
}

/** A round button on the front of a part, standing out by `thick`. */
export function button(b: MeshBuilder, x: number, y: number, z: number, r: number, thick: number, color: Color, bevel = 0.03): void {
  b.color = color;
  b.push(chain(shift(x, y, z), turn('x', Math.PI / 2)));
  b.tube(0, 0, 0, thick, r, r, 14, bevel);
  b.pop();
}

/**
 * One course of bricks across a cell, four studs wide and deep, laid like a
 * wall so that the seams of neighbouring courses never line up: two 2×4
 * bricks side by side, or a 2×4 between two 1×4 bricks on the next course.
 */
export function course(b: MeshBuilder, y: number, h: number, color: Color, row: number, studs = false): void {
  const widths = row % 2 === 0 ? [2, 2] : [1, 2, 1];
  let x = 0;
  for (const w of widths) {
    brick(b, x, y, -CELL_STUDS / 2, w, CELL_STUDS, h, color, { studs });
    x += w;
  }
}

/** A thin tank: courses of white bricks with a blue roof, and a red belt when it is tall. */
export function thinTank(b: MeshBuilder, courses: number): void {
  for (let r = 0; r < courses; r++) {
    const color = r >= courses - 2 ? PAL.blue : courses > 8 && (r === 2 || r === 3) ? PAL.red : PAL.white;
    course(b, r * BRICK_H, BRICK_H, color, r, r === courses - 1);
  }
}

/** Black, yellow and black plates, one brick tall in all, studs on top: the thin joint that lets go. */
export function plates(b: MeshBuilder): void {
  [PAL.black, PAL.yellow, PAL.black].forEach((color, i) => course(b, i * PLATE, PLATE, color, i, i === 2));
}

/**
 * A slope piece: a bottom rectangle at `y0` and a smaller top rectangle at
 * `y1`, each as [x0, z0, x1, z1], its sides leaning in between them.
 */
export function slope(b: MeshBuilder, bottom: readonly [number, number, number, number], top: readonly [number, number, number, number], y0: number, y1: number, color: Color): void {
  const [x0, z0, x1, z1] = bottom;
  const [u0, w0, u1, w1] = top;
  b.color = color;
  b.solid(
    [[x0 + GAP, y0, z0 + GAP], [x1 - GAP, y0, z0 + GAP], [u1 - GAP, y1, w0 + GAP], [u0 + GAP, y1, w0 + GAP], [x0 + GAP, y0, z1 - GAP], [x1 - GAP, y0, z1 - GAP], [u1 - GAP, y1, w1 - GAP], [u0 + GAP, y1, w1 - GAP]],
    [[4, 5, 6, 7], [1, 0, 3, 2], [5, 1, 2, 6], [0, 4, 7, 3], [7, 6, 2, 3], [0, 1, 5, 4]],
    0.036,
    // The leaning sides catch the light from above: a little darker, so their color stays true.
    (f) => (f === 5 ? 0.45 : f === 4 ? 1 : 0.55),
  );
}
