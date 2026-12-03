/** Describes the air of a celestial body. */
export interface Atmosphere {
  /** Air density in kg/m³ at the given altitude in meters. */
  density(altitude: number): number;
  /** Pressure relative to sea level (1 at the surface, 0 in vacuum). */
  pressureRatio(altitude: number): number;
  /** Speed of sound in m/s at the given altitude. */
  speedOfSound(altitude: number): number;
  /** Altitude above which the air is ignored. */
  readonly ceiling: number;
}
