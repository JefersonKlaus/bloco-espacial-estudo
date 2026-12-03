import { BodyRegistry } from '../../domain/world/BodyRegistry';
import type { PlanetDefinition } from '../../domain/world/PlanetDefinition';

/**
 * Every file named `*.planet.ts` in this folder is one planet. Its default
 * export holds the planet's configuration and rules (gravity, air, wind,
 * where space begins) and its stations. To add a planet, add a new
 * `my-planet.planet.ts` file: it is found here automatically.
 */
const modules = import.meta.glob<PlanetDefinition>('./*.planet.ts', { eager: true, import: 'default' });

/** All planets, Earth first, then by name. */
export const planetDefinitions: PlanetDefinition[] = Object.values(modules).sort(
  (a, b) => Number(b.body.id === 'earth') - Number(a.body.id === 'earth') || a.body.name.localeCompare(b.body.name),
);

/** Builds the registry of every planet and its stations. */
export function createWorlds(planets: readonly PlanetDefinition[] = planetDefinitions): BodyRegistry {
  const registry = new BodyRegistry();
  planets.forEach((planet) => registry.registerBody(planet.body));
  planets.forEach((planet) => planet.stations.forEach((station) => registry.registerStation(station)));
  return registry;
}
