import { depthOf } from './threeQuarterView';
import type { ResolvedPart } from '../../domain/assembly/Footprint';
import type { RocketAnalysis } from '../../domain/assembly/RocketAnalysis';
import { partSprite } from './partSprite';

export interface VesselImage {
  readonly image: HTMLImageElement;
  readonly width: number;
  readonly height: number;
  /** Pixels between the image's left edge and the rocket's first grid column (side connectors stick out). */
  readonly offsetX: number;
  /** Pixels between the image's top edge and the rocket's top grid row: the top faces and studs, seen from above. */
  readonly offsetY: number;
  /** The engines with nothing under them, where flames come out: middle of the bell, from the picture's center, and its width, in picture pixels. */
  readonly nozzles: readonly { readonly x: number; readonly y: number; readonly width: number }[];
}

/**
 * Side boosters that let go beside the rocket instead of below it. They fall
 * away to both sides: the picture is cut at the rocket's axis (`splitX`,
 * picture pixels from its left edge) and each half drifts off its own way.
 */
export interface BesideDrop {
  /** Picture pixels from the center of the rocket that keeps flying to the center of this piece. */
  readonly dx: number;
  readonly dy: number;
  readonly splitX: number;
}

export interface DroppedPiece extends VesselImage {
  /** Set for side boosters; stages below the rocket have none and fall from its tail. */
  readonly beside?: BesideDrop;
}

export interface VesselImages {
  /** The rocket after 0, 1, 2… stages have been dropped. */
  readonly byDropped: readonly VesselImage[];
  /** The same pictures once the shield has been let go (the same ones when the rocket has no shield). */
  readonly bareByDropped: readonly VesselImage[];
  /** The shield, as it falls away; undefined when the rocket has none. */
  readonly shieldPiece?: DroppedPiece;
  /** The piece that falls away at the 1st, 2nd… separation. */
  readonly droppedPieces: readonly DroppedPiece[];
  /** The rocket as it is at any moment, whatever it lost: the pictures above, and new ones drawn when needed. */
  readonly pictures: VesselPictures;
}

const keyOf = (parts: readonly ResolvedPart[]) => parts.map((p) => p.placed.uid).sort((a, b) => a - b).join(',');

/**
 * Pictures of the rocket by the parts it has. The ones known before the
 * flight are ready; one for parts it lost to the air is drawn the first time
 * it is needed, and until it has loaded the last picture shown stands in.
 */
export class VesselPictures {
  private readonly byParts = new Map<string, VesselImage>();
  private shown: VesselImage | undefined;

  constructor(private readonly cell: number) {}

  /** A picture already drawn of these parts. */
  add(parts: readonly ResolvedPart[], image: VesselImage): void {
    this.byParts.set(keyOf(parts), image);
  }

  /** The picture of these parts (or, while it loads, the last one shown). */
  of(parts: readonly ResolvedPart[]): VesselImage {
    const key = keyOf(parts);
    let image = this.byParts.get(key);
    if (!image) {
      image = compose(parts, this.cell);
      this.byParts.set(key, image);
    }
    if (image.image.complete || !this.shown) this.shown = image;
    return this.shown;
  }

  /** Parts torn off: they fall away from where they were, beside what keeps flying (`rest`). */
  piece(parts: readonly ResolvedPart[], rest: readonly ResolvedPart[]): DroppedPiece {
    const piece = compose(parts, this.cell);
    const own = box(parts, piece, this.cell);
    const other = box(rest, compose(rest, this.cell), this.cell);
    return { ...piece, beside: { dx: own.cx - other.cx, dy: own.cy - other.cy, splitX: Math.max(0, Math.min(piece.width, other.cx - own.left)) } };
  }
}

/** Pixels per grid cell of the rocket pictures in flight: sharp enough for the small bricks, scaled down to fit the screen. */
export const FLIGHT_CELL = 40;

/** Pictures of the rocket and of each stage that will fall away. */
export function buildVesselImages(analysis: RocketAnalysis, cell: number): VesselImages {
  const sections = analysis.sections;
  const flying = (dropped: number) => sections.slice(0, sections.length - dropped).flatMap((s) => s.parts);
  const byDropped = sections.map((_, dropped) => compose(flying(dropped), cell));
  const shield = analysis.connectedParts.filter((part) => part.definition.jettisonable);
  const bare = (dropped: number) => flying(dropped).filter((part) => !part.definition.jettisonable);
  const bareByDropped = shield.length === 0 ? byDropped : sections.map((_, dropped) => compose(bare(dropped), cell));
  const pictures = new VesselPictures(cell);
  sections.forEach((_, dropped) => {
    pictures.add(flying(dropped), byDropped[dropped]);
    pictures.add(bare(dropped), bareByDropped[dropped]);
  });
  return {
    byDropped,
    bareByDropped,
    pictures,
    shieldPiece: shield.length === 0 ? undefined : shieldPiece(shield, bare(0), bareByDropped[0], cell),
    droppedPieces: sections
      .slice(1)
      .reverse()
      .map((section, i): DroppedPiece => {
        const piece = compose(section.parts, cell);
        if (!section.strapOn) return piece;
        const rest = box(flying(i + 1), byDropped[i + 1], cell);
        const own = box(section.parts, piece, cell);
        return { ...piece, beside: { dx: own.cx - rest.cx, dy: own.cy - rest.cy, splitX: rest.cx - own.left } };
      }),
  };
}

/** The shield opens like a clamshell: its two halves swing away from the top of the rocket that keeps flying. */
function shieldPiece(shield: readonly ResolvedPart[], rocket: readonly ResolvedPart[], rocketImage: VesselImage, cell: number): DroppedPiece {
  const piece = compose(shield, cell);
  const rest = box(rocket, rocketImage, cell);
  const own = box(shield, piece, cell);
  return { ...piece, beside: { dx: own.cx - rest.cx, dy: own.cy - rest.cy, splitX: piece.width / 2 } };
}

/** Where a picture of these parts sits on the build grid, in pixels. */
function box(parts: readonly ResolvedPart[], image: VesselImage, cell: number): { left: number; cx: number; cy: number } {
  const left = Math.min(...parts.map((p) => p.left)) * cell - image.offsetX;
  const top = Math.min(...parts.map((p) => p.top)) * cell - image.offsetY;
  return { left, cx: left + image.width / 2, cy: top + image.height / 2 };
}

/** One picture of these parts, side connectors included. */
export function compose(parts: readonly ResolvedPart[], cell: number): VesselImage {
  const placed = drawOrder(parts).map((part) => ({ part, sprite: partSprite(part.definition, cell) }));
  const gridLeft = Math.min(...parts.map((p) => p.left));
  const top = Math.min(...parts.map((p) => p.top));
  const xOf = ({ part, sprite }: (typeof placed)[number]) => (part.left - gridLeft) * cell - sprite.offsetX;
  const yOf = ({ part, sprite }: (typeof placed)[number]) => (part.top - top) * cell - sprite.offsetY;
  const minX = Math.min(...placed.map(xOf));
  const minY = Math.min(...placed.map(yOf));
  const width = Math.ceil(Math.max(...placed.map((p) => xOf(p) + p.sprite.width)) - minX);
  const height = Math.ceil(Math.max(...placed.map((p) => yOf(p) + p.sprite.height)) - minY);
  const body = placed.map((p) => p.sprite.svg.replace('<svg ', `<svg x="${xOf(p) - minX}" y="${yOf(p) - minY}" `)).join('');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">${body}</svg>`;
  const image = new Image();
  flattenOnLoad(image, width, height);
  image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  const open = (part: ResolvedPart) =>
    !parts.some((other) => other !== part && other.top === part.bottom && other.left < part.right && part.left < other.right);
  // The axis of a bell is half way back, so it shows half the depth to the right and up.
  const { dx, dy } = depthOf(cell);
  const nozzles = parts
    .filter((part) => part.definition.engine && open(part))
    .map((part) => ({
      x: ((part.left + part.right) / 2 - gridLeft) * cell - minX - width / 2 + dx / 2,
      y: (part.bottom - top) * cell - minY - height / 2 - dy / 2,
      width: (part.right - part.left) * cell,
    }));
  return { image, width, height, offsetX: -minX, offsetY: -minY, nozzles };
}

/**
 * The order to draw parts in, seen in three-quarter view: the depth of every
 * part reaches up and to the right, behind the parts there, so lower parts
 * come first and, on one level, left before right. Hollow shells come last,
 * so a satellite in a shield's bay is hidden inside it.
 */
export function drawOrder(parts: readonly ResolvedPart[]): ResolvedPart[] {
  const solid = parts.filter((part) => !part.definition.bay);
  const shells = parts.filter((part) => part.definition.bay);
  const byDepth = (a: ResolvedPart, b: ResolvedPart) => b.bottom - a.bottom || a.left - b.left;
  return [...layered(solid.sort(byDepth)), ...layered(shells.sort(byDepth))];
}

/**
 * Puts a part before the ones that stand over its depth: the one right beside
 * it and the one right above it. Without this a side booster left of the core,
 * drawn after the core, would lay its right side over the core's front. The
 * input order breaks ties; parts that all wait on each other keep that order.
 */
function layered(parts: readonly ResolvedPart[]): ResolvedPart[] {
  const overlap = (a0: number, a1: number, b0: number, b1: number) => a0 < b1 && b0 < a1;
  const covers = (a: ResolvedPart, b: ResolvedPart) =>
    a !== b &&
    ((b.left === a.right && overlap(a.top, a.bottom, b.top, b.bottom)) || (b.bottom === a.top && overlap(a.left, a.right, b.left, b.right)));
  const waiting = new Map(parts.map((part) => [part, parts.filter((other) => covers(other, part)).length]));
  const left = [...parts];
  const out: ResolvedPart[] = [];
  while (left.length > 0) {
    const next = left.find((part) => waiting.get(part) === 0) ?? left[0]!;
    left.splice(left.indexOf(next), 1);
    out.push(next);
    for (const part of left) if (covers(next, part)) waiting.set(part, Math.max(0, waiting.get(part)! - 1));
  }
  return out;
}

/** Pixels per picture pixel when flattened, so the rocket stays sharp when the view zooms in a little. */
const FLAT_SCALE = 2;

/**
 * The plastic light is an SVG filter, too slow to run again on every frame
 * of a flight. Once the picture has loaded it is redrawn as plain pixels and
 * the image switches to those.
 */
export function flattenOnLoad(image: HTMLImageElement, width: number, height: number): void {
  image.onload = () => {
    image.onload = null;
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.ceil(width * FLAT_SCALE));
    canvas.height = Math.max(1, Math.ceil(height * FLAT_SCALE));
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
    image.src = canvas.toDataURL('image/png');
  };
}
