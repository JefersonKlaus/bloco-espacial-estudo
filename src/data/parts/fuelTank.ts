import type { PartDefinition } from '../../domain/parts/PartDefinition';
import { stack } from './attachRules';

/** Every fuel tank holds the same ready mix of fuel and oxidizer, per grid row. GUESS: tuned for play. */
export const TANK_PROPELLANT_PER_ROW = 2500;
export const TANK_DRY_MASS_PER_ROW = 200;
export const TANK_COST_PER_ROW = 15;

/**
 * Builds one length of the fuel tank family. One kind of tank, like the
 * tanks in KSP: no fuel and oxygen to match up, any engine in the same
 * stage burns it.
 */
export function fuelTank(rows: number, name: string): PartDefinition {
  return {
    id: `fuel-tank-${rows}`,
    name,
    description: `${(rows * TANK_PROPELLANT_PER_ROW).toLocaleString('en-US')} kg of fuel, already mixed with oxidizer. Any engine in the same stage burns it.`,
    category: 'propulsion',
    cost: rows * TANK_COST_PER_ROW,
    dryMass: rows * TANK_DRY_MASS_PER_ROW,
    size: { width: 1, height: rows },
    attach: stack,
    sprite: 'fuel-tank',
    tank: { propellant: rows * TANK_PROPELLANT_PER_ROW },
  };
}
