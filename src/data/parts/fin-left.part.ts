import type { PartDefinition } from '../../domain/parts/PartDefinition';
import { clipsRight } from './attachRules';

/** Left tail fin. The Mirror tool swaps it for the right fin. */
export default {
  id: 'fin-left',
  name: 'Tail fin (left)',
  description: 'Keeps the rocket pointing into the airflow. Clips onto the side of a tank or bay.',
  category: 'aerodynamics',
  cost: 15,
  dryMass: 75,
  size: { width: 1, height: 2 },
  attach: clipsRight,
  sprite: 'fin-left',
  mirrorId: 'fin-right',
  aero: { dragArea: 0.08, isStabilizer: true },
  maxTemperature: 1000,
  maxDynamicPressure: 120_000,
} satisfies PartDefinition;
