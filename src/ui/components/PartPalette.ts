import { partName, tr } from '../../i18n';
import { partCategoryLabel, partCategoryOrder } from '../../domain/parts/PartCategory';
import type { PartCatalog } from '../../domain/parts/PartCatalog';
import type { PartDefinition } from '../../domain/parts/PartDefinition';
import { el } from '../dom';
import { partIconUrl } from '../sprites/partSprite';

export const PART_DRAG_TYPE = 'application/x-space-blocks-part';

/** Grouped part buttons with their costs. */
export class PartPalette {
  readonly element = el('div', { class: 'palette' });
  private readonly buttons = new Map<string, HTMLButtonElement>();

  constructor(
    catalog: PartCatalog,
    onSelect: (part: PartDefinition) => void,
    onHover: (part: PartDefinition | null) => void,
  ) {
    partCategoryOrder.forEach((category) => {
      const parts = catalog.byCategory(category);
      if (parts.length === 0) return;
      const grid = el('div', { class: 'palette-grid' });
      parts.forEach((part) => {
        const button = el('button', { class: 'palette-part', type: 'button', title: partName(part), draggable: 'true', id: `part-${part.id}` }, [
          el('img', { src: partIconUrl(part, 48), alt: '' }),
          el('span', { class: 'palette-cost', text: part.cost === 0 ? tr.partInfo.free : String(part.cost) }),
        ]);
        button.addEventListener('click', () => onSelect(part));
        button.addEventListener('mouseenter', () => onHover(part));
        button.addEventListener('focus', () => onHover(part));
        button.addEventListener('mouseleave', () => onHover(null));
        button.addEventListener('dragstart', (event) => {
          event.dataTransfer?.setData(PART_DRAG_TYPE, part.id);
          event.dataTransfer?.setData('text/plain', part.id);
          onSelect(part);
        });
        this.buttons.set(part.id, button);
        grid.append(button);
      });
      this.element.append(el('h2', { class: 'palette-heading', text: partCategoryLabel(category) }), grid);
    });
  }

  highlight(partId: string | null): void {
    this.buttons.forEach((button, id) => button.classList.toggle('is-selected', id === partId));
  }
}
