import type { PartDefinition } from '../../domain/parts/PartDefinition';
import { noseOnly } from './attachRules';

/** The first artificial satellite (Sputnik 1, 1957): a polished 58 cm ball with four long antennas. */
export default {
  id: 'beeper-satellite',
  name: 'Beeper satellite',
  description: 'A 58 cm metal ball with four antennas and a radio that beeps, like Sputnik 1 (1957): 83.6 kg. Rides inside a satellite shield.',
  category: 'payload',
  cost: 20,
  dryMass: 83.6,
  size: { width: 1, height: 1 },
  attach: noseOnly,
  sprite: 'satellite',
  fitsInBay: true,
  maxTemperature: 650,
} satisfies PartDefinition;
