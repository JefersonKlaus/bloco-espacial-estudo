/** Matte plastic colors, taken from the pilot picture, shared by part sprites and the flight view. */
export const INK = '#1b1f2a';

export const brickColors = {
  white: '#dddcd5',
  blue: '#1b5b94',
  yellow: '#d7a92c',
  tan: '#c4ab7e',
  lightGray: '#979792',
  /** Engine bells: a pale matte metal grey, never shiny. */
  silver: '#c0c2c2',
  darkGray: '#5e6164',
  red: '#a8281f',
  green: '#3b7046',
  orange: '#ab5918',
  black: '#262622',
} as const;

/** Lightens (amount > 0) or darkens (amount < 0) a #rrggbb color. */
export function shade(hex: string, amount: number): string {
  const channels = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const mixed = channels.map((c) => Math.round(amount >= 0 ? c + (255 - c) * amount : c * (1 + amount)));
  return `#${mixed.map((c) => c.toString(16).padStart(2, '0')).join('')}`;
}
