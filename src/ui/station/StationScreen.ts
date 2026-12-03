import { fmt, tr } from '../../i18n';
import type { FleetRegistry, FleetShip } from '../../app/FleetRegistry';
import type { StationSelection } from '../../app/StationSelection';
import type { ShipCommand } from '../../app/ShipCommand';
import type { UniverseClock } from '../../app/UniverseClock';
import { resolveParts } from '../../domain/assembly/Footprint';
import type { PartCatalog } from '../../domain/parts/PartCatalog';
import type { CelestialBody } from '../../domain/world/CelestialBody';
import { circularOrbitPeriod, circularOrbitSpeed } from '../../domain/world/circularOrbit';
import type { SpaceStation } from '../../domain/world/SpaceStation';
import { brickButton } from '../components/brickButton';
import { el } from '../dom';
import { formatAltitude, formatDuration, formatSpeed } from '../format';
import { compose } from '../sprites/vesselImages';
import { mapLegend } from '../map/PlanetMap';
import { StationMap, type MapMarker } from './StationMap';

const WARPS = [1, 5, 50, 500] as const;
const START_WARP = 5;
const PICK_RADIUS = 16;

export interface StationActions {
  /** Go to the ship and take command of it: its program can be changed there, in flight. */
  readonly onFly: (ship: FleetShip) => void;
}

/**
 * The space station: every ship still in orbit, the four stations, and a
 * live map with time warp. Pick a ship in the list or on the map to follow it,
 * then Fly to go to it and take command; its program is changed there, in
 * flight. A ship can be abandoned: it stays up here as space debris for good. Pick a station the
 * same way to see its orbit; the pick is kept in `selection` for later use.
 */
export class StationScreen {
  readonly element = el('div', { class: 'station', hidden: true, role: 'region', 'aria-label': tr.station.label });
  private readonly list = el('ul', { class: 'fleet-list' });
  private readonly detail = el('div', { class: 'station-detail', hidden: true });
  private readonly canvas = el('canvas', { class: 'station-canvas' });
  private readonly warpButtons: HTMLButtonElement[] = [];
  private readonly map: StationMap;
  private readonly fly = brickButton(tr.station.fly, 'station-fly');
  private readonly flyHint = el('p', { class: 'result-hint station-fly-hint' });
  private flyable: FleetShip | null = null;
  /** The ship whose card asks "abandon it for good?". */
  private confirmingAbandon: string | null = null;
  private ships: readonly FleetShip[] = [];
  /** Abandoned ships (space debris) are out of sight unless the player asks to see them. */
  private showDebris = false;
  private readonly debrisBox = el('input', { type: 'checkbox', id: 'show-debris' });
  private selectedId: string | null = null;
  private markers: MapMarker[] = [];
  /** Which pick the card beside the map shows: the followed ship or the picked station. */
  private focus: 'ship' | 'station' = 'ship';
  private readonly stationButtons: HTMLButtonElement[];
  private detailValues: HTMLElement[] = [];
  private warp: number = START_WARP;
  private frame = 0;
  private lastTick = 0;
  private lastDetail = 0;

  constructor(
    private readonly body: CelestialBody,
    private readonly stations: readonly SpaceStation[],
    private readonly selection: StationSelection,
    private readonly fleet: FleetRegistry,
    private readonly clock: UniverseClock,
    private readonly catalog: PartCatalog,
    private readonly command: ShipCommand,
    private readonly actions: StationActions,
  ) {
    this.map = new StationMap(body, stations);
    this.canvas.setAttribute('aria-label', fmt(tr.station.mapLabel, { body: body.name }));
    this.fly.addEventListener('click', () => this.takeCommand());
    const controls = el('div', { class: 'flight-controls station-controls' }, [el('span', { class: 'station-warp-label', text: tr.station.timeWarp })]);
    WARPS.forEach((w) => {
      const button = el('button', { class: 'btn btn-small', type: 'button', id: `warp-${w}`, text: `${w}×` });
      button.addEventListener('click', () => this.setWarp(w));
      this.warpButtons.push(button);
      controls.append(button);
    });
    this.canvas.addEventListener('click', (event) => this.pickAt(event));
    this.debrisBox.addEventListener('change', () => {
      this.showDebris = this.debrisBox.checked;
      this.reload();
      if (!this.ships.some((s) => s.id === this.selectedId)) this.selectedId = this.ships[0]?.id ?? null;
      this.renderList();
      this.renderDetail();
      this.renderFly();
    });
    this.stationButtons = stations.map((s) => {
      const button = el('button', { class: `station-item is-${s.status}`, type: 'button', 'aria-pressed': 'false' }, [
        el('span', { class: 'station-dot', 'aria-hidden': 'true' }),
        el('strong', { text: s.name }),
        el('span', { class: 'station-meta', text: `${formatAltitude(s.orbitAltitude)} · ${tr.station[s.status]}` }),
      ]);
      button.addEventListener('click', () => this.pickStation(s.id));
      return button;
    });
    selection.subscribe(() => this.renderStations());

    const side = el('aside', { class: 'station-side' }, [
      el('h2', { class: 'station-title', text: tr.station.title }),
      el('p', { class: 'card-hint', text: fmt(tr.station.hint, { body: body.name }) }),
      el('h3', { class: 'station-heading', text: tr.station.shipsInFlight }),
      el('label', { class: 'debris-toggle', for: 'show-debris' }, [this.debrisBox, el('span', { text: tr.station.showDebris })]),
      this.list,
      el('h3', { class: 'station-heading', text: tr.station.stations }),
      el(
        'ul',
        { class: 'station-list' },
        this.stationButtons.map((button) => el('li', {}, [button])),
      ),
      el('div', { class: 'station-fly' }, [this.fly, this.flyHint]),
    ]);
    const legend = mapLegend(body, { name: tr.station.followedShip, detail: tr.station.itsOrbit }, { name: tr.station.pickedStation, detail: tr.station.itsOrbit });
    this.element.append(side, el('div', { class: 'station-view' }, [this.canvas, this.detail, legend, controls]));
  }

  /** Shows the station, following `selectId` when given (else the newest ship). */
  open(selectId?: string): void {
    this.reload();
    this.selectedId = selectId && this.ships.some((s) => s.id === selectId) ? selectId : (this.ships[0]?.id ?? null);
    this.focus = 'ship';
    this.setWarp(START_WARP);
    this.renderStations();
    this.renderList();
    this.renderDetail();
    this.renderFly();
    this.element.hidden = false;
    this.lastTick = performance.now();
    cancelAnimationFrame(this.frame);
    this.frame = requestAnimationFrame((t) => this.tick(t));
  }

  close(): void {
    cancelAnimationFrame(this.frame);
    this.clock.save();
    this.element.hidden = true;
  }

  /** Takes the fleet again from the registry, without the debris unless it is asked for. */
  private reload(): void {
    this.ships = this.fleet.list().filter((s) => this.showDebris || !s.abandoned);
    this.map.setFleet(this.ships);
  }

  /** Fly is only open for a picked ship that can be commanded; the hint under it says why not. */
  private renderFly(): void {
    const ship = this.ships.find((s) => s.id === this.selectedId);
    this.flyable = null;
    // With any ships at all, one is always picked.
    if (!ship) this.flyHint.textContent = tr.station.nothingToFly;
    else {
      const check = this.command.check(ship);
      if (check.ok) this.flyable = ship;
      this.flyHint.textContent = check.ok ? fmt(tr.station.goTo, { name: ship.name }) : check.reason;
    }
    this.fly.disabled = !this.flyable;
  }

  /** Only reachable while Fly is enabled, so there is a ship to go to. */
  private takeCommand(): void {
    const ship = this.flyable!;
    this.close();
    this.actions.onFly(ship);
  }

  private setWarp(warp: number): void {
    this.warp = warp;
    this.warpButtons.forEach((b, i) => b.classList.toggle('is-on', WARPS[i] === warp));
  }

  private select(id: string | null): void {
    this.selectedId = id;
    this.focus = 'ship';
    this.renderList();
    this.renderDetail();
    this.renderFly();
  }

  /** Picks a station and shows its card; the list and map follow the shared pick. */
  private pickStation(id: string): void {
    this.focus = 'station';
    this.selection.select(id);
    this.renderDetail();
  }

  private renderStations(): void {
    const picked = this.selection.selected?.id ?? null;
    this.stationButtons.forEach((button, i) => {
      const on = this.stations[i].id === picked;
      button.classList.toggle('is-selected', on);
      button.setAttribute('aria-pressed', String(on));
    });
  }

  private renderList(): void {
    if (this.ships.length === 0) {
      this.list.replaceChildren(
        el('li', { class: 'fleet-empty' }, [
          el('strong', { text: tr.station.noShips }),
          el('span', { text: fmt(tr.station.noShipsText, { body: this.body.name }) }),
        ]),
      );
      return;
    }
    this.list.replaceChildren(
      ...this.ships.map((ship) => {
        const orbit = this.map.orbitOf(ship.id);
        const picture = this.picture(ship);
        const button = el(
          'button',
          {
            class: `fleet-ship${ship.id === this.selectedId ? ' is-selected' : ''}${ship.abandoned ? ' is-debris' : ''}`,
            type: 'button',
            'aria-pressed': String(ship.id === this.selectedId),
          },
          [
            el('span', { class: 'fleet-swatch', style: `background:${this.map.colorOf(ship.id)}`, 'aria-hidden': 'true' }),
            picture,
            el('span', { class: 'fleet-text' }, [
              el('strong', { text: ship.name }),
              el('span', {
                class: 'fleet-orbit',
                text: this.orbitText(ship.abandoned === true, orbit ? `${formatAltitude(orbit.periapsisRadius - this.body.radius)} × ${formatAltitude(orbit.apoapsisRadius - this.body.radius)}` : tr.station.orbitUnknown),
              }),
            ]),
          ],
        );
        button.addEventListener('click', () => this.select(ship.id));
        return el('li', {}, [button]);
      }),
    );
  }

  /** A ship's orbit in the list, marked when it is debris. */
  private orbitText(debris: boolean, orbit: string): string {
    return debris ? fmt(tr.station.debris, { orbit }) : orbit;
  }

  private picture(ship: FleetShip): HTMLElement {
    const known = ship.parts.filter((p) => this.catalog.has(p.partId));
    if (known.length === 0) return el('span', { class: 'fleet-picture' });
    const image = compose(resolveParts(known.map((p, i) => ({ ...p, uid: i + 1 })), this.catalog), 8);
    return el('img', { class: 'fleet-picture', src: image.image.src, alt: '', width: image.width, height: image.height });
  }

  /** The picked station, while the card is about it. */
  private focusedStation(): SpaceStation | null {
    return this.focus === 'station' ? this.selection.selected : null;
  }

  /** Builds the card for the picked station or the selected ship; `updateDetail` then refreshes a ship's numbers. */
  private renderDetail(): void {
    const station = this.focusedStation();
    if (station) {
      this.renderStationDetail(station);
      return;
    }
    const ship = this.ships.find((s) => s.id === this.selectedId);
    if (!ship || !this.map.orbitOf(ship.id)) {
      this.detail.hidden = true;
      this.detailValues = [];
      return;
    }
    const labels = this.detailRows(ship).map(([label]) => label);
    this.detailValues = labels.map(() => el('dd'));
    this.detail.replaceChildren(
      el('h3', { class: 'station-detail-title', text: ship.name }),
      ...(ship.abandoned ? [el('p', { class: 'station-detail-note debris-note', text: tr.station.abandonedNote })] : []),
      el('dl', { class: 'hud-list' }, labels.flatMap((label, i) => [el('dt', { text: label }), this.detailValues[i]])),
      ...(ship.abandoned ? [] : this.abandonControls(ship)),
    );
    this.detail.hidden = false;
    this.updateDetail();
  }

  /**
   * Abandon, in two steps: nothing in space is ever deleted, so an abandoned
   * ship stays up here as space debris and can never be flown again.
   */
  private abandonControls(ship: FleetShip): HTMLElement[] {
    if (this.confirmingAbandon !== ship.id) {
      const abandon = el('button', { class: 'btn btn-small', type: 'button', id: 'abandon', text: tr.station.abandon });
      abandon.addEventListener('click', () => {
        this.confirmingAbandon = ship.id;
        this.renderDetail();
      });
      return [abandon];
    }
    const yes = el('button', { class: 'btn btn-small is-danger', type: 'button', id: 'abandon-yes', text: tr.station.abandonForGood });
    const no = el('button', { class: 'btn btn-small', type: 'button', id: 'abandon-no', text: tr.station.keepIt });
    yes.addEventListener('click', () => {
      this.confirmingAbandon = null;
      this.fleet.abandon(ship.id);
      this.reload();
      this.select(this.ships.some((s) => s.id === ship.id) ? ship.id : (this.ships[0]?.id ?? null));
    });
    no.addEventListener('click', () => {
      this.confirmingAbandon = null;
      this.renderDetail();
    });
    return [
      el('p', { class: 'station-detail-note abandon-warning', text: fmt(tr.station.abandonQuestion, { name: ship.name }) }),
      el('div', { class: 'abandon-actions' }, [no, yes]),
    ];
  }

  /** A station's orbit is round and never changes, so its card is built once. */
  private renderStationDetail(station: SpaceStation): void {
    this.detailValues = [];
    const clear = el('button', { class: 'btn btn-small', type: 'button', id: 'unpick-station', text: tr.station.unpick });
    clear.addEventListener('click', () => {
      this.selection.select(null);
      this.focus = 'ship';
      this.renderDetail();
    });
    const rows: [string, string][] = [
      [tr.station.status, station.status === 'active' ? tr.station.crewed : tr.station.abandonedStatus],
      [tr.station.height, formatAltitude(station.orbitAltitude)],
      [tr.station.speed, formatSpeed(circularOrbitSpeed(this.body, station.orbitAltitude))],
      [tr.station.oneOrbit, formatDuration(circularOrbitPeriod(this.body, station.orbitAltitude))],
    ];
    this.detail.replaceChildren(
      el('h3', { class: 'station-detail-title', text: station.name }),
      el('p', { class: 'station-detail-note', text: station.description }),
      el('dl', { class: 'hud-list' }, rows.flatMap(([label, value]) => [el('dt', { text: label }), el('dd', { text: value })])),
      clear,
    );
    this.detail.hidden = false;
  }

  private updateDetail(): void {
    if (this.focusedStation()) return;
    const ship = this.ships.find((s) => s.id === this.selectedId);
    if (!ship) return;
    this.detailRows(ship).forEach(([, value], i) => {
      if (this.detailValues[i] && this.detailValues[i].textContent !== value) this.detailValues[i].textContent = value;
    });
  }

  private detailRows(ship: FleetShip): [string, string][] {
    const orbit = this.map.orbitOf(ship.id);
    if (!orbit) return [];
    const now = this.clock.now();
    // A ship with a known orbit is always on the map.
    const position = this.map.positionOf(ship.id, now)!;
    const radius = Math.hypot(position.x, position.y);
    const speed = Math.sqrt(this.body.gravitationalParameter * (2 / radius - 1 / orbit.semiMajorAxis));
    return [
      [tr.station.heightNow, formatAltitude(radius - this.body.radius)],
      [tr.station.speed, formatSpeed(speed)],
      [tr.station.lowest, formatAltitude(orbit.periapsisRadius - this.body.radius)],
      [tr.station.highest, formatAltitude(orbit.apoapsisRadius - this.body.radius)],
      [tr.station.oneOrbit, formatDuration(orbit.period)],
      [tr.station.flyingFor, formatDuration(now - (ship.savedAt - ship.state.time))],
      [tr.station.cost, String(ship.cost)],
    ];
  }

  private pickAt(event: MouseEvent): void {
    const rect = this.canvas.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;
    let best: MapMarker | null = null;
    let bestDistance = PICK_RADIUS;
    for (const marker of this.markers) {
      const d = Math.hypot(marker.x - x, marker.y - y);
      if (d < bestDistance) {
        best = marker;
        bestDistance = d;
      }
    }
    if (best?.kind === 'ship') this.select(best.id);
    else if (best) this.pickStation(best.id);
  }

  private tick(now: number): void {
    const elapsed = Math.min(0.1, (now - this.lastTick) / 1000);
    this.lastTick = now;
    this.clock.warp(elapsed * (this.warp - 1));
    this.draw();
    // The numbers change slowly: refresh them a few times a second, not every frame.
    if (now - this.lastDetail > 250) {
      this.lastDetail = now;
      this.updateDetail();
    }
    this.frame = requestAnimationFrame((t) => this.tick(t));
  }

  private draw(): void {
    const rect = this.canvas.getBoundingClientRect();
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = Math.max(1, Math.round(rect.width));
    const h = Math.max(1, Math.round(rect.height));
    if (this.canvas.width !== w * dpr || this.canvas.height !== h * dpr) {
      this.canvas.width = w * dpr;
      this.canvas.height = h * dpr;
    }
    const ctx = this.canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.markers = this.map.draw(ctx, w, h, this.clock.now(), this.selectedId, this.selection.selected);
  }
}
