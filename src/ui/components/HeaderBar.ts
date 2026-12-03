import type { CelestialBody } from '../../domain/world/CelestialBody';
import type { ProgressStore, SaveStatus } from '../../save/ProgressStore';
import { tr } from '../../i18n';
import { el } from '../dom';
import { gearIcon, hangarIcon, menuIcon, missionsIcon, soundOffIcon, soundOnIcon, stationIcon } from '../icons';

/** Where the player is. */
export type Place = 'hangar' | 'missions' | 'station' | 'flight';

export interface HeaderActions {
  readonly onHangar: () => void;
  /** Mission control: the missions page. */
  readonly onMissions: () => void;
  readonly onStation: () => void;
  readonly onToggleSound: () => boolean;
  /** Opens the settings: language, password, sign out. */
  readonly onSettings: () => void;
}

const statusText = (status: SaveStatus): string =>
  ({ local: tr.header.statusLocal, saved: tr.header.statusSaved, saving: tr.header.statusSaving, error: tr.header.statusError })[status];

const placeName = (place: Place): string =>
  ({ hangar: tr.header.hangar, missions: tr.header.missions, station: tr.header.station, flight: tr.header.flight })[place];

/** One entry of the menu: an icon and its words. */
const menuItem = (id: string, icon: string, label: string, role = 'menuitem') =>
  el('button', { class: 'menu-item', type: 'button', role, id }, [
    el('span', { class: 'menu-icon', html: icon }),
    el('span', { class: 'menu-label', text: label }),
  ]);

/**
 * Top strip: one Menu button and the name of where the player is. The menu
 * lists the places (the assembly hangar, mission control, the space station),
 * sound and the settings, under the pilot's name and where the game is saved.
 */
export class HeaderBar {
  readonly element = el('header', { class: 'topbar' });
  private readonly button = el('button', {
    class: 'btn topbar-menu-btn',
    type: 'button',
    id: 'menu',
    'aria-haspopup': 'menu',
    'aria-expanded': 'false',
    'aria-controls': 'menu-list',
  }, [el('span', { class: 'menu-icon', html: menuIcon }), el('span', { class: 'menu-word', text: tr.header.menu })]);
  private readonly place = el('h1', { class: 'topbar-place' });
  private readonly status = el('span', { class: 'save-status', id: 'save-status', role: 'status' });
  private readonly menu = el('div', { class: 'topbar-menu', id: 'menu-list', role: 'menu', 'aria-label': tr.header.menu, hidden: true });
  private readonly places: Record<Exclude<Place, 'flight'>, HTMLButtonElement>;
  private readonly unsubscribe: () => void;
  private readonly onOutside = (event: Event) => {
    if (!this.element.contains(event.target as Node)) this.close();
  };

  constructor(body: CelestialBody, pilotName: string, private readonly progress: ProgressStore, actions: HeaderActions) {
    this.places = {
      hangar: menuItem('hangar', hangarIcon, tr.header.hangar),
      missions: menuItem('missions', missionsIcon, tr.header.missions),
      station: menuItem('station', stationIcon, tr.header.station),
    };
    const sound = menuItem('sound', soundOnIcon, tr.header.soundOn, 'menuitemcheckbox');
    sound.setAttribute('aria-checked', 'true');
    const settings = menuItem('settings', gearIcon, tr.header.settings);
    settings.setAttribute('aria-haspopup', 'dialog');
    const pick = (item: HTMLButtonElement, action: () => void) =>
      item.addEventListener('click', () => {
        this.close();
        action();
      });
    pick(this.places.hangar, actions.onHangar);
    pick(this.places.missions, actions.onMissions);
    pick(this.places.station, actions.onStation);
    pick(settings, actions.onSettings);
    sound.addEventListener('click', () => {
      const on = actions.onToggleSound();
      sound.setAttribute('aria-checked', String(on));
      sound.querySelector('.menu-icon')!.innerHTML = on ? soundOnIcon : soundOffIcon;
      sound.querySelector('.menu-label')!.textContent = on ? tr.header.soundOn : tr.header.soundOff;
    });
    this.menu.append(
      el('div', { class: 'menu-who' }, [el('strong', { class: 'pilot-name', text: pilotName }), this.status]),
      this.places.hangar,
      this.places.missions,
      this.places.station,
      el('hr', { class: 'menu-line' }),
      sound,
      settings,
    );
    this.button.addEventListener('click', () => (this.menu.hidden ? this.open() : this.close()));
    this.menu.addEventListener('keydown', (event) => this.keys(event));
    this.element.append(
      this.button,
      this.place,
      // The world's name, for screen readers: the whole game is on Earth for now.
      el('span', { class: 'visually-hidden topbar-title', text: body.name }),
      this.menu,
    );
    this.renderStatus();
    this.unsubscribe = progress.subscribe(() => this.renderStatus());
  }

  /** Where the player is now: its name at the top, and marked in the menu. */
  setPlace(place: Place): void {
    this.place.textContent = placeName(place);
    Object.entries(this.places).forEach(([name, item]) => {
      if (name === place) item.setAttribute('aria-current', 'page');
      else item.removeAttribute('aria-current');
    });
  }

  /** Stops following the save status (the game is closing). */
  dispose(): void {
    this.unsubscribe();
    document.removeEventListener('click', this.onOutside);
  }

  private open(): void {
    this.menu.hidden = false;
    this.button.setAttribute('aria-expanded', 'true');
    document.addEventListener('click', this.onOutside);
    this.items()[0].focus();
  }

  private close(): void {
    this.menu.hidden = true;
    this.button.setAttribute('aria-expanded', 'false');
    document.removeEventListener('click', this.onOutside);
  }

  private items(): HTMLButtonElement[] {
    return [...this.menu.querySelectorAll<HTMLButtonElement>('.menu-item')];
  }

  /** Esc closes the menu, the arrow keys go up and down its list. */
  private keys(event: KeyboardEvent): void {
    if (event.key === 'Escape') {
      this.close();
      this.button.focus();
      return;
    }
    const step = event.key === 'ArrowDown' ? 1 : event.key === 'ArrowUp' ? -1 : 0;
    if (step === 0) return;
    event.preventDefault();
    const items = this.items();
    const at = items.indexOf(document.activeElement as HTMLButtonElement);
    items[(at + step + items.length) % items.length].focus();
  }

  private renderStatus(): void {
    const status = this.progress.status;
    this.status.textContent = statusText(status);
    this.status.dataset.status = status;
    // The menu button shows a dot while saving, and when the game could not be saved.
    this.button.dataset.status = status;
  }
}
