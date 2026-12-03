import type { PartDefinition } from '../../domain/parts/PartDefinition';
import { engineMount } from './attachRules';

/** The R-7 central engine (RD-108, 1957): four chambers and four small steering engines. */
export default {
  id: 'core-cluster-engine',
  name: 'Core cluster engine',
  description: 'Four chambers and four steering verniers, like the R-7 core engine: 745 kN at sea level, 941 kN in vacuum. Burns about 5 minutes.',
  category: 'propulsion',
  cost: 150,
  dryMass: 1280,
  size: { width: 1, height: 2 },
  attach: engineMount,
  sprite: 'core-engine',
  engine: { thrustSeaLevel: 745_000, thrustVacuum: 941_000, ispSeaLevel: 248, ispVacuum: 315, minThrottle: 0.75 },
  maxTemperature: 1400,
} satisfies PartDefinition;
