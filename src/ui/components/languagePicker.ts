import { language, languages, type Language } from '../../i18n';
import { el } from '../dom';

/** A choice of the game's languages, set to the current one; `onPick` gets the new one. */
export function languagePicker(id: string, text: string, onPick: (next: Language) => void): HTMLElement {
  const select = el(
    'select',
    { class: 'select language-select', id },
    languages.map((l) => el('option', { value: l.id, text: l.name, selected: l.id === language() })),
  );
  select.addEventListener('change', () => onPick(select.value as Language));
  return el('label', { class: 'language-field', for: id }, [el('span', { text }), select]);
}
