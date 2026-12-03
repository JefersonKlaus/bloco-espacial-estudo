import { partDefinitions } from '../../data/parts';
import { twoStagePreset, type ShipPreset } from '../../data/presets';
import { resolveParts } from '../../domain/assembly/Footprint';
import { PartCatalog } from '../../domain/parts/PartCatalog';
import { compose } from '../sprites/vesselImages';

/**
 * The rocket that launches behind the login screen: a real ship from the
 * game, built from the same parts and drawn by the same three-quarter brick
 * renderer as in the hangar and in flight.
 */
export interface LoginRocket {
  readonly image: HTMLImageElement;
  /** Size of the picture in its own pixels; the loaded image may hold more pixels (it is flattened sharper). */
  readonly width: number;
  readonly height: number;
  /** Picture pixels from its left edge to the rocket's middle (the engine's axis). */
  readonly axisX: number;
  /** Picture pixels from its top edge to the bottom of the engine, where the flame starts. */
  readonly baseY: number;
  /** Width of the engine nozzle in picture pixels, for the flame. */
  readonly nozzle: number;
}

/** Pixels per grid cell in the login rocket's picture. */
const CELL = 24;

export function loginRocket(preset: ShipPreset = twoStagePreset, catalog = new PartCatalog(partDefinitions)): LoginRocket {
  const parts = resolveParts(
    preset.parts.map((part, i) => ({ ...part, uid: i + 1 })),
    catalog,
  );
  const picture = compose(parts, CELL);
  const left = Math.min(...parts.map((p) => p.left));
  const right = Math.max(...parts.map((p) => p.right));
  const top = Math.min(...parts.map((p) => p.top));
  const bottom = Math.max(...parts.map((p) => p.bottom));
  return {
    image: picture.image,
    width: picture.width,
    height: picture.height,
    axisX: picture.offsetX + ((right - left) / 2) * CELL,
    baseY: picture.offsetY + (bottom - top) * CELL,
    nozzle: CELL,
  };
}
