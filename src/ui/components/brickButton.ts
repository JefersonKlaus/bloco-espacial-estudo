import { el } from '../dom';
import { plasticFilter } from '../sprites/partSprite';

const STUD_COUNT = 10;

/** The same studio light as the rocket parts, sized for a big button. */
export const BUTTON_PLASTIC = plasticFilter(2.5);

export type BrickTone = 'red' | 'blue';

/** Puts the plastic light in the page once, so CSS can use it as `filter: url(#…)`. */
function ensurePlasticFilter(): void {
  if (document.getElementById(BUTTON_PLASTIC.id)) return;
  const holder = document.createElement('div');
  holder.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" width="0" height="0" style="position:absolute" aria-hidden="true"><defs>${BUTTON_PLASTIC.svg}</defs></svg>`;
  document.body.append(holder.firstElementChild!);
}

/** A big plastic brick button with a row of studs on top. Red for the main action, blue for the other way. */
export function brickButton(label: string, id: string, tone: BrickTone = 'red'): HTMLButtonElement {
  ensurePlasticFilter();
  return el('button', { class: `brick-btn${tone === 'blue' ? ' is-blue' : ''}`, type: 'button', id }, [
    el('span', { class: 'brick-studs', 'aria-hidden': 'true' }, Array.from({ length: STUD_COUNT }, () => el('span', { class: 'brick-stud' }))),
    el('span', { class: 'brick-label', text: label }),
  ]);
}
