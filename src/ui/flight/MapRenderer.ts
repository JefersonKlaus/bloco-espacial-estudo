import type { FlightSample } from '../../domain/flight/FlightResult';
import { predictPath, type Apsis, type PredictedPath } from '../../domain/physics/Trajectory';
import type { CelestialBody } from '../../domain/world/CelestialBody';
import type { SpaceStation } from '../../domain/world/SpaceStation';
import { apsisText, drawApsisMark, LABEL_FONT, mapLabel, MAX_VIEW_RADII, PATH_COLOR, PlanetMap, SPACE_COLOR, type MapFrame, type ToScreen } from '../map/PlanetMap';

/** The map always reaches at least this high above the ground, in meters. */
const MIN_VIEW_ALTITUDE = 300_000;

/**
 * The round map during a flight (see PlanetMap for the look): the planet, its
 * air, the stations, the ship, and where its path goes from here, with its
 * highest (Ap) and lowest (Pe) points. It zooms out smoothly as the orbit grows.
 */
export class MapRenderer {
  private viewAltitude = MIN_VIEW_ALTITUDE;
  private readonly planet: PlanetMap;

  constructor(
    private readonly body: CelestialBody,
    private readonly stations: readonly SpaceStation[],
  ) {
    this.planet = new PlanetMap(body);
  }

  /** Back to the planet-sized view, for a new flight. */
  reset(): void {
    this.viewAltitude = MIN_VIEW_ALTITUDE;
  }

  draw(ctx: CanvasRenderingContext2D, size: number, current: FlightSample): void {
    const R = this.body.radius;
    const state = { x: current.x, y: current.y, vx: current.vx, vy: current.vy, time: current.time };
    const path = predictPath(this.body.gravitationalParameter, R, state, R * MAX_VIEW_RADII);
    this.zoomTo(this.targetAltitude(current, path.apoapsis));

    const center = size / 2;
    const frame: MapFrame = { cx: center, cy: center, edge: size / 2 - 6, viewAltitude: this.viewAltitude };
    const { toScreen, radiusOf } = this.planet.project(frame);
    const big = size > 300;

    ctx.clearRect(0, 0, size, size);
    ctx.save();
    ctx.beginPath();
    ctx.arc(center, center, size / 2 - 1, 0, Math.PI * 2);
    ctx.clip();
    ctx.fillStyle = SPACE_COLOR;
    ctx.fillRect(0, 0, size, size);

    this.planet.drawPlanet(ctx, frame, radiusOf, this.body.rotationRate * current.time, big ? 4 : 3);
    // Only the crewed station is named, on the side toward the map's middle so it never runs off the edge.
    this.planet.drawStations(
      ctx,
      this.stations,
      toScreen,
      current.time,
      big,
      (station) => big && station.status === 'active',
      (x) => (x > center ? 'right' : 'left'),
    );

    // On the pad there is no path yet.
    const onPad = current.altitude < 50 && current.speed < 1;
    if (!onPad) this.drawPath(ctx, path, toScreen, center, big);

    const ship = toScreen(current.x, current.y);
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#1d2433';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(ship.x, ship.y, big ? 5.5 : 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    ctx.strokeStyle = '#1d2433';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(center, center, size / 2 - 1, 0, Math.PI * 2);
    ctx.stroke();
  }

  private drawPath(ctx: CanvasRenderingContext2D, path: PredictedPath, toScreen: ToScreen, center: number, big: boolean): void {
    ctx.strokeStyle = PATH_COLOR;
    ctx.lineWidth = big ? 2.5 : 2;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    path.points.forEach((p, i) => {
      const at = toScreen(p.x, p.y);
      if (i === 0) ctx.moveTo(at.x, at.y);
      else ctx.lineTo(at.x, at.y);
    });
    ctx.stroke();
    if (path.hitsGround) {
      const end = path.points[path.points.length - 1];
      const at = toScreen(end.x, end.y);
      this.drawCross(ctx, at.x, at.y, big ? 5 : 4);
    }
    this.drawApsis(ctx, path.apoapsis, 'Ap', toScreen, center, big);
    this.drawApsis(ctx, path.periapsis, 'Pe', toScreen, center, big);
  }

  /** How high the map should reach: the ship, and the top of its orbit, with some room to spare. */
  private targetAltitude(current: FlightSample, apoapsis: Apsis | null): number {
    const R = this.body.radius;
    const highest = Math.max(current.altitude, apoapsis ? apoapsis.altitude : 0) * 1.2;
    return Math.min(R * (MAX_VIEW_RADII - 1), Math.max(MIN_VIEW_ALTITUDE, highest));
  }

  private zoomTo(target: number): void {
    this.viewAltitude += (target - this.viewAltitude) * 0.08;
  }

  private drawApsis(ctx: CanvasRenderingContext2D, apsis: Apsis | null, name: string, toScreen: ToScreen, center: number, big: boolean): void {
    if (!apsis) return;
    const { x, y } = toScreen(apsis.point.x, apsis.point.y);
    drawApsisMark(ctx, x, y);
    const text = apsisText(name, apsis.altitude, big);
    const at = this.labelPosition(ctx, text, x, y, center);
    mapLabel(ctx, text, at.x, at.y, '#ffffff', 'center');
  }

  /**
   * Where an apsis label goes: on the outside of the orbit, away from the
   * planet, or on the inside when the outside would run off the round map.
   */
  private labelPosition(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, center: number): { x: number; y: number } {
    ctx.font = LABEL_FONT;
    const halfWidth = ctx.measureText(text).width / 2 + 3;
    const halfHeight = 7;
    const edge = center - 4;
    const dx = x - center;
    const dy = y - center;
    const len = Math.hypot(dx, dy) || 1;
    const at = (distance: number) => ({ x: x + (dx / len) * distance, y: y + (dy / len) * distance });
    const fits = (p: { x: number; y: number }) =>
      Math.hypot(Math.abs(p.x - center) + halfWidth, Math.abs(p.y - center) + halfHeight) <= edge;
    if (fits(at(14))) return at(14);
    for (let distance = -16; distance >= -80; distance -= 4) {
      if (fits(at(distance))) return at(distance);
    }
    return at(-16);
  }

  private drawCross(ctx: CanvasRenderingContext2D, x: number, y: number, r: number): void {
    ctx.strokeStyle = '#ff6b5e';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x - r, y - r);
    ctx.lineTo(x + r, y + r);
    ctx.moveTo(x + r, y - r);
    ctx.lineTo(x - r, y + r);
    ctx.stroke();
  }
}
