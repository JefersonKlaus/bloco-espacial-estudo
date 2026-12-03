import type { PartDefinition } from '../../domain/parts/PartDefinition';
import { engineMount } from './attachRules';

/** The engine of the Aggregat 4 (V2). GUESS: mass and cost tuned for play. */
export default {
  id: 'lifter-engine',
  name: 'Lifter engine',
  description: "The V2's engine: 270 kN at sea level, good for a first stage. Throttles down to 70%.",
  category: 'propulsion',
  cost: 60,
  dryMass: 1100,
  size: { width: 1, height: 2 },
  attach: engineMount,
  sprite: 'engine',
  engine: { thrustSeaLevel: 270_000, thrustVacuum: 312_000, ispSeaLevel: 203, ispVacuum: 239, minThrottle: 0.7 },
  maxTemperature: 1400,
} satisfies PartDefinition;
