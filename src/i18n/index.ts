import type { KeyValueStore } from '../app/KeyValueStore';
import { en, type Messages } from './en';
import { pt } from './pt';

export type { Messages } from './en';

/** The languages the game speaks. English is the default. */
export type Language = 'en' | 'pt';

export const languages: readonly { readonly id: Language; readonly name: string }[] = [
  { id: 'en', name: 'English' },
  { id: 'pt', name: 'Português' },
];

const dictionaries: Record<Language, Messages> = { en, pt };
const locales: Record<Language, string> = { en: 'en-US', pt: 'pt-BR' };

/** Where this browser keeps the chosen language: it is a choice of the device, so it also holds on the sign-in screen. */
export const LANGUAGE_KEY = 'space-blocks.language.v1';

let current: Language = 'en';

/** The texts in the current language. Read it when a text is shown: it changes with `setLanguage`. */
export let tr: Messages = en;

export function language(): Language {
  return current;
}

/** Switches every text read from `tr` from now on, and the page's `lang`. */
export function setLanguage(next: Language): void {
  current = next;
  tr = dictionaries[next];
  if (typeof document !== 'undefined') document.documentElement.lang = locales[next];
}

/** The number and date conventions of the current language, for `Intl`. */
export function locale(): string {
  return locales[current];
}

/** The language this browser chose before, or English. */
export function readLanguage(store: KeyValueStore): Language {
  const saved = store.get(LANGUAGE_KEY);
  return languages.some((l) => l.id === saved) ? (saved as Language) : 'en';
}

export function saveLanguage(store: KeyValueStore, next: Language): void {
  store.set(LANGUAGE_KEY, next);
}

/** Fills `{name}` places in a text: fmt('Rule {n}', { n: 2 }) is "Rule 2". */
export function fmt(template: string, values: Readonly<Record<string, string | number>>): string {
  return template.replace(/\{(\w+)\}/g, (match, key: string) => (key in values ? String(values[key]) : match));
}

/** A part's name in the current language (English lives in the part's own file). */
export function partName(part: { readonly id: string; readonly name: string }): string {
  return tr.parts[part.id]?.name ?? part.name;
}

/** A part's description in the current language. */
export function partDescription(part: { readonly id: string; readonly description: string }): string {
  return tr.parts[part.id]?.description ?? part.description;
}

/**
 * A ready-made rocket's rule note in the current language. A note is saved as text with the
 * rocket, in the language of that moment; a note any dictionary knows comes back in this one.
 */
export function ruleNote(note: string): string {
  for (const messages of Object.values(dictionaries)) {
    for (const [id, preset] of Object.entries(messages.presets)) {
      const index = preset.notes.indexOf(note);
      if (index >= 0) return tr.presets[id as keyof Messages['presets']].notes[index];
    }
  }
  return note;
}
