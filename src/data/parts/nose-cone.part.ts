import type { PartDefinition } from '../../domain/parts/PartDefinition';
import { noseOnly } from './attachRules';

/** Sits on top of the stack and cuts the drag of the whole rocket. */
export default {
  id: 'nose-cone',
  name: 'Nose cone',
  description: 'Put it on top to cut air drag by about two thirds.',
  category: 'aerodynamics',
  cost: 10,
  dryMass: 80,
  size: { width: 1, height: 2 },
  attach: noseOnly,
  sprite: 'nose-cone',
  aero: { dragArea: 0, isNoseCone: true },
  maxTemperature: 1200,
} satisfies PartDefinition;
