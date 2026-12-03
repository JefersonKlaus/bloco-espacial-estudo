import type { PartDefinition } from '../../domain/parts/PartDefinition';
import { engineMount } from './attachRules';

/**
 * Two R-7 side booster engines (RD-107, one behind the other), each with four
 * chambers, two steering verniers and an air rudder. About 2 minutes of burn.
 */
export default {
  id: 'strap-on-cluster-engine',
  name: 'Strap-on cluster engine (pair)',
  description: 'Two side booster engines with air rudders: 1,626 kN at sea level, 2,000 kN in vacuum. The rudders steady the rocket like fins.',
  category: 'propulsion',
  cost: 140,
  dryMass: 2310,
  size: { width: 1, height: 2 },
  attach: engineMount,
  sprite: 'strap-on-engine',
  engine: { thrustSeaLevel: 1_626_000, thrustVacuum: 2_000_000, ispSeaLevel: 256, ispVacuum: 313, minThrottle: 0.75 },
  aero: { dragArea: 0.1, isStabilizer: true },
  maxTemperature: 1400,
} satisfies PartDefinition;
