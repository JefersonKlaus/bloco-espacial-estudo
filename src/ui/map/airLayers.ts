import { tr } from '../../i18n';
import type { Atmosphere } from '../../domain/world/Atmosphere';
import type { CelestialBody } from '../../domain/world/CelestialBody';

/** One band of air on the map, from `from` to `to` meters up. */
export interface AirLayer {
  readonly name: string;
  readonly from: number;
  readonly to: number;
  /** Fill on the map; the thicker the air, the stronger the blue. */
  readonly color: string;
}

/** Below this share of the sea-level pressure the air stops being "thick". */
const THICK_AIR_PRESSURE = 0.1;

/**
 * The air around a world in three bands, like a tracking view in a space game:
 * thick air (strong drag), thin air (some drag) up to where space begins, and a
 * last band of space that still has a trace of air. Above the top of the
 * atmosphere there is no air at all, so an orbit there never decays.
 * Airless worlds have no bands.
 */
export function airLayers(body: CelestialBody): AirLayer[] {
  const air = body.atmosphere;
  if (!air) return [];
  const top = air.ceiling;
  const space = Math.min(body.spaceAltitude, top);
  const thick = thickAirTop(air, space);
  return [
    { name: tr.legend.thickAir, from: 0, to: thick, color: 'rgba(120,186,255,0.62)' },
    { name: tr.legend.thinAir, from: thick, to: space, color: 'rgba(120,186,255,0.34)' },
    { name: tr.legend.traceAir, from: space, to: top, color: 'rgba(120,186,255,0.15)' },
  ].filter((layer) => layer.to > layer.from);
}

/** Where the pressure falls to a tenth of the ground's, but never above `limit`. */
function thickAirTop(air: Atmosphere, limit: number): number {
  let low = 0;
  let high = limit;
  for (let i = 0; i < 40; i++) {
    const middle = (low + high) / 2;
    if (air.pressureRatio(middle) > THICK_AIR_PRESSURE) low = middle;
    else high = middle;
  }
  return high;
}

/** "20 km": layer edges are rounded to whole kilometers. */
export const layerAltitude = (meters: number) => `${Math.round(meters / 1000)} km`;
