import type { PartCatalog } from '../parts/PartCatalog';
import type { PartDefinition } from '../parts/PartDefinition';
import type { PlacedPart } from './PlacedPart';

/** A placed part together with its definition and the cells it covers. */
export interface ResolvedPart {
  readonly placed: PlacedPart;
  readonly definition: PartDefinition;
  readonly left: number;
  readonly top: number;
  /** Exclusive. */
  readonly right: number;
  /** Exclusive. */
  readonly bottom: number;
}

export function resolvePart(placed: PlacedPart, catalog: PartCatalog): ResolvedPart {
  const definition = catalog.get(placed.partId);
  return {
    placed,
    definition,
    left: placed.x,
    top: placed.y,
    right: placed.x + definition.size.width,
    bottom: placed.y + definition.size.height,
  };
}

export function resolveParts(parts: readonly PlacedPart[], catalog: PartCatalog): ResolvedPart[] {
  return parts.map((part) => resolvePart(part, catalog));
}

export function rangesOverlap(aStart: number, aEnd: number, bStart: number, bEnd: number): boolean {
  return aStart < bEnd && bStart < aEnd;
}

export function footprintsOverlap(a: ResolvedPart, b: ResolvedPart): boolean {
  return rangesOverlap(a.left, a.right, b.left, b.right) && rangesOverlap(a.top, a.bottom, b.top, b.bottom);
}

export function coversCell(part: ResolvedPart, x: number, y: number): boolean {
  return x >= part.left && x < part.right && y >= part.top && y < part.bottom;
}

/** True when `inner` rides inside the hollow bay at the bottom of `shell` (a satellite under its shield). */
export function ridesInBay(inner: ResolvedPart, shell: ResolvedPart): boolean {
  const rows = shell.definition.bay?.rows ?? 0;
  return (
    inner.definition.fitsInBay === true &&
    inner.left >= shell.left &&
    inner.right <= shell.right &&
    inner.top >= shell.bottom - rows &&
    inner.bottom <= shell.bottom
  );
}

/** Two parts that would fill the same cells. A part riding inside a hollow bay does not clash with its shell. */
export function footprintsClash(a: ResolvedPart, b: ResolvedPart): boolean {
  return footprintsOverlap(a, b) && !ridesInBay(a, b) && !ridesInBay(b, a);
}
