import { brickColors as C, shade } from './brickPalette';
import { plasticFilter } from './partSprite';

/** Size of the pilot picture, in pixels. */
export const PILOT_WIDTH = 200;
export const PILOT_HEIGHT = 300;

const SKIN = '#a6b45c';
const HAIR = '#55542c';
const PRINT = '#3a2410';

/**
 * The pilot: a block figure in an orange flight suit, drawn from the same
 * matte plastic, palette and light as the rocket parts, so it looks like it
 * came out of the same box. A square head with a printed pixel face, a suit
 * with printed straps and pockets, gloved block hands and grey boots.
 */
export function pilotSvg(): string {
  const plastic = plasticFilter(3);
  const lit = `filter="url(#${plastic.id})"`;
  // Printed lines on the plastic, like the stitching and pockets on the suit.
  const print = (opacity = 0.75) => `fill="none" stroke="${PRINT}" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" opacity="${opacity}"`;
  const strap = (d: string) => `<path d="${d}" fill="none" stroke="${C.blue}" stroke-width="9" stroke-linecap="round"/>` + `<path d="${d}" ${print(0.35)}/>`;
  const buckle = (x: number, y: number, w: number, h: number) =>
    `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="1.5" fill="${C.lightGray}" stroke="${PRINT}" stroke-width="1.4" stroke-opacity="0.7"/>` +
    `<rect x="${x + w * 0.3}" y="${y + h * 0.3}" width="${w * 0.4}" height="${h * 0.4}" fill="${shade(C.lightGray, -0.35)}"/>`;
  const glove = (x: number, flip: number) =>
    `<g ${lit}><rect x="${x}" y="186" width="28" height="30" rx="8" fill="${C.lightGray}"/>` +
    `<rect x="${x + (flip > 0 ? 18 : 0)}" y="190" width="10" height="17" rx="4" fill="${shade(C.lightGray, -0.08)}"/></g>` +
    `<path d="M${x + 7} 206 h12" ${print(0.4)}/>`;
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${PILOT_WIDTH}" height="${PILOT_HEIGHT}" viewBox="0 0 ${PILOT_WIDTH} ${PILOT_HEIGHT}">` +
    `<defs>${plastic.svg}</defs>` +
    // Arms, behind the body: orange sleeves angled out, a blue cuff stripe.
    `<g ${lit}><path d="M58 100 Q38 100 30 118 L16 184 Q24 192 42 190 L56 136 Z" fill="${C.orange}"/>` +
    `<path d="M142 100 Q162 100 170 118 L184 184 Q176 192 158 190 L144 136 Z" fill="${C.orange}"/></g>` +
    `<path d="M19 172 L45 178 M181 172 L155 178" stroke="${C.blue}" stroke-width="4"/>` +
    `<path d="M40 120 Q32 140 28 160 M160 120 Q168 140 172 160" ${print(0.3)}/>` +
    glove(14, 1) +
    glove(158, -1) +
    // Boots and legs.
    `<g ${lit}><rect x="44" y="262" width="54" height="36" rx="3" fill="${C.darkGray}"/><rect x="102" y="262" width="54" height="36" rx="3" fill="${C.darkGray}"/></g>` +
    `<path d="M46 282 H96 M104 282 H154" ${print(0.35)}/>` +
    `<g ${lit}><rect x="42" y="200" width="57" height="66" rx="3" fill="${C.orange}"/><rect x="101" y="200" width="57" height="66" rx="3" fill="${C.orange}"/></g>` +
    strap('M48 220 L92 236') +
    strap('M152 220 L108 236') +
    buckle(64, 220, 12, 9) +
    buckle(124, 220, 12, 9) +
    `<path d="M50 252 Q58 246 72 248 M150 252 Q142 246 128 248" ${print()}/>` +
    // Hips with the belt.
    `<g ${lit}><rect x="40" y="186" width="120" height="18" rx="2" fill="${C.orange}"/></g>` +
    `<rect x="42" y="189" width="116" height="11" fill="${C.darkGray}" opacity="0.85"/>` +
    `<rect x="58" y="187" width="9" height="15" fill="${C.blue}"/><rect x="133" y="187" width="9" height="15" fill="${C.blue}"/>` +
    buckle(90, 188, 20, 13) +
    // Torso: a wedge of plastic with the suit printed on it.
    `<g ${lit}><path d="M54 98 L146 98 L160 190 L40 190 Z" fill="${C.orange}"/></g>` +
    `<path d="M74 98 Q100 116 126 98" fill="${shade(C.black, 0.15)}"/>` +
    `<path d="M72 100 Q100 120 128 100" fill="none" stroke="${C.lightGray}" stroke-width="4"/>` +
    strap('M70 104 L60 168') +
    strap('M130 104 L140 168') +
    strap('M58 140 L142 140') +
    `<path d="M100 120 V182" stroke="${C.lightGray}" stroke-width="4"/>` +
    buckle(94, 114, 12, 12) +
    buckle(60, 118, 12, 9) +
    buckle(128, 118, 12, 9) +
    buckle(92, 135, 16, 10) +
    `<rect x="70" y="150" width="16" height="22" rx="3" ${print()}/>` +
    `<circle cx="78" cy="157" r="2.2" ${print()}/><circle cx="78" cy="165" r="2.2" ${print()}/>` +
    `<rect x="114" y="150" width="18" height="22" rx="3" ${print()}/><path d="M114 156 H132" ${print()}/>` +
    // Neck, then the square head with its stud and printed face.
    `<rect x="80" y="90" width="40" height="12" fill="${shade(SKIN, -0.35)}"/>` +
    `<g ${lit}><rect x="86" y="2" width="28" height="14" rx="2" fill="${SKIN}"/>` +
    `<ellipse cx="100" cy="4" rx="14" ry="3" fill="${shade(SKIN, 0.08)}"/></g>` +
    `<g ${lit}><rect x="54" y="12" width="92" height="82" rx="6" fill="${SKIN}"/></g>` +
    `<path d="M62 44 V26 H138 V44 H132 V32 H110 L104 38 L98 32 H68 V44 Z" fill="${HAIR}"/>` +
    `<rect x="68" y="46" width="22" height="16" fill="#d3d4cc"/><rect x="110" y="46" width="22" height="16" fill="#d3d4cc"/>` +
    `<rect x="76" y="50" width="7" height="7" fill="${C.black}"/><rect x="118" y="50" width="7" height="7" fill="${C.black}"/>` +
    `<path d="M70 68 H130 V74 H126 V80 H118 V84 H82 V80 H74 V74 H70 Z" fill="${C.black}"/>` +
    `<rect x="78" y="70" width="44" height="4" fill="#d3d4cc"/><rect x="84" y="78" width="32" height="3" fill="#d3d4cc"/>` +
    '</svg>'
  );
}

/** The pilot as an image address, ready for `new Image()`. */
export function pilotUrl(): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(pilotSvg())}`;
}
