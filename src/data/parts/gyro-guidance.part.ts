import type { PartDefinition } from '../../domain/parts/PartDefinition';
import { stack } from './attachRules';

/** The brain of the rocket: flies it by the autopilot rules. Exactly one per rocket. */
export default {
  id: 'gyro-guidance',
  name: 'Gyro guidance bay',
  description: 'Gyroscopes and the autopilot computer. Every rocket needs exactly one. Holds 4 rules.',
  category: 'control',
  cost: 0,
  dryMass: 450,
  size: { width: 1, height: 1 },
  attach: stack,
  sprite: 'guidance',
  control: { ruleSlots: 4, turnRate: 4, isGuidance: true },
  maxTemperature: 650,
} satisfies PartDefinition;
