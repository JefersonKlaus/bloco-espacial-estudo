import { fmt, tr } from '../../i18n';
import type { Point } from '../../domain/physics/KeplerOrbit';
import type { CelestialBody } from '../../domain/world/CelestialBody';
import { stationPositionAt } from '../../domain/world/circularOrbit';
import type { SpaceStation } from '../../domain/world/SpaceStation';
import { el } from '../dom';
import { formatAltitude } from '../format';
import { airLayers, layerAltitude, type AirLayer } from './airLayers';
import { drawPlanetDisc } from './PlanetDisc';

/** How far out a map can zoom, from the planet's center, in planet radii. */
export const MAX_VIEW_RADII = 12;
/** Share of the map's radius taken by the planet when zoomed in, and when zoomed all the way out. */
const PLANET_SHARE_NEAR = 0.42;
const PLANET_SHARE_FAR = 0.16;
/** The air is drawn this thick, as a share of the planet's drawn radius. */
const AIR_SHARE = 0.5;

export const PATH_COLOR = '#ffd23f';
export const SPACE_COLOR = '#0b1030';
const AIR_EDGE_COLOR = 'rgba(255,255,255,0.75)';
const STATION_COLOR = '#5ee39a';
/** A picked abandoned station and its orbit: the gray of its square, made solid so it stands out. */
const OLD_STATION_COLOR = '#c5ccdb';

/** The color a station and its orbit are drawn in when picked. */
export const stationColor = (station: SpaceStation): string => (station.status === 'active' ? STATION_COLOR : OLD_STATION_COLOR);
export const LABEL_FONT = '600 11px Poppins, "Segoe UI", system-ui, sans-serif';

/** Where a point around the planet (meters, y up) lands on the canvas. */
export type ToScreen = (x: number, y: number) => Point;

/** A map's framing: its middle on the canvas, how far out it reaches in pixels and in meters above the ground. */
export interface MapFrame {
  readonly cx: number;
  readonly cy: number;
  /** Pixels from the middle to the edge of the view. */
  readonly edge: number;
  /** The view reaches this high above the ground at its edge, meters. */
  readonly viewAltitude: number;
}

/**
 * The look every map of a planet shares, like a tracking view in a space game:
 * the planet with its seas and continents, the air in bands (thick, thin, space
 * with a trace of air), one dashed line where the air ends for good, the
 * stations as small squares, and orbits with their highest (Ap) and lowest (Pe)
 * points.
 *
 * The air is only a few dozen kilometers thick, a sliver next to a planet
 * thousands of kilometers wide, so the map stretches the height above the
 * ground: every band gets the same room, and space beyond is drawn to scale out
 * to the edge of the view. Directions stay true, so ships and their paths always
 * sit in the right band.
 */
export class PlanetMap {
  readonly layers: readonly AirLayer[];

  constructor(readonly body: CelestialBody) {
    this.layers = airLayers(body);
  }

  /**
   * Where a point `r` meters from the planet's center lands, in pixels from the
   * map's middle: the planet to scale, each band of air the same thickness,
   * then space to scale out to the edge.
   */
  radialScale(edge: number, viewAltitude: number): (r: number) => number {
    const R = this.body.radius;
    const zoomedOut = Math.log((R + viewAltitude) / R) / Math.log(MAX_VIEW_RADII);
    const planet = edge * (PLANET_SHARE_NEAR - (PLANET_SHARE_NEAR - PLANET_SHARE_FAR) * zoomedOut);
    const band = this.layers.length > 0 ? (planet * AIR_SHARE) / this.layers.length : 0;
    const knots = [0, ...this.layers.map((layer) => layer.to)];
    const airTop = knots[knots.length - 1];
    const airTopPixels = planet + band * this.layers.length;
    const spaceScale = (edge - airTopPixels) / (viewAltitude - airTop);
    return (r) => {
      const altitude = r - R;
      if (altitude <= 0) return (Math.max(0, r) / R) * planet;
      for (let i = 1; i < knots.length; i++) {
        if (altitude <= knots[i]) return planet + band * (i - 1 + (altitude - knots[i - 1]) / (knots[i] - knots[i - 1]));
      }
      return airTopPixels + (altitude - airTop) * spaceScale;
    };
  }

  /** The projection for one frame, and the radial scale it is built on. */
  project(frame: MapFrame): { toScreen: ToScreen; radiusOf: (r: number) => number } {
    const radiusOf = this.radialScale(frame.edge, frame.viewAltitude);
    const toScreen: ToScreen = (x, y) => {
      const r = Math.hypot(x, y);
      const k = radiusOf(r) / r;
      return { x: frame.cx + x * k, y: frame.cy - y * k };
    };
    return { toScreen, radiusOf };
  }

  /** The air in bands, the dashed line where it ends, the planet turned by `spin` radians, and the launch pad on it. */
  drawPlanet(ctx: CanvasRenderingContext2D, frame: MapFrame, radiusOf: (r: number) => number, spin: number, padSize: number): void {
    const { cx, cy } = frame;
    const R = this.body.radius;
    [...this.layers].reverse().forEach((layer) => {
      ctx.fillStyle = SPACE_COLOR;
      ctx.beginPath();
      ctx.arc(cx, cy, radiusOf(R + layer.to), 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = layer.color;
      ctx.fill();
    });
    if (this.layers.length > 0) {
      ctx.strokeStyle = AIR_EDGE_COLOR;
      ctx.lineWidth = 1.5;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.arc(cx, cy, radiusOf(R + this.layers[this.layers.length - 1].to), 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    const planet = radiusOf(R);
    drawPlanetDisc(ctx, this.body, cx, cy, planet, spin);
    ctx.fillStyle = '#e0302a';
    ctx.beginPath();
    ctx.arc(cx + Math.sin(spin) * planet, cy - Math.cos(spin) * planet, padSize, 0, Math.PI * 2);
    ctx.fill();
  }

  /**
   * Each station as a small square, without its orbit: the only lines on a map
   * are the air's edge and the paths. `named` says whose names to write;
   * `nameAt` picks the side for a name, given where the square is.
   */
  drawStations(
    ctx: CanvasRenderingContext2D,
    stations: readonly SpaceStation[],
    toScreen: ToScreen,
    time: number,
    big: boolean,
    named: (station: SpaceStation) => boolean,
    nameAt: (x: number) => CanvasTextAlign,
  ): void {
    stations.forEach((station) => {
      const active = station.status === 'active';
      const at = stationPositionAt(this.body, station, time);
      const { x, y } = toScreen(at.x, at.y);
      ctx.fillStyle = active ? STATION_COLOR : 'rgba(168,177,196,0.7)';
      const half = active ? (big ? 4 : 3) : 2.5;
      ctx.fillRect(x - half, y - half, half * 2, half * 2);
      if (named(station)) {
        const align = nameAt(x);
        mapLabel(ctx, station.name, x + (align === 'right' ? -8 : 8), y - 8, active ? STATION_COLOR : 'rgba(197,204,219,0.85)', align);
      }
    });
  }
}

/** Ap or Pe: a small triangle on the orbit, in the path's color. */
export function drawApsisMark(ctx: CanvasRenderingContext2D, x: number, y: number, color = PATH_COLOR): void {
  ctx.fillStyle = color;
  ctx.strokeStyle = '#1d2433';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(x, y - 6);
  ctx.lineTo(x + 5, y + 3);
  ctx.lineTo(x - 5, y + 3);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
}

/** "Ap 427.3 km" on the big maps, just "Ap" on the small one. */
export const apsisText = (name: string, altitude: number, big: boolean) => (big ? `${name} ${formatAltitude(altitude)}` : name);

/** Text with a dark outline, readable over the planet, the air and space alike. */
export function mapLabel(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, color: string, align: CanvasTextAlign): void {
  ctx.font = LABEL_FONT;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 3;
  ctx.strokeStyle = 'rgba(11,16,48,0.9)';
  ctx.strokeText(text, x, y);
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

/** The key beside a big map: what each band of air means, the dashed line, the path, and Ap and Pe. */
export function mapLegend(
  body: CelestialBody,
  path: { readonly name: string; readonly detail: string },
  station?: { readonly name: string; readonly detail: string },
): HTMLElement {
  const legend = el('div', { class: 'map-legend', 'aria-label': tr.legend.label });
  const layers = airLayers(body);
  const row = (swatch: HTMLElement, name: string, detail: string) =>
    el('div', { class: 'map-legend-row' }, [swatch, el('span', { class: 'map-legend-name', text: name }), el('span', { class: 'map-legend-detail', text: detail })]);
  layers.forEach((layer) => {
    const swatch = el('span', { class: 'map-legend-swatch' });
    swatch.style.background = layer.color;
    legend.append(row(swatch, layer.name, `${layerAltitude(layer.from)}–${layerAltitude(layer.to)}`));
  });
  if (layers.length > 0) {
    legend.append(row(el('span', { class: 'map-legend-swatch is-edge' }), tr.legend.noAir, fmt(tr.legend.above, { alt: layerAltitude(layers[layers.length - 1].to) })));
  }
  legend.append(
    row(el('span', { class: 'map-legend-swatch is-path' }), path.name, path.detail),
    ...(station ? [row(el('span', { class: 'map-legend-swatch is-station' }), station.name, station.detail)] : []),
    row(el('span', { class: 'map-legend-mark', text: 'Ap' }), tr.legend.highest, tr.legend.ofPath),
    row(el('span', { class: 'map-legend-mark', text: 'Pe' }), tr.legend.lowest, tr.legend.ofPath),
  );
  return legend;
}
