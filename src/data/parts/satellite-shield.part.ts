import type { PartDefinition } from '../../domain/parts/PartDefinition';
import { noseOnly } from './attachRules';

/**
 * The pointed shield that covered Sputnik 1 on its rocket: a hollow shell
 * whose bottom row is an empty bay, so the satellite rides inside it,
 * safe from the air. GUESS: mass.
 */
export default {
  id: 'satellite-shield',
  name: 'Satellite shield',
  description:
    'A hollow pointed shield: put it over a satellite and the satellite rides inside, out of the air. Cuts drag like a nose cone. Out of the air, the autopilot can let it go ("Release shield").',
  category: 'aerodynamics',
  cost: 15,
  dryMass: 280,
  size: { width: 1, height: 3 },
  attach: noseOnly,
  sprite: 'shield',
  aero: { dragArea: 0, isNoseCone: true },
  bay: { rows: 1 },
  jettisonable: true,
  maxTemperature: 1200,
} satisfies PartDefinition;
