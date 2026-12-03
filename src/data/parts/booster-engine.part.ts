import type { PartDefinition } from '../../domain/parts/PartDefinition';
import { engineMount } from './attachRules';

/** A strong engine for heavy first stages. */
export default {
  id: 'booster-engine',
  name: 'Booster engine',
  description: '700 kN at sea level for heavy first stages. Throttles down to 50%.',
  category: 'propulsion',
  cost: 120,
  dryMass: 1400,
  size: { width: 1, height: 2 },
  attach: engineMount,
  sprite: 'engine',
  engine: { thrustSeaLevel: 700_000, thrustVacuum: 790_000, ispSeaLevel: 270, ispVacuum: 305, minThrottle: 0.5 },
  maxTemperature: 1400,
} satisfies PartDefinition;
