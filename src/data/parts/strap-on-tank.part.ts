import type { PartDefinition } from '../../domain/parts/PartDefinition';
import { inline } from './attachRules';

/** The body of two R-7 side boosters (one behind the other). A booster separator holds it on the core. */
export default {
  id: 'strap-on-tank',
  name: 'Strap-on tank (pair)',
  description: '55,200 kg of kerosene and oxygen for two side boosters. A booster separator above it holds the stack on the core.',
  category: 'propulsion',
  cost: 60,
  dryMass: 3290,
  size: { width: 1, height: 4 },
  attach: inline,
  sprite: 'strap-on-tank',
  tank: { propellant: 55_200 },
} satisfies PartDefinition;
