import type { PartDefinition } from '../../domain/parts/PartDefinition';
import { noseOnly } from './attachRules';

/**
 * The pointed oxygen tank on top of the R-7 side boosters. Seen from the
 * side the four boosters show as two, one behind the other, so this piece
 * counts as a pair: mass, fuel and drag of two. Left of the core; the
 * Mirror tool swaps it for the right one.
 */
export default {
  id: 'strap-on-cone-left',
  name: 'Strap-on cone (left)',
  description: 'The pointed top of two side boosters, one behind the other: 24,000 kg of liquid oxygen. Goes on a booster separator left of the core: its straight side leans on the core.',
  category: 'propulsion',
  cost: 30,
  dryMass: 1200,
  size: { width: 1, height: 3 },
  attach: noseOnly,
  sprite: 'strap-on-cone-left',
  mirrorId: 'strap-on-cone-right',
  tank: { propellant: 24_000 },
  aero: { dragArea: 1.2 },
  maxTemperature: 1200,
} satisfies PartDefinition;
