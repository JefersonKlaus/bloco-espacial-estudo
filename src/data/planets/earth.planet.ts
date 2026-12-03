import { tr } from '../../i18n';
import type { CelestialBody } from '../../domain/world/CelestialBody';
import { ExponentialAtmosphere } from '../../domain/world/ExponentialAtmosphere';
import { JetStreamWind } from '../../domain/world/JetStreamWind';
import type { PlanetDefinition } from '../../domain/world/PlanetDefinition';
import type { SpaceStation } from '../../domain/world/SpaceStation';

/**
 * Real Earth size, gravity and spin (launching east from the equator gives
 * a free 465 m/s). The air is simplified: isothermal, with a jet stream.
 */
export const earth: CelestialBody = {
  id: 'earth',
  get name() {
    return tr.world.earth;
  },
  get description() {
    return tr.world.earthDescription;
  },
  radius: 6_371_000,
  gravitationalParameter: 3.986004418e14,
  rotationRate: 7.2921159e-5,
  atmosphere: new ExponentialAtmosphere(1.225, 8_500, 140_000, 340),
  wind: new JetStreamWind({
    surfaceSpeed: 4,
    peakSpeed: 38,
    peakAltitude: 11_000,
    thickness: 5_000,
    gust: 3,
    ceiling: 60_000,
  }),
  spaceAltitude: 100_000,
  palette: { surface: '#3f7d4e', skyLow: '#8fc6ff', skyHigh: '#05071a', ocean: '#2a62a8' },
};

/** Four stations around Earth: one is still crewed, three were left behind. */
export const earthStations: SpaceStation[] = [
  {
    id: 'haven',
    name: 'Haven',
    bodyId: 'earth',
    status: 'active',
    orbitAltitude: 420_000,
    phaseDegrees: 35,
    get description() {
      return tr.world.haven;
    },
  },
  {
    id: 'relic-1',
    name: 'Relic-1',
    bodyId: 'earth',
    status: 'abandoned',
    orbitAltitude: 340_000,
    phaseDegrees: 140,
    get description() {
      return tr.world.relic;
    },
  },
  {
    id: 'old-beacon',
    name: 'Old Beacon',
    bodyId: 'earth',
    status: 'abandoned',
    orbitAltitude: 600_000,
    phaseDegrees: 230,
    get description() {
      return tr.world.oldBeacon;
    },
  },
  {
    id: 'drift',
    name: 'Drift',
    bodyId: 'earth',
    status: 'abandoned',
    orbitAltitude: 900_000,
    phaseDegrees: 310,
    get description() {
      return tr.world.drift;
    },
  },
];

export default { body: earth, stations: earthStations } satisfies PlanetDefinition;
