/** Small line icons for the menu, drawn in the text color. */
const icon = (paths: string): string =>
  `<svg class="icon" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;

/** Three lines: the menu. */
export const menuIcon = icon('<path d="M4 6h16M4 12h16M4 18h16"/>');
/** Mission control: a flag on a pole. */
export const missionsIcon = icon('<path d="M5 22V3"/><path d="M5 4h12l-2.5 4L17 12H5"/>');
/** A station: a round module with two solar panels. */
export const stationIcon = icon('<rect x="1" y="4" width="6" height="16" rx="0.5"/><rect x="17" y="4" width="6" height="16" rx="0.5"/><path d="M1 12h6M17 12h6M7 12h3M14 12h3"/><circle cx="12" cy="12" r="2.5"/>');
/** The hangar: a shed with a wide door. */
export const hangarIcon = icon('<path d="M3 21V10l9-6 9 6v11"/><path d="M7 21v-7h10v7"/>');
export const soundOnIcon = icon('<path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/>');
export const soundOffIcon = icon('<path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M17 9l5 6M22 9l-5 6"/>');
export const gearIcon = icon('<path d="M18.6 9.2L21.7 9.7L21.7 14.3L18.6 14.8L20.5 17.3L17.3 20.5L14.8 18.6L14.3 21.7L9.7 21.7L9.2 18.6L6.7 20.5L3.5 17.3L5.4 14.8L2.3 14.3L2.3 9.7L5.4 9.2L3.5 6.7L6.7 3.5L9.2 5.4L9.7 2.3L14.3 2.3L14.8 5.4L17.3 3.5L20.5 6.7Z"/><circle cx="12" cy="12" r="3"/>');
