import type { PartDefinition } from '../../domain/parts/PartDefinition';
import { clipsLeft } from './attachRules';

/** Right tail fin. The Mirror tool swaps it for the left fin. */
export default {
  id: 'fin-right',
  name: 'Tail fin (right)',
  description: 'Keeps the rocket pointing into the airflow. Clips onto the side of a tank or bay.',
  category: 'aerodynamics',
  cost: 15,
  dryMass: 75,
  size: { width: 1, height: 2 },
  attach: clipsLeft,
  sprite: 'fin-right',
  mirrorId: 'fin-left',
  aero: { dragArea: 0.08, isStabilizer: true },
  maxTemperature: 1000,
  maxDynamicPressure: 120_000,
} satisfies PartDefinition;
