import type { PartDefinition } from '../../domain/parts/PartDefinition';
import { engineMount } from './attachRules';

/**
 * A small solid retro rocket with its own fuel, for the braking burn that
 * leaves orbit, like the pack strapped over the Mercury heat shield. Too
 * weak to lift anything; about 150 m/s for a capsule. It cannot be
 * throttled. GUESS: thrust, fuel, mass and cost.
 */
export default {
  id: 'retro-rocket',
  name: 'Retro rocket',
  description:
    'A small rocket with its own fuel for the braking burn that leaves orbit: point retrograde and fire it. About 150 m/s for a capsule, burning for 20 s; it cannot be throttled. Fits under a stage separator, so it drops away once spent and bares the heat shield above it.',
  category: 'propulsion',
  cost: 15,
  dryMass: 80,
  size: { width: 1, height: 1 },
  attach: engineMount,
  sprite: 'retro',
  engine: { thrustSeaLevel: 9_000, thrustVacuum: 12_000, ispSeaLevel: 200, ispVacuum: 230, minThrottle: 1 },
  tank: { propellant: 120 },
  maxTemperature: 1400,
} satisfies PartDefinition;
