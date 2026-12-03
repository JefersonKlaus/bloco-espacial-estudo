import type { PartDefinition } from '../../domain/parts/PartDefinition';
import { stack } from './attachRules';

/** Extra memory for the autopilot. */
export default {
  id: 'rule-chip',
  name: 'Rule chip',
  description: 'Room for 2 more autopilot rules.',
  category: 'control',
  cost: 20,
  dryMass: 30,
  size: { width: 1, height: 1 },
  attach: stack,
  sprite: 'rule-chip',
  control: { ruleSlots: 2, turnRate: 0, isGuidance: false },
  maxTemperature: 650,
} satisfies PartDefinition;
