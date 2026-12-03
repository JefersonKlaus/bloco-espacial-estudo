import type { CelestialBody } from './CelestialBody';
import type { SpaceStation } from './SpaceStation';

/**
 * Everything one planet brings to the game: the body itself (size,
 * gravity, spin, air, wind, where space begins) and the stations that
 * orbit it.
 */
export interface PlanetDefinition {
  readonly body: CelestialBody;
  readonly stations: readonly SpaceStation[];
}
