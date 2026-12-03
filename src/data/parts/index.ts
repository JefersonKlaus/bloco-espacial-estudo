import { partCategoryOrder } from '../../domain/parts/PartCategory';
import type { PartDefinition } from '../../domain/parts/PartDefinition';

/**
 * Every file named `*.part.ts` in this folder is one part. Its default
 * export is the part's configuration and rules (size, couplers, engine,
 * tank, ...). To add a part, add a new `my-part.part.ts` file: it is found
 * here automatically, no other file has to change.
 */
const modules = import.meta.glob<PartDefinition>('./*.part.ts', { eager: true, import: 'default' });

/** Palette order: by category, then cheapest first, then by name. */
function byPaletteOrder(a: PartDefinition, b: PartDefinition): number {
  return (
    partCategoryOrder.indexOf(a.category) - partCategoryOrder.indexOf(b.category) ||
    a.cost - b.cost ||
    a.name.localeCompare(b.name)
  );
}

/** All placeable parts. GUESS: masses and costs are tuned for play, not historically exact. */
export const partDefinitions: PartDefinition[] = Object.values(modules).sort(byPaletteOrder);
