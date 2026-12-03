import { tr } from '../../i18n';
import type { ShipPreset } from '../../data/presets';
import { el } from '../dom';

/** A short card above the build area that explains the ready-made rocket just loaded (developer mode). */
export class ModelNote {
  readonly element = el('div', { class: 'model-note', role: 'note', hidden: true });
  private readonly title = el('strong', { class: 'model-note-title' });
  private readonly text = el('span', { class: 'model-note-text' });

  constructor() {
    const close = el('button', { class: 'icon-btn', type: 'button', 'aria-label': tr.modelNote.hide, text: '×' });
    close.addEventListener('click', () => this.show(null));
    this.element.append(el('p', { class: 'model-note-body' }, [this.title, ' ', this.text]), close);
  }

  /** Shows a model's name and what it teaches, or hides the card for `null`. */
  show(model: Pick<ShipPreset, 'name' | 'description'> | null): void {
    this.element.hidden = model === null;
    if (!model) return;
    this.title.textContent = `${model.name}.`;
    this.text.textContent = model.description;
  }
}
