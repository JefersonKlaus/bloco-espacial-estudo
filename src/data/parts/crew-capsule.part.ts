import type { PartDefinition } from '../../domain/parts/PartDefinition';
import { inline } from './attachRules';

/**
 * The crew capsule: the block pilot from the sign-in screen, in a cabin with a
 * window under a cone, two rows tall so the parachute pack on top is small
 * next to it. The pilot flies the rocket, so the capsule is its guidance: it holds
 * the rules and steers, and a rocket with one needs no gyro guidance bay. It
 * has to come back whole: lose it and the crew is lost. GUESS: mass, cost and
 * heat limit (about a Mercury capsule's 1.1 t).
 */
export default {
  id: 'crew-capsule',
  name: 'Crew capsule',
  description:
    'The pilot rides in here and flies the rocket: it holds 4 rules and steers like a guidance bay, so a rocket with a capsule needs no other. Bring it back whole: if it burns up, is torn off or hits the ground too fast, the crew is lost. A parachute goes on top, a heat shield under it.',
  category: 'control',
  cost: 40,
  dryMass: 1100,
  size: { width: 1, height: 2 },
  attach: inline,
  sprite: 'capsule',
  control: { ruleSlots: 4, turnRate: 4, isGuidance: true, crew: true },
  maxTemperature: 900,
} satisfies PartDefinition;
