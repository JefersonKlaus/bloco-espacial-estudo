import { shipTimeAt, type FleetShip } from '../../app/FleetRegistry';
import { KeplerOrbit, type Point } from '../../domain/physics/KeplerOrbit';
import type { CelestialBody } from '../../domain/world/CelestialBody';
import { stationPositionAt } from '../../domain/world/circularOrbit';
import type { SpaceStation } from '../../domain/world/SpaceStation';
import { formatAltitude } from '../format';
import { apsisText, drawApsisMark, mapLabel, PlanetMap, SPACE_COLOR, stationColor, type MapFrame, type ToScreen } from '../map/PlanetMap';
import { plasticShine, plasticStud } from '../sprites/canvasPlastic';

/** Abandoned ships (space debris) are plain gray plastic. */
export const DEBRIS_COLOR = '#8a93a6';

/** Plastic brick colors that tell ships apart on the map. */
const SHIP_COLORS = ['#f2cd37', '#fe8a18', '#e0302a', '#4aa3ff', '#5ee39a', '#f4f4f4'];
/** The map never zooms out further than this radius from the planet's center, meters. */
const MAX_VIEW_RADIUS = 60_000_000;

/** A ship as the map sees it: its orbit, turned to match the planet's spin when it launched. */
interface TrackedShip {
  readonly ship: FleetShip;
  readonly orbit: KeplerOrbit;
  /** Planet turn at its launch, radians, so all ships share one picture of the planet. */
  readonly turn: number;
  readonly color: string;
}

/** Something the player can click on the map: a ship or a station. */
export interface MapMarker {
  readonly kind: 'ship' | 'station';
  readonly id: string;
  readonly x: number;
  readonly y: number;
}

const scatter = (count: number) =>
  Array.from({ length: count }, (_, i) => {
    const a = Math.sin((i + 1) * 12.9898) * 43758.5453;
    const b = Math.sin((i + 1) * 78.233) * 12345.678;
    return { x: a - Math.floor(a), y: b - Math.floor(b), big: i % 9 === 0 };
  });
const stars = scatter(140);

/** Turns a point clockwise by `angle` (y points up), the way the planet spins. */
const turnPoint = (p: Point, angle: number): Point => ({
  x: p.x * Math.cos(angle) + p.y * Math.sin(angle),
  y: -p.x * Math.sin(angle) + p.y * Math.cos(angle),
});

/** Splits a point into the two numbers `toScreen` takes. */
const xy = (p: Point): [number, number] => [p.x, p.y];

/**
 * The big map at the space station, in the same look as the flight map (see
 * PlanetMap): the planet and its air, the stations, and every ship in orbit,
 * the followed one with its highest and lowest points.
 */
export class StationMap {
  private tracked: TrackedShip[] = [];
  private readonly planet: PlanetMap;

  constructor(
    private readonly body: CelestialBody,
    private readonly stations: readonly SpaceStation[],
  ) {
    this.planet = new PlanetMap(body);
  }

  setFleet(ships: readonly FleetShip[]): void {
    this.tracked = ships.flatMap((ship, i) => {
      const orbit = KeplerOrbit.fromState(this.body.gravitationalParameter, ship.state);
      if (!orbit) return [];
      const launchTime = ship.savedAt - ship.state.time;
      const color = ship.abandoned ? DEBRIS_COLOR : SHIP_COLORS[i % SHIP_COLORS.length];
      return [{ ship, orbit, turn: this.body.rotationRate * launchTime, color }];
    });
  }

  colorOf(id: string): string {
    return this.tracked.find((t) => t.ship.id === id)?.color ?? SHIP_COLORS[0];
  }

  /** Where a ship is now, around the planet's center, meters. */
  positionOf(id: string, worldTime: number): Point | null {
    const t = this.tracked.find((entry) => entry.ship.id === id);
    return t ? turnPoint(t.orbit.positionAt(shipTimeAt(t.ship, worldTime)), t.turn) : null;
  }

  orbitOf(id: string): KeplerOrbit | null {
    return this.tracked.find((t) => t.ship.id === id)?.orbit ?? null;
  }

    /** Draws one frame and returns where each station and ship ended up on screen, for clicks. */
  draw(ctx: CanvasRenderingContext2D, width: number, height: number, worldTime: number, selectedId: string | null, pickedStation: SpaceStation | null = null): MapMarker[] {
    const cx = width / 2;
    const cy = height / 2;
    const frame: MapFrame = { cx, cy, edge: Math.min(width, height) * 0.46, viewAltitude: this.viewAltitude() };
    const { toScreen, radiusOf } = this.planet.project(frame);

    ctx.fillStyle = SPACE_COLOR;
    ctx.fillRect(0, 0, width, height);
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    stars.forEach((s) => ctx.fillRect(s.x * width, s.y * height, s.big ? 2.5 : 1.5, s.big ? 2.5 : 1.5));

    this.planet.drawPlanet(ctx, frame, radiusOf, this.body.rotationRate * worldTime, 4);
    // Every station is named here: the map is big and they are what the player looks for.
    this.planet.drawStations(ctx, this.stations, toScreen, worldTime, true, () => true, (x) => (x > cx ? 'left' : 'right'));

    const markers: MapMarker[] = this.stations.map((station) => {
      const at = toScreen(...xy(stationPositionAt(this.body, station, worldTime)));
      return { kind: 'station', id: station.id, x: at.x, y: at.y };
    });
    if (pickedStation) this.drawPickedStation(ctx, pickedStation, radiusOf, markers, cx, cy);
    const ordered = [...this.tracked].sort((a, b) => Number(a.ship.id === selectedId) - Number(b.ship.id === selectedId));
    // Every orbit faintly; the followed ship's in its color, with its highest and lowest points.
    ordered.forEach((t) => {
      const selected = t.ship.id === selectedId;
      ctx.strokeStyle = selected ? t.color : 'rgba(255,255,255,0.22)';
      ctx.lineWidth = selected ? 2.5 : 1;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      t.orbit.outline(160).forEach((p, i) => {
        const q = toScreen(...xy(turnPoint(p, t.turn)));
        if (i === 0) ctx.moveTo(q.x, q.y);
        else ctx.lineTo(q.x, q.y);
      });
      ctx.closePath();
      ctx.stroke();
      if (selected) this.drawApsides(ctx, t, toScreen, cx, cy);
    });
    ordered.forEach((t) => {
      const selected = t.ship.id === selectedId;
      const { x, y } = toScreen(...xy(turnPoint(t.orbit.positionAt(shipTimeAt(t.ship, worldTime)), t.turn)));
      const size = selected ? 12 : 8;
      ctx.fillStyle = t.color;
      ctx.strokeStyle = '#1d2433';
      ctx.lineWidth = 2;
      // A single stud on top, so the marker reads as a tiny plastic brick.
      ctx.strokeRect(x - size / 4, y - size / 2 - 3, size / 2, 3);
      plasticStud(ctx, x, y - size / 2, size / 2, 3, t.color);
      ctx.fillStyle = t.color;
      ctx.fillRect(x - size / 2, y - size / 2, size, size);
      plasticShine(ctx, x - size / 2, y - size / 2, size, size);
      ctx.strokeRect(x - size / 2, y - size / 2, size, size);
      if (selected) {
        ctx.font = '700 13px Poppins, "Segoe UI", sans-serif';
        ctx.textAlign = 'left';
        ctx.lineWidth = 3;
        ctx.strokeText(t.ship.name, x + 11, y - 10);
        ctx.fillStyle = '#ffffff';
        ctx.fillText(t.ship.name, x + 11, y - 10);
      }
      markers.push({ kind: 'ship', id: t.ship.id, x, y });
    });
    return markers;
  }

  /**
   * The picked station's whole orbit as a solid ring in its color, and the
   * station as a small plastic brick with its height under its name.
   */
  private drawPickedStation(
    ctx: CanvasRenderingContext2D,
    station: SpaceStation,
    radiusOf: (r: number) => number,
    markers: readonly MapMarker[],
    cx: number,
    cy: number,
  ): void {
    const color = stationColor(station);
    ctx.strokeStyle = color;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(cx, cy, radiusOf(this.body.radius + station.orbitAltitude), 0, Math.PI * 2);
    ctx.stroke();
    // The picked station always has a marker: it is one of this map's stations.
    const { x, y } = markers.find((m) => m.kind === 'station' && m.id === station.id)!;
    const size = 12;
    ctx.fillStyle = color;
    ctx.fillRect(x - size / 2, y - size / 2, size, size);
    plasticShine(ctx, x - size / 2, y - size / 2, size, size);
    ctx.strokeStyle = '#1d2433';
    ctx.lineWidth = 2;
    ctx.strokeRect(x - size / 2, y - size / 2, size, size);
    const align = x > cx ? 'left' : 'right';
    mapLabel(ctx, formatAltitude(station.orbitAltitude), x + (align === 'right' ? -8 : 8), y + 8, color, align);
  }

  /** Ap and Pe on the followed ship's orbit, each labeled on the side away from the planet. */
  private drawApsides(ctx: CanvasRenderingContext2D, t: TrackedShip, toScreen: ToScreen, cx: number, cy: number): void {
    const R = this.body.radius;
    const { orbit } = t;
    // Periapsis lies along the periapsis angle; apoapsis straight across.
    const apsides: [string, number, number][] = [
      ['Pe', orbit.periapsisRadius, orbit.periapsisAngle],
      ['Ap', orbit.apoapsisRadius, orbit.periapsisAngle + Math.PI],
    ];
    apsides.forEach(([name, radius, angle]) => {
      const { x, y } = toScreen(...xy(turnPoint({ x: radius * Math.cos(angle), y: radius * Math.sin(angle) }, t.turn)));
      drawApsisMark(ctx, x, y, t.color);
      const dx = x - cx;
      const dy = y - cy;
      const len = Math.hypot(dx, dy);
      mapLabel(ctx, apsisText(name, radius - R, true), x + (dx / len) * 22, y + (dy / len) * 16, '#ffffff', 'center');
    });
  }

  /** How high the view reaches: every station and every ship's highest point, with some room to spare. */
  private viewAltitude(): number {
    const R = this.body.radius;
    const stationTop = Math.max(...this.stations.map((s) => s.orbitAltitude), R * 0.2);
    const shipTop = Math.max(0, ...this.tracked.map((t) => t.orbit.apoapsisRadius - R));
    return Math.min(MAX_VIEW_RADIUS - R, Math.max(stationTop, shipTop) * 1.12);
  }
}
