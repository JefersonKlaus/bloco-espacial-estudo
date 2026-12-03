import type { PartDefinition, SpriteKind } from '../../domain/parts/PartDefinition';
import { shade } from './brickPalette';
import { partColors } from './partColors';
import { PartRenderer3D } from './three/PartRenderer3D';
import { narrowSockets } from './three/partModels';
import { createWebglSurface } from './three/webglSurface';
import { depthOf, studRoom } from './threeQuarterView';

export { depthOf };

/**
 * A part drawn as matte plastic building bricks in a three-quarter view:
 * each brick shows its front, its top lit from above and its right side in
 * shade, with round studs standing on the top. The front face fills the
 * part's cells; the depth reaches back up and to the right, past the cells,
 * so the picture is wider and taller than the cells. `offsetX` is how far
 * left of the part's first cell the picture starts (0: nothing reaches left);
 * `offsetY` is how far above its top row it starts.
 */
export interface PartSprite {
  readonly svg: string;
  readonly url: string;
  readonly width: number;
  readonly height: number;
  readonly offsetX: number;
  readonly offsetY: number;
}

/**
 * Drawing area for the part, in pixels. The front face of the body runs
 * from 0 down to `h`, where the socket starts; a point `z` deep (0 front,
 * 1 back) is drawn `z × dx` to the right and `z × dy` higher.
 */
interface Frame {
  readonly w: number;
  readonly h: number;
  readonly cell: number;
  readonly rows: number;
  /** Outline width, thinner on small pictures. */
  readonly sw: number;
  /** The attribute that lights a molded piece in 3D (see plasticFilter). */
  readonly fx: string;
  readonly dx: number;
  readonly dy: number;
}

type Painter = (f: Frame) => string;
type Pt = readonly [number, number];

/** Keeps the SVG short: two decimals are plenty for pixels. */
const n = (value: number) => Math.round(value * 100) / 100;

/** How flat a circle lying flat looks from slightly above: the height of its oval over its width. */
const ROUND = 0.45;

/** The top of a brick catches the lamp; its right side is in shade. */
const TOP_LIGHT = 0.18;
const SIDE_SHADE = -0.3;

/** The molded edge of a plastic piece: a darker tone of its own color, never a flat black line. */
const edge = (color: string) => shade(color, -0.6);
const outline = (color: string, f: Frame) => `stroke="${edge(color)}" stroke-width="${n(f.sw * 0.7)}" stroke-opacity="0.35" stroke-linejoin="round"`;

/**
 * Lights a molded plastic piece like a studio render: the piece's own shape is
 * blurred into a height map, so every edge rounds over, then lit from the
 * upper left. Matte, like the pilot: flat faces keep their own color, no
 * shiny streaks; only the edges catch a little light or fall into shadow.
 * `bevel` is how wide the rounded edge is, in pixels.
 * The id is made from the bevel, so equal ids are always equal filters.
 */
export function plasticFilter(bevel: number): { id: string; svg: string } {
  const b = n(bevel);
  const id = `sb-plastic-${String(b).replace('.', '_')}`;
  const svg =
    `<filter id="${id}" x="-5%" y="-5%" width="110%" height="110%" color-interpolation-filters="sRGB">` +
    `<feGaussianBlur in="SourceAlpha" stdDeviation="${b}" result="height"/>` +
    // A flat face comes out at its own color (1.064 × sin 70° = 1); only the rounded edges turn.
    `<feDiffuseLighting in="height" surfaceScale="${n(b * 1.3)}" diffuseConstant="1.064" lighting-color="#fff" result="diffuse">` +
    '<feDistantLight azimuth="225" elevation="70"/></feDiffuseLighting>' +
    '<feComposite in="SourceGraphic" in2="diffuse" operator="arithmetic" k1="1" result="lit"/>' +
    '<feComposite in="lit" in2="SourceAlpha" operator="in"/>' +
    '</filter>';
  return { id, svg };
}

/**
 * Shared gradients. Each sprite carries its own copy and the ids never change
 * meaning, so many sprites can be pasted into one picture safely. They are
 * white or black with low opacity, laid over the plastic color, so one set
 * serves every color: a soft lamp up and to the left on matte plastic.
 * `sb-round` turns a flat shape into a round piece: lit on the left, in
 * shade on the right.
 */
const DEFS =
  '<defs>' +
  '<linearGradient id="sb-shine" x1="0" x2="1" y1="0" y2="1">' +
  '<stop offset="0" stop-color="#fff" stop-opacity="0.07"/>' +
  '<stop offset="0.5" stop-color="#fff" stop-opacity="0"/>' +
  '<stop offset="1" stop-color="#000" stop-opacity="0.08"/>' +
  '</linearGradient>' +
  '<linearGradient id="sb-round" x1="0" x2="1" y1="0" y2="0">' +
  '<stop offset="0" stop-color="#000" stop-opacity="0.06"/>' +
  '<stop offset="0.22" stop-color="#fff" stop-opacity="0.16"/>' +
  '<stop offset="0.5" stop-color="#fff" stop-opacity="0"/>' +
  '<stop offset="0.85" stop-color="#000" stop-opacity="0.24"/>' +
  '<stop offset="1" stop-color="#000" stop-opacity="0.34"/>' +
  '</linearGradient>' +
  '<linearGradient id="sb-top" x1="0" x2="0" y1="1" y2="0">' +
  '<stop offset="0" stop-color="#fff" stop-opacity="0.14"/>' +
  '<stop offset="1" stop-color="#fff" stop-opacity="0"/>' +
  '</linearGradient>' +
  '<linearGradient id="sb-side" x1="0" x2="1" y1="0" y2="0">' +
  '<stop offset="0" stop-color="#000" stop-opacity="0"/>' +
  '<stop offset="1" stop-color="#000" stop-opacity="0.16"/>' +
  '</linearGradient>' +
  '<linearGradient id="sb-metal" x1="0" x2="1" y1="0" y2="0">' +
  '<stop offset="0" stop-color="#000" stop-opacity="0.12"/>' +
  '<stop offset="0.24" stop-color="#fff" stop-opacity="0.3"/>' +
  '<stop offset="0.42" stop-color="#fff" stop-opacity="0.06"/>' +
  '<stop offset="0.8" stop-color="#000" stop-opacity="0.24"/>' +
  '<stop offset="1" stop-color="#000" stop-opacity="0.4"/>' +
  '</linearGradient>' +
  '<radialGradient id="sb-shade" cx="0.5" cy="0.5" r="0.5">' +
  '<stop offset="0" stop-color="#000" stop-opacity="0.35"/>' +
  '<stop offset="1" stop-color="#000" stop-opacity="0"/>' +
  '</radialGradient>' +
  '<radialGradient id="sb-ball" cx="0.36" cy="0.32" r="0.75">' +
  '<stop offset="0" stop-color="#fff" stop-opacity="0.2"/>' +
  '<stop offset="0.55" stop-color="#fff" stop-opacity="0"/>' +
  '<stop offset="1" stop-color="#000" stop-opacity="0.34"/>' +
  '</radialGradient>' +
  '<radialGradient id="sb-glass" cx="0.4" cy="0.35" r="0.7">' +
  '<stop offset="0" stop-color="#fff" stop-opacity="0.12"/>' +
  '<stop offset="1" stop-color="#000" stop-opacity="0.12"/>' +
  '</radialGradient>' +
  '</defs>';

const rect = (x: number, y: number, w: number, h: number, rest: string) =>
  `<rect x="${n(x)}" y="${n(y)}" width="${n(Math.max(0, w))}" height="${n(Math.max(0, h))}" ${rest}/>`;

const points = (pts: readonly Pt[]) => pts.map(([x, y]) => `${n(x)},${n(y)}`).join(' ');
const polygon = (pts: readonly Pt[], rest: string) => `<polygon points="${points(pts)}" ${rest}/>`;

/** Where a point of the front plane lands when it is `z` deep (0 front, 1 back). */
const at = (f: Frame, x: number, y: number, z: number): Pt => [x + z * f.dx, y - z * f.dy];

/** How a face turned this way is lit: up is brighter, right is darker. */
function faceTone(nx: number, ny: number): number {
  const length = Math.hypot(nx, ny);
  return TOP_LIGHT * Math.max(0, -ny / length) + SIDE_SHADE * Math.max(0, nx / length);
}

/**
 * A solid piece: the convex outline `pts` on the front plane, pushed back
 * from depth `z0` to `z1`. The faces that turn to the viewer (up or right)
 * are drawn with their own light, then the front face over them.
 */
function prism(f: Frame, pts: readonly Pt[], color: string, z0 = 0, z1 = 1): string {
  let area = 0;
  pts.forEach(([x, y], i) => {
    const [x2, y2] = pts[(i + 1) % pts.length];
    area += x * y2 - x2 * y;
  });
  const turn = area >= 0 ? 1 : -1;
  const near = pts.map(([x, y]) => at(f, x, y, z0));
  const far = pts.map(([x, y]) => at(f, x, y, z1));
  let faces = '';
  let highlights = '';
  pts.forEach(([x, y], i) => {
    const j = (i + 1) % pts.length;
    const nx = turn * (pts[j][1] - y);
    const ny = -turn * (pts[j][0] - x);
    if (nx * f.dx - ny * f.dy <= 1e-9) return;
    const tone = shade(color, faceTone(nx, ny));
    const face = [near[i], near[j], far[j], far[i]];
    faces += polygon(face, `fill="${tone}" ${outline(tone, f)}`) + polygon(face, `fill="url(#sb-${ny < 0 ? 'top' : 'side'})"`);
    // A top face meets the front in a rounded edge that catches the light.
    if (ny < 0) highlights += `<line x1="${n(near[i][0])}" y1="${n(near[i][1])}" x2="${n(near[j][0])}" y2="${n(near[j][1])}" stroke="#fff" stroke-opacity="0.4" stroke-width="${n(f.sw * 0.9)}" stroke-linecap="round"/>`;
  });
  return `<g ${f.fx}>${faces}${polygon(near, `fill="${color}"`)}${polygon(near, 'fill="url(#sb-shine)"')}</g>${polygon(near, `fill="none" ${outline(color, f)}`)}${highlights}`;
}

/** A brick: a box from (x0, y0) to (x1, y1) on the front, from `z0` to `z1` deep. */
const box = (f: Frame, x0: number, y0: number, x1: number, y1: number, color: string, z0 = 0, z1 = 1) =>
  prism(f, [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], color, z0, z1);

/** A thin printed tile standing a little proud of the front face. */
const tile = (f: Frame, x: number, y: number, w: number, h: number, color: string) => box(f, x, y, x + w, y + h, color, -0.05, 0);

export { partColors };
const P = partColors;

/** A layer of a stack: its color and its share of the stack's height. */
type Layer = readonly [color: string, share: number];

/**
 * Bricks stacked on each other, top layer first, filling the part from
 * `from` down to `to`. The bottom layer is drawn first, so each layer hides
 * the top of the one under it and only the top layer shows its top.
 */
function stack(f: Frame, layers: readonly Layer[], from = 0, to = f.h, x0 = 0, x1 = f.w, z0 = 0, z1 = 1): string {
  const total = layers.reduce((sum, [, share]) => sum + share, 0);
  const tops: number[] = [];
  let y = from;
  for (const [, share] of layers) {
    tops.push(y);
    y += ((to - from) * share) / total;
  }
  let out = '';
  for (let i = layers.length - 1; i >= 0; i--) {
    const bottom = i + 1 < layers.length ? tops[i + 1] : to;
    out += box(f, x0, tops[i], x1, bottom, layers[i][0], z0, z1);
  }
  return out;
}

/** Four bricks to a grid row: the top one `top`, the others `rest`. */
function bricks(f: Frame, top: string, rest = top): string {
  return stack(f, Array.from({ length: f.rows * 4 }, (_, i): Layer => [i === 0 ? top : rest, 1]));
}

/** A round stud standing on a top face at (cx, baseY): a soft shadow, a short cylinder and a lit round top. */
function stud(f: Frame, cx: number, baseY: number, r: number, height: number, color: string): string {
  const ry = r * ROUND;
  const top = baseY - height;
  const d = `M${n(cx - r)} ${n(top)} L${n(cx - r)} ${n(baseY)} A${n(r)} ${n(ry)} 0 0 0 ${n(cx + r)} ${n(baseY)} L${n(cx + r)} ${n(top)} Z`;
  return (
    `<ellipse cx="${n(cx + r * 0.25)}" cy="${n(baseY + ry * 0.15)}" rx="${n(r * 1.3)}" ry="${n(ry * 1.3)}" fill="url(#sb-shade)"/>` +
    `<path d="${d}" fill="${shade(color, -0.1)}"/><path d="${d}" fill="url(#sb-round)"/>` +
    `<path d="${d}" fill="none" ${outline(color, f)}/>` +
    `<ellipse cx="${n(cx)}" cy="${n(top)}" rx="${n(r)}" ry="${n(ry)}" fill="${shade(color, TOP_LIGHT)}" ${outline(color, f)}/>` +
    `<ellipse cx="${n(cx - r * 0.2)}" cy="${n(top - ry * 0.15)}" rx="${n(r * 0.55)}" ry="${n(ry * 0.5)}" fill="#fff" fill-opacity="0.16"/>`
  );
}

/**
 * Four by four round studs per column on the top face of a part, where the
 * part above clicks on; the back row first. A `narrow` top has only the
 * middle two by two, like the plate on top of the capsule.
 */
function topStuds(f: Frame, columns: number, color: string, narrow = false): string {
  const r = f.cell * 0.075;
  const height = Math.max(1, f.cell * 0.05);
  const spots = narrow ? [0.375, 0.625] : [0.125, 0.375, 0.625, 0.875];
  let out = '';
  for (const z of [...spots].reverse()) {
    for (let c = 0; c < columns; c++) {
      for (const t of spots) {
        const [cx, cy] = at(f, (c + t) * f.cell, 0, z);
        out += stud(f, cx, cy, r, height, color);
      }
    }
  }
  return out;
}

/**
 * The coupler under a part that takes another part below it: a slightly
 * smaller dark grey plate, the same on every part so it reads at a glance,
 * from `f.h` down to `bottom`, with one dark slot per column on its front
 * where the studs of the part below click in. A `narrow` coupler is half a
 * column wide and half as deep, for a part that sits on a small 2×2 top.
 */
function socket(f: Frame, bottom: number, columns: number, narrow = false): string {
  const inset = f.cell * (narrow ? 0.25 : 0.08);
  const [z0, z1] = narrow ? [0.25, 0.75] : [0.1, 0.9];
  const slot = narrow ? 0.34 : 0.18;
  const collarH = bottom - f.h;
  const [ox, oy] = at(f, 0, 0, z0);
  let holes = '';
  for (let i = 0; i < columns; i++) {
    holes += rect(ox + i * f.cell + f.cell * slot, oy + f.h + collarH * 0.35, f.cell * (1 - 2 * slot), collarH * 0.4, `rx="${n(collarH * 0.15)}" fill="${shade(P.darkGray, -0.62)}"`);
  }
  return box(f, inset, f.h - f.sw, f.w - inset, bottom, P.darkGray, z0, z1) + holes;
}

/** A small round lamp on the front face (`z` deep): a domed colored light with a soft rim. */
function lamp(f: Frame, cx: number, cy: number, r: number, color: string, z = 0): string {
  const [x, y] = at(f, cx, cy, z);
  return (
    `<circle cx="${n(x)}" cy="${n(y)}" r="${n(r * 1.18)}" fill="${shade(color, -0.55)}" fill-opacity="0.6"/>` +
    `<circle cx="${n(x)}" cy="${n(y)}" r="${n(r)}" fill="${color}" ${outline(color, f)}/>` +
    `<circle cx="${n(x)}" cy="${n(y)}" r="${n(r)}" fill="url(#sb-ball)"/>`
  );
}

/** A profile of a round piece, top to bottom: the height on its axis and its radius there. */
type Profile = readonly (readonly [y: number, r: number])[];

/**
 * A smooth round piece turned on a lathe, like a cone, a bell or a nozzle:
 * its axis runs through (cx, z) in the part's depth and `profile` gives its
 * radius from top to bottom. Shaded as a round body, lit on the left;
 * `metal` gives it the soft sheen of a matte metal bell, `cap` shows its
 * flat round top.
 */
function lathe(f: Frame, cx: number, z: number, profile: Profile, color: string, metal = false, cap = false): string {
  const [x] = at(f, cx, 0, z);
  const lift = z * f.dy;
  const [yTop, rTop] = profile[0];
  const [yBot, rBot] = profile[profile.length - 1];
  const left = profile.map(([y, r]) => `L${n(x - r)} ${n(y - lift)}`).join(' ');
  const right = [...profile].reverse().map(([y, r]) => `L${n(x + r)} ${n(y - lift)}`).join(' ');
  const d =
    `M${n(x)} ${n(yTop - lift)} ${left} ` +
    `A${n(rBot)} ${n(Math.max(0.1, rBot * ROUND))} 0 0 0 ${n(x + rBot)} ${n(yBot - lift)} ${right} Z`;
  const lid = cap ? `<ellipse cx="${n(x)}" cy="${n(yTop - lift)}" rx="${n(rTop)}" ry="${n(Math.max(0.1, rTop * ROUND))}" fill="${shade(color, TOP_LIGHT)}" ${outline(color, f)}/>` : '';
  return `<g ${f.fx}><path d="${d}" fill="${color}"/><path d="${d}" fill="url(#sb-${metal ? 'metal' : 'round'})"/></g><path d="${d}" fill="none" ${outline(color, f)}/>${lid}`;
}

/** A straight round piece from `yTop` to `yBot`, narrowing from `rBot` to `rTop`. */
const round = (f: Frame, cx: number, z: number, yTop: number, yBot: number, rTop: number, rBot: number, color: string, cap = true) =>
  lathe(f, cx, z, [[yTop, rTop], [yBot, rBot]], color, false, cap);

/** Samples a smooth profile: `radius(t)` for t from 0 (top) to 1 (bottom), between `top` and `bottom`. */
function curve(top: number, bottom: number, radius: (t: number) => number, steps = 10): Profile {
  return Array.from({ length: steps + 1 }, (_, i) => [top + ((bottom - top) * i) / steps, radius(i / steps)] as const);
}

/** A ball centered at (cx, cy) on the front plane, `z` deep. */
function ball(f: Frame, cx: number, cy: number, z: number, r: number, color: string): string {
  const [x, y] = at(f, cx, cy, z);
  return (
    `<g ${f.fx}><circle cx="${n(x)}" cy="${n(y)}" r="${n(r)}" fill="${color}"/><circle cx="${n(x)}" cy="${n(y)}" r="${n(r)}" fill="url(#sb-ball)"/></g>` +
    `<circle cx="${n(x)}" cy="${n(y)}" r="${n(r)}" fill="none" ${outline(color, f)}/>`
  );
}

/** The 3D height on the axis at which a round bottom of radius `r`, `z` deep, just touches the bottom of the picture. */
const restingOn = (f: Frame, z: number, r: number) => f.h - f.sw / 2 + z * f.dy - r * ROUND;

/** A soft shadow where a round piece hangs under a plate, so the two read as touching. */
function contactShadow(f: Frame, cx: number, z: number, y: number, r: number): string {
  const [x, sy] = at(f, cx, y, z);
  return `<ellipse cx="${n(x)}" cy="${n(sy)}" rx="${n(r)}" ry="${n(r * ROUND * 1.4)}" fill="url(#sb-shade)"/>`;
}

/**
 * One engine bell, its axis at (cx, z): a smooth matte metal or plastic bell
 * flaring from `neck` to `out` (radii) from `top` down to the bottom of the
 * part, with a thick rounded lip at the rim. `flare` above 1 curves the bell
 * out wide at the bottom.
 */
function bell(f: Frame, cx: number, z: number, top: number, neck: number, out: number, flare: number, color: string, metal = true): string {
  const rim = restingOn(f, z, out);
  const lip = Math.max(0.8, (rim - top) * 0.08);
  const radius = (t: number) => neck + (out - neck) * Math.pow(t, flare);
  return (
    lathe(f, cx, z, curve(top, rim - lip, (t) => radius((t * (rim - lip - top)) / (rim - top))), color, metal) +
    lathe(f, cx, z, [[rim - lip, radius(1 - lip / (rim - top)) * 1.04], [rim, out * 1.04]], shade(color, -0.15), metal) +
    contactShadow(f, cx, z, top, neck * 1.1)
  );
}

/** The top plate of an engine: one plate of bricks, its studs on top. */
const plate = (f: Frame, height: number, color: string) => stack(f, [[color, 1]], 0, height);

/** Round lamps in a row on the front face of an engine block, at height `y`. */
const lamps = (f: Frame, y: number, xs: readonly number[], r: number) => xs.map((x) => lamp(f, f.w * x, y, r, P.red)).join('');

/**
 * A heavy engine: a dark grey block with red lamps on its front and four
 * fat black nozzles under it, two at the back and two in front. A `wide`
 * engine has a lower block with a yellow band and four lamps.
 */
function blockEngine(f: Frame, wide: boolean): string {
  const blockH = f.h - f.cell * 0.85;
  const bandH = wide ? f.cell * 0.13 : 0;
  const out = f.w * 0.22;
  const nozzles = (z: number, color: string) => [0.29, 0.71].map((x) => bell(f, f.w * x, z, blockH, out * 0.55, out, 1.5, color, false)).join('');
  const body = wide
    ? stack(f, [[P.darkGray, 1], [P.darkGray, 1]], 0, blockH - bandH) + stack(f, [[P.yellow, 1]], blockH - bandH, blockH)
    : stack(f, [[P.darkGray, 1], [P.darkGray, 1]], 0, blockH);
  return (
    nozzles(0.74, shade(P.black, 0.05)) +
    nozzles(0.28, P.black) +
    body +
    lamps(f, wide ? (blockH - bandH) * 0.75 : blockH * 0.7, wide ? [0.16, 0.38, 0.6, 0.82] : [0.28, 0.72], f.w * (wide ? 0.075 : 0.12))
  );
}

/**
 * A slope brick molded as one piece, used as a tail fin: a tall red wedge,
 * straight on the rocket's side and sloping down to the outside, thinner
 * than a brick so it stands in the middle of the rocket's depth.
 * `mirrored` draws the right-hand fin; the light still comes from the left.
 */
function fin(f: Frame, mirrored: boolean): string {
  const mx = (x: number) => (mirrored ? f.w - x : x);
  const s = f.sw / 2;
  const pts: Pt[] = [
    [mx(f.w - s), f.h * 0.04],
    [mx(f.w - s), f.h - s],
    [mx(s), f.h - s],
    [mx(s), f.h * 0.78],
    [mx(f.w * 0.62), f.h * 0.04],
  ];
  return prism(f, pts, P.red, 0.25, 0.75) + finClips(f, mirrored);
}

/**
 * The coupler that holds a fin on the rocket: a grey clip block on the fin's
 * body side, one per grid row, with its open jaw facing the body it grips.
 */
function finClips(f: Frame, mirrored: boolean): string {
  const rowH = f.h / f.rows;
  const w = f.cell * 0.32;
  const h = Math.min(rowH * 0.45, f.cell * 0.45);
  const jawW = w * 0.34;
  const jawH = h * 0.6;
  const [ox, oy] = at(f, 0, 0, 0.2);
  let out = '';
  for (let r = 0; r < f.rows; r++) {
    const y = r * rowH + (rowH - h) / 2;
    const x = mirrored ? f.sw / 2 : f.w - f.sw / 2 - w;
    const jawX = mirrored ? x : x + w - jawW;
    out +=
      box(f, x, y, x + w, y + h, P.darkGray, 0.2, 0.8) +
      rect(ox + jawX, oy + y + (h - jawH) / 2, jawW, jawH, `rx="${n(jawW * 0.3)}" fill="${shade(P.darkGray, -0.62)}"`);
  }
  return out;
}

/**
 * Side couplers: a dark grey cube standing proud on both side edges, with a
 * yellow ring around a dark hole on its front, the part that lets go at
 * separation. They grip the side pin of the core part beside a booster separator.
 */
function sideCouplers(f: Frame): string {
  const w = f.cell * 0.26;
  const y = (f.h - w) / 2;
  return [f.cell * 0.02, f.w - f.cell * 0.02 - w]
    .map((x) => {
      const [cx, cy] = at(f, x + w / 2, y + w / 2, -0.1);
      return (
        box(f, x, y, x + w, y + w, P.darkGray, -0.1, 0.2) +
        `<circle cx="${n(cx)}" cy="${n(cy)}" r="${n(w * 0.34)}" fill="${P.yellow}" ${outline(P.yellow, f)}/>` +
        `<circle cx="${n(cx)}" cy="${n(cy)}" r="${n(w * 0.18)}" fill="${P.black}"/>`
      );
    })
    .join('');
}

/**
 * The pointed top of a side booster: the inner edge runs straight up along
 * the core, the outer edge leans in to a rounded tip, the joint that pushes
 * on the core. Slope pieces in the side booster's white and orange.
 * `mirrored` draws the one right of the core.
 */
function strapOnCone(f: Frame, mirrored: boolean): string {
  const mx = (x: number) => (mirrored ? f.w - x : x);
  const inner = f.w;
  const outerAt = (t: number) => f.w * 0.62 * t;
  const tipY = f.sw * 2 + f.w * 0.1;
  const pieces = 4;
  let out = '';
  for (let k = 0; k < pieces; k++) {
    const yb = f.h - ((f.h - tipY) * k) / pieces;
    const yt = f.h - ((f.h - tipY) * (k + 1)) / pieces;
    const tb = k / pieces;
    const tt = (k + 1) / pieces;
    const pts: Pt[] = [[mx(outerAt(tb)), yb], [mx(inner), yb], [mx(inner), yt], [mx(outerAt(tt)), yt]];
    out += prism(f, pts, k === 1 ? P.orange : P.white);
  }
  return out + ball(f, mx((outerAt(1) + inner) / 2), tipY, 0.5, Math.max(0.8, f.w * 0.13), P.white);
}

/** A red cone like a toy cone piece: straight sides, a small flat top and a thin lip at the base, from `top` down to `base`. */
function redCone(f: Frame, top: number, base: number): string {
  const lip = Math.max(1, f.cell * 0.08);
  const tip = (base - top) * 0.03;
  return (
    round(f, f.w / 2, 0.5, base - lip, base, f.w * 0.47, f.w * 0.47, shade(P.red, -0.08)) +
    lathe(f, f.w / 2, 0.5, [[top, f.w * 0.06], [top + tip, f.w * 0.1], [base - lip, f.w * 0.44]], P.red, false, true)
  );
}

/**
 * The nose cone, from square bricks like its 3D model: a red course, slopes
 * leaning in from four studs to two, a column of 2×2 bricks and a pointed tip.
 */
function squareNose(f: Frame): string {
  const [x0, x1] = [f.w * 0.25, f.w * 0.75];
  return (
    box(f, 0, f.h * 0.875, f.w, f.h, shade(P.red, -0.08)) +
    prism(f, [[0, f.h * 0.875], [x0, f.h * 0.625], [x1, f.h * 0.625], [f.w, f.h * 0.875]], P.red) +
    box(f, x0, f.h * 0.25, x1, f.h * 0.625, P.red, 0.25, 0.75) +
    prism(f, [[x0, f.h * 0.25], [f.w / 2, f.h * 0.02], [x1, f.h * 0.25]], P.red, 0.25, 0.75)
  );
}

/** The block pilot's head, as on the sign-in screen. */
const PILOT_SKIN = '#a6b45c';
/** The heat shield's rim and its scorched dome. */
const SHIELD_CHARRED = '#2e211a';
const SHIELD_RUST = '#7a3b1a';

const painters: Record<SpriteKind, Painter> = {
  // A grey brick with a dark band and three round lamps (red, yellow, green): the guidance core.
  guidance: (f) => {
    const band = f.h * 0.34;
    return (
      stack(f, [[P.lightGray, 0.3], [P.darkGray, 0.4], [P.lightGray, 0.3]]) +
      [P.red, P.yellow, P.green].map((color, i) => lamp(f, f.w * (0.25 + i * 0.25), f.h * 0.3 + band * 0.5, f.w * 0.09, color)).join('')
    );
  },
  // A white brick with a printed screen showing the green computer board: the autopilot.
  'rule-chip': (f) => {
    const px = f.w * 0.16;
    const pw = f.w * 0.68;
    const py = f.h * 0.18;
    const ph = f.h * 0.64;
    const s = Math.min(pw, ph) * 0.42;
    const [ox, oy] = at(f, 0, 0, -0.05);
    const cx = ox + f.w / 2;
    const cy = oy + py + ph * 0.58;
    const legs = [-1, 0, 1].map((i) => rect(cx - s / 2 - s * 0.18, cy + i * s * 0.28 - s * 0.05, s * 1.36, s * 0.1, `fill="${P.yellow}"`)).join('');
    return (
      bricks(f, P.white) +
      tile(f, px, py, pw, ph, P.black) +
      rect(ox + px + f.sw * 1.2, oy + py + f.sw * 1.2, pw - 2.4 * f.sw, ph - 2.4 * f.sw, `rx="${n(f.sw * 0.6)}" fill="${P.green}"`) +
      legs +
      rect(cx - s / 2, cy - s / 2, s, s, `rx="${n(s * 0.1)}" fill="${P.black}"`) +
      lamp(f, px + pw * 0.24, py + ph * 0.2, Math.max(1, f.w * 0.05), P.red, -0.05) +
      lamp(f, px + pw * 0.76, py + ph * 0.2, Math.max(1, f.w * 0.05), shade(P.green, 0.4), -0.05)
    );
  },
  // A blue brick on white bricks: the fuel tank.
  'fuel-tank': (f) => bricks(f, P.blue, P.white),
  // A light grey plate with a round dark grey joint under it and a gold bell.
  engine: (f) => {
    const plateH = f.cell * 0.3;
    const c = f.cell;
    const w = f.w;
    // A short bell needs a taller dark housing above it to fill the two rows of the part.
    const housing: Profile = [
      [plateH - f.dy * 0.5, w * 0.3],
      [f.h - c * 1.05, w * 0.3],
      [f.h - c * 0.97, w * 0.27],
      [f.h - c * 0.9, w * 0.21],
    ];
    return (
      bell(f, w / 2, 0.5, f.h - c * 0.94, w * 0.21, w * 0.47, 1.3, P.gold) +
      lathe(f, w / 2, 0.5, housing, P.darkGray) +
      contactShadow(f, w / 2, 0.5, plateH, w * 0.3) +
      plate(f, plateH, P.lightGray)
    );
  },
  // A blue plate over a silver bell pinched in the middle, like an hourglass: the engine made for vacuum.
  'vacuum-engine': (f) => {
    const plateH = f.cell * 0.26;
    const waist = plateH + (f.h - plateH) * 0.34;
    return (
      bell(f, f.w / 2, 0.5, waist, f.w * 0.12, f.w * 0.45, 1.6, P.silver) +
      lathe(f, f.w / 2, 0.5, curve(plateH - f.dy * 0.5, waist + 0.5, (t) => f.w * (0.3 - 0.18 * Math.pow(t, 0.7))), P.silver, true) +
      contactShadow(f, f.w / 2, 0.5, plateH, f.w * 0.32) +
      plate(f, plateH, P.blue)
    );
  },
  'fin-left': (f) => fin(f, false),
  'fin-right': (f) => fin(f, true),
  // A red cone on the socket.
  'nose-cone': (f) => squareNose(f),
  // Black, yellow and black plates: the bolts that let go between stages.
  decoupler: (f) => stack(f, [[P.black, 0.38], [P.yellow, 0.24], [P.black, 0.38]]),
  // A yellow brick with a small grey hatch and a red lamp: the science box.
  payload: (f) => {
    const [ox, oy] = at(f, 0, 0, -0.05);
    return (
      bricks(f, P.yellow) +
      tile(f, f.w * 0.24, f.h * 0.3, f.w * 0.52, f.h * 0.44, P.lightGray) +
      lamp(f, f.w * 0.38, f.h * 0.52, Math.max(1, f.w * 0.07), P.red, -0.05) +
      rect(ox + f.w * 0.56, oy + f.h * 0.42, f.w * 0.08, f.h * 0.2, `rx="0.5" fill="${P.darkGray}"`)
    );
  },
  // A small square adapter plate with a polished ball on it and four long antennas swept back: the first satellite.
  satellite: (f) => {
    const plateH = f.h * 0.2;
    const r = Math.min(f.w * 0.2, f.h * 0.26);
    const cx = f.w / 2;
    const cy = f.h * 0.4;
    const antenna = (dir: number, spread: number, z: number) => {
      const [x0, y0] = at(f, cx + dir * r * 0.55, cy + r * 0.4, 0.5);
      const [x1, y1] = at(f, cx + dir * f.w * spread, f.h - f.sw, z);
      return (
        `<line x1="${n(x0)}" y1="${n(y0)}" x2="${n(x1)}" y2="${n(y1)}" stroke="${P.lightGray}" stroke-width="${n(Math.max(0.5, f.sw * 0.7))}" stroke-linecap="round"/>` +
        `<circle cx="${n(x1)}" cy="${n(y1)}" r="${n(Math.max(0.5, f.sw * 0.6))}" fill="${P.darkGray}"/>`
      );
    };
    const [sx, sy] = at(f, cx, cy, 0.5);
    return (
      box(f, f.w * 0.2, f.h - plateH, f.w * 0.8, f.h, P.darkGray, 0.2, 0.8) +
      antenna(-1, 0.3, 0.85) +
      antenna(1, 0.3, 0.85) +
      ball(f, cx, cy, 0.5, r, P.silver) +
      // The seam where the two halves of the ball are joined.
      `<path d="M${n(sx - r)} ${n(sy)} A${n(r)} ${n(r * ROUND)} 0 0 0 ${n(sx + r)} ${n(sy)}" fill="none" stroke="${shade(P.silver, -0.4)}" stroke-width="${n(f.sw * 0.5)}"/>` +
      antenna(-1, 0.47, 0.15) +
      antenna(1, 0.47, 0.15)
    );
  },
  // A hollow shield: a skirt of white bricks around the bay at the bottom, then a red cone.
  shield: (f) => {
    const skirtTop = f.h - f.h / f.rows;
    return stack(f, [[P.white, 1], [P.white, 1]], skirtTop) + redCone(f, f.sw, skirtTop);
  },
  // The long core tank: a blue brick on white bricks, like the other tanks.
  'core-tank': (f) => bricks(f, P.blue, P.white),
  'core-engine': (f) => blockEngine(f, false),
  'strap-on-cone-left': (f) => strapOnCone(f, false),
  'strap-on-cone-right': (f) => strapOnCone(f, true),
  // A white side booster: three white bricks and an orange one on every grid row.
  'strap-on-tank': (f) => stack(f, Array.from({ length: f.rows * 4 }, (_, i): Layer => (i % 4 === 3 ? [P.orange, 0.7] : [P.white, 1]))),
  // A stage separator for side boosters: the black and yellow plates, with a side coupler on each side.
  'booster-separator': (f) => painters.decoupler(f) + sideCouplers(f),
  'strap-on-engine': (f) => blockEngine(f, true),
  // The parachute, packed: a small 2×2 pack of white bricks with an orange band under a red and white roof.
  parachute: (f) => {
    const [x0, x1] = [f.w * 0.25, f.w * 0.75];
    return (
      box(f, x0, f.h * 0.62, x1, f.h, P.white, 0.25, 0.75) +
      box(f, x0, f.h * 0.52, x1, f.h * 0.62, P.orange, 0.25, 0.75) +
      prism(f, [[x0, f.h * 0.52], [f.w / 2, f.h * 0.22], [x1, f.h * 0.52]], P.red, 0.25, 0.75)
    );
  },
  // The heat shield, the bottom of the capsule: a grey plate on white bricks, a black and a rust plate,
  // then the blunt charred shield, narrowing to the bottom.
  'heat-shield': (f) =>
    prism(f, [[0, f.h * 0.67], [f.w, f.h * 0.67], [f.w * 0.85, f.h], [f.w * 0.15, f.h]], SHIELD_CHARRED) +
    stack(f, [[P.lightGray, 1], [P.white, 3], [P.black, 1], [SHIELD_RUST, 1]], 0, f.h * 0.67),
  // Square white bricks round a window where the block pilot looks out (green square head, black eyes),
  // on a dark plate, then a cone of slopes up to a grey 2×2 plate.
  capsule: (f) => {
    const rim = f.h * 0.06;
    const shoulder = f.h * 0.42;
    const plate = f.h * 0.05;
    const [wx, wy] = at(f, f.w * 0.25, f.h * 0.52, 0);
    const ww = f.w * 0.5;
    const wh = f.h * 0.3;
    const head = ww * 0.5;
    const hx = wx + (ww - head) / 2;
    const hy = wy + wh - head * 1.1;
    const eye = head * 0.18;
    return (
      box(f, 0, f.h - rim, f.w, f.h, P.darkGray) +
      box(f, 0, shoulder, f.w, f.h - rim, P.white) +
      prism(f, [[0, shoulder], [f.w * 0.25, plate * 2], [f.w * 0.75, plate * 2], [f.w, shoulder]], P.white) +
      box(f, f.w * 0.25, plate, f.w * 0.75, plate * 2, P.white, 0.25, 0.75) +
      box(f, f.w * 0.25, 0, f.w * 0.75, plate, P.lightGray, 0.25, 0.75) +
      rect(wx, wy, ww, wh, `rx="${n(f.sw)}" fill="${shade(P.darkGray, -0.3)}"`) +
      rect(wx + f.sw * 0.6, wy + f.sw * 0.6, ww - f.sw * 1.2, wh - f.sw * 1.2, `fill="#7cc4f0"`) +
      rect(hx, hy, head, head, `fill="${PILOT_SKIN}"`) +
      rect(hx + head * 0.2, hy + head * 0.38, eye, eye, `fill="${P.black}"`) +
      rect(hx + head * 0.62, hy + head * 0.38, eye, eye, `fill="${P.black}"`)
    );
  },
  // A dark grey pack over a small dark bell: the retro rocket.
  retro: (f) =>
    lathe(f, f.w / 2, 0.5, curve(f.h * 0.5, f.h, (t) => f.w * (0.14 + 0.2 * t)), P.darkGray, true) +
    stack(f, [[P.darkGray, 0.7], [P.yellow, 0.3]], 0, f.h * 0.55),
};

/** The color of the studs on top of a part: the color of its top layer of bricks. */
const studColors: Record<SpriteKind, string> = {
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
  capsule: P.lightGray,
  retro: P.darkGray,
};

/**
 * How tall the socket under a part is, in pixels. Only parts that take any
 * part below them have one; a thin part, like a separator, has a thinner one.
 */
export const socketHeight = (definition: PartDefinition, cell: number) =>
  definition.attach.bottom === true ? Math.max(1, Math.round(cell * Math.min(1, definition.size.height) * 0.16)) : 0;

let renderer3D: PartRenderer3D | null | undefined;

/**
 * Picks how parts are drawn: in true 3D with this renderer, or flat (null).
 * By default the parts are drawn in 3D whenever the browser has WebGL.
 */
export function useRenderer3D(renderer: PartRenderer3D | null | undefined): void {
  renderer3D = renderer;
}

function threeD(): PartRenderer3D | null {
  if (renderer3D === undefined) {
    const surface = createWebglSurface();
    renderer3D = surface ? new PartRenderer3D(surface) : null;
  }
  return renderer3D;
}

function render(definition: PartDefinition, w: number, h: number, cell: number): PartSprite {
  const { dx, dy } = depthOf(cell);
  const up = dy + studRoom(cell);
  const solid = threeD();
  if (solid) {
    const png = solid.draw({
      kind: definition.sprite,
      cell,
      w,
      h,
      socket: socketHeight(definition, cell),
      rows: definition.size.height,
      columns: definition.size.width,
      studs: definition.attach.top,
      dx,
      dy,
      up,
    });
    const width = n(w + dx);
    const height = n(h + up);
    const svg =
      `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">` +
      `<image href="${png}" width="${width}" height="${height}" preserveAspectRatio="none"/></svg>`;
    return { svg, url: png, width, height, offsetX: 0, offsetY: up };
  }
  const sw = Math.min(1.6, Math.max(0.5, cell * 0.05));
  const filter = plasticFilter(Math.min(3, Math.max(0.5, cell * 0.06)));
  const frame: Frame = { w, h: h - socketHeight(definition, cell), cell, rows: definition.size.height, sw, fx: `filter="url(#${filter.id})"`, dx, dy };
  const body =
    (frame.h < h ? socket(frame, h, definition.size.width, narrowSockets.has(definition.sprite)) : '') +
    painters[definition.sprite](frame) +
    (definition.attach.top ? topStuds(frame, definition.size.width, studColors[definition.sprite], definition.sprite === 'capsule') : '');
  const width = n(w + dx);
  const height = n(h + up);
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">` +
    DEFS.replace('</defs>', `${filter.svg}</defs>`) +
    `<g transform="translate(0 ${up})">${body}</g></svg>`;
  return { svg, url: `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`, width, height, offsetX: 0, offsetY: up };
}

/** The part at `cell` pixels per grid cell. */
export function partSprite(definition: PartDefinition, cell: number): PartSprite {
  return render(definition, definition.size.width * cell, definition.size.height * cell, cell);
}

/**
 * A chunky palette icon: tall parts are drawn squatter (at most 1.5× taller
 * than wide) so they read as bricks, not sticks, at small sizes.
 */
export function partIconUrl(definition: PartDefinition, box: number): string {
  const aspect = Math.min(1.5, Math.max(0.67, definition.size.height / definition.size.width));
  const h = aspect >= 1 ? box : box * aspect;
  const w = aspect >= 1 ? box / aspect : box;
  return render(definition, w, h, w / definition.size.width).url;
}
