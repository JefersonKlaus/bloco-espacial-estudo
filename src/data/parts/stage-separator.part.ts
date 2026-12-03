import type { PartDefinition } from '../../domain/parts/PartDefinition';
import { stack } from './attachRules';

/** Splits the rocket into stages. */
export default {
  id: 'stage-separator',
  name: 'Stage separator',
  description: 'Drops everything below it when the autopilot says "Separate stage".',
  category: 'structure',
  cost: 25,
  dryMass: 120,
  size: { width: 1, height: 0.25 },
  attach: stack,
  sprite: 'decoupler',
  decoupler: true,
} satisfies PartDefinition;
