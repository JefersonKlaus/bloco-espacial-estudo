import { tr } from '../../i18n';

export type PartCategory = 'control' | 'propulsion' | 'aerodynamics' | 'structure' | 'payload';

export const partCategoryOrder: readonly PartCategory[] = [
  'control',
  'propulsion',
  'aerodynamics',
  'structure',
  'payload',
];

/** The name of a category in the current language. */
export const partCategoryLabel = (category: PartCategory): string => tr.categories[category];
