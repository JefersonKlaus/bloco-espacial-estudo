import type { PartDefinition } from '../../domain/parts/PartDefinition';

/**
 * A blunt dish that takes the heat of the way back, like the shields under
 * the first capsules. Bolted under a capsule, with only a stage separator
 * below it for the rocket that lifts it. GUESS: mass and cost.
 */
export default {
  id: 'heat-shield',
  name: 'Heat shield',
  description:
    'A blunt dish for the way back down. Put it under the capsule: at the bottom of what flies, it turns that end into the air and takes the heat for the parts above it, up to 3,000 °C. Only a stage separator fits under it. With another separator above it, it can be dropped once the hot part is over.',
  category: 'aerodynamics',
  cost: 30,
  dryMass: 350,
  size: { width: 1, height: 0.75 },
  attach: { top: true, bottom: 'separator', left: false, right: false },
  sprite: 'heat-shield',
  aero: { dragArea: 2.5 },
  maxTemperature: 3000,
  heatShield: true,
} satisfies PartDefinition;
