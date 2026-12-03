import type { PartDefinition } from '../../domain/parts/PartDefinition';
import { stack } from './attachRules';

/** Dead weight to carry: the same mass the V2 carried in its nose. */
export default {
  id: 'science-payload',
  name: 'Science payload',
  description: '1,000 kg of instruments, the same mass the V2 carried in its nose.',
  category: 'payload',
  cost: 10,
  dryMass: 1000,
  size: { width: 1, height: 1 },
  attach: stack,
  sprite: 'payload',
  maxTemperature: 650,
} satisfies PartDefinition;
