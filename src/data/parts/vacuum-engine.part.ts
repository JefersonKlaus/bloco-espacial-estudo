import type { PartDefinition } from '../../domain/parts/PartDefinition';
import { engineMount } from './attachRules';

/** A light engine built for upper stages. */
export default {
  id: 'vacuum-engine',
  name: 'Vacuum engine',
  description: 'Weak in air, efficient in space: 80 kN in vacuum. For upper stages.',
  category: 'propulsion',
  cost: 80,
  dryMass: 300,
  size: { width: 1, height: 1 },
  attach: engineMount,
  sprite: 'vacuum-engine',
  engine: { thrustSeaLevel: 35_000, thrustVacuum: 80_000, ispSeaLevel: 150, ispVacuum: 340, minThrottle: 0.2 },
  maxTemperature: 1400,
} satisfies PartDefinition;
