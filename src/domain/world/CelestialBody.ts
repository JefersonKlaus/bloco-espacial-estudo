import type { Atmosphere } from './Atmosphere';
import type { WindModel } from './WindModel';

/**
 * A planet or moon. New worlds are added by creating another object that
 * follows this shape and registering it in the BodyRegistry.
 */
export interface CelestialBody {
  readonly id: string;
  readonly name: string;
  readonly description: string;
  /** Mean radius in meters. */
  readonly radius: number;
  /** Standard gravitational parameter (G·M) in m³/s². */
  readonly gravitationalParameter: number;
  /** Spin in radians per second. The ground and the air turn with it. */
  readonly rotationRate: number;
  /** Air, or null for airless worlds. */
  readonly atmosphere: Atmosphere | null;
  /** Wind inside the atmosphere. */
  readonly wind: WindModel;
  /** Altitude in meters where "space" begins for mission scoring. */
  readonly spaceAltitude: number;
  /** Colors used by the renderer. `surface` is the land; `ocean`, when set, gives the world seas and continents on the map. */
  readonly palette: { readonly surface: string; readonly skyLow: string; readonly skyHigh: string; readonly ocean?: string };
}

export function surfaceGravity(body: CelestialBody): number {
  return body.gravitationalParameter / (body.radius * body.radius);
}
