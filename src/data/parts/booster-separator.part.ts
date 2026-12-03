import type { PartDefinition } from '../../domain/parts/PartDefinition';
import { boosterClamp } from './attachRules';

/**
 * Joins a side booster stack to the core: its strap clamps grip the side pin
 * of a core part and let go on "Separate stage", so the booster falls away.
 * Counts as a pair, like the boosters it holds. GUESS: mass.
 */
export default {
  id: 'booster-separator',
  name: 'Booster separator',
  description: 'Goes in a side booster stack, beside a core tank: its strap clamps hold the booster on and let go on "Separate stage".',
  category: 'structure',
  cost: 25,
  dryMass: 300,
  size: { width: 1, height: 0.25 },
  attach: boosterClamp,
  sprite: 'booster-separator',
} satisfies PartDefinition;
