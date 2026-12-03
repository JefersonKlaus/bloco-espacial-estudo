import type { PartDefinition } from '../../domain/parts/PartDefinition';
import { noseOnly } from './attachRules';

/**
 * A packed parachute on top of a capsule. "Open parachute" lets it out: a big
 * canopy that slows the capsule to a gentle touchdown, if the air is slow
 * enough when it opens. GUESS: mass, size and limits.
 */
export default {
  id: 'parachute',
  name: 'Parachute',
  description:
    'Goes on top of the capsule. "Open parachute" lets out a big canopy that slows it to a gentle touchdown (about 7 m/s for a 1-tonne capsule). Open it in slow air: above 10 kPa of air pressure it is torn off.',
  category: 'aerodynamics',
  cost: 20,
  dryMass: 120,
  size: { width: 1, height: 1 },
  attach: noseOnly,
  sprite: 'parachute',
  maxTemperature: 1200,
  parachute: { dragArea: 400, maxOpenPressure: 10_000 },
} satisfies PartDefinition;
