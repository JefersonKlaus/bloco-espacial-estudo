import type { PartDefinition } from '../../domain/parts/PartDefinition';
import { stack } from './attachRules';

/**
 * Half of the central block of the R-7 rocket (block A): 88 t of kerosene
 * and liquid oxygen in 28 m. Side pins take fins or side boosters.
 */
export default {
  id: 'core-tank',
  name: 'Core tank',
  description: '44,000 kg of fuel, half of the R-7 central block. Side boosters strap onto its side pins.',
  category: 'propulsion',
  cost: 60,
  dryMass: 2750,
  size: { width: 1, height: 4 },
  attach: stack,
  sprite: 'core-tank',
  tank: { propellant: 44_000 },
} satisfies PartDefinition;
