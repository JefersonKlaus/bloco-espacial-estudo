export type StationStatus = 'active' | 'abandoned';

/** A station on a circular orbit around a body. */
export interface SpaceStation {
  readonly id: string;
  readonly name: string;
  readonly bodyId: string;
  readonly status: StationStatus;
  /** Altitude of the circular orbit in meters. */
  readonly orbitAltitude: number;
  /** Starting angle on its orbit in degrees (0 = above the launch site). */
  readonly phaseDegrees: number;
  readonly description: string;
}
