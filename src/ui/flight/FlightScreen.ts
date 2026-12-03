import { fmt, locale, tr } from '../../i18n';
import { sampleAt } from '../../app/Playback';
import type { Breakup, FlightSimulation } from '../../domain/flight/FlightSimulation';
import type { FlightEvent } from '../../domain/flight/FlightResult';
import type { CelestialBody } from '../../domain/world/CelestialBody';
import type { SpaceStation } from '../../domain/world/SpaceStation';
import { el } from '../dom';
import type { DroppedPiece, VesselImages } from '../sprites/vesselImages';
import type { ThrustSound } from '../audio/EngineSound';
import { mapLegend } from '../map/PlanetMap';
import { FlightHud } from './FlightHud';
import { MapRenderer } from './MapRenderer';
import { ProgramPanel } from './ProgramPanel';
import { SceneRenderer } from './SceneRenderer';
import { BrickBurst, BURST_TIME } from './effects/BrickBurst';
import { FLIGHT_CELL, VesselPictures } from '../sprites/vesselImages';

const WARPS = [1, 5, 20, 100, 1000, 10000] as const;
/** Every flight starts at this speed. */
const START_WARP = 5;
/** Faster than this only while coasting in space: the physics needs small steps in the air and during burns. */
const MAX_ACTIVE_WARP = 100;
/** Seconds the bricks of a rocket that broke up (or hit the ground) fly before the result shows. */
const END_PAUSE = BURST_TIME * 0.8;
/** Screens this small (a phone, either way up) start a flight with the panels folded away. */
const SMALL_SCREEN = '(max-width: 700px), (max-height: 500px)';

export interface FlightHandlers {
  /** The rocket is back on the ground; the flight is over. */
  readonly onLanded: (flight: FlightSimulation) => void;
  /** The player pressed Hangar during the flight. */
  readonly onLeave: () => void;
  /** The name the rocket flies with. It is locked: it cannot change any more. */
  readonly name: string;
  /** Why its program cannot be rewritten now (no guidance bay left), or null when it can. */
  readonly editBlocked: (flight: FlightSimulation) => string | null;
  /**
   * The player wants to rewrite the stopped program. The flight waits until
   * `done` is called (after the new program was started, or the player went back).
   */
  readonly onEditProgram: (flight: FlightSimulation, done: () => void) => void;
}

/**
 * Plays a live flight: the simulation steps forward as time passes, at the
 * chosen time warp, for as long as the player watches. Only a return to the
 * ground ends it. The round map shows the whole planet; click it (or press M)
 * for a big map.
 */
export class FlightScreen {
  readonly element = el('div', { class: 'flight', hidden: true });
  private readonly canvas = el('canvas', { class: 'flight-canvas', 'aria-label': tr.flight.view });
  private readonly map = el('canvas', { class: 'flight-map', role: 'button', tabindex: '0' });
  private readonly legend: HTMLElement;
  private readonly hud = new FlightHud();
  private readonly program: ProgramPanel;
  /** True while the player rewrites the program: the flight waits. */
  private editing = false;
  private readonly warpButtons: HTMLButtonElement[] = [];
  private readonly mapButton = el('button', { class: 'btn btn-small', type: 'button', id: 'map-toggle', text: tr.flight.map, 'aria-pressed': 'false' });
  /** Folds the program and the numbers down to a line each, and the time warp to slower / faster. */
  private readonly panelsButton = el('button', { class: 'btn btn-small', type: 'button', id: 'flight-toggle', 'aria-pressed': 'false' });
  private readonly slower = el('button', { class: 'btn btn-small flight-step', type: 'button', id: 'speed-down', text: '−', 'aria-label': tr.flight.slower });
  private readonly faster = el('button', { class: 'btn btn-small flight-step', type: 'button', id: 'speed-up', text: '+', 'aria-label': tr.flight.faster });
  /** The player's own choice of folded or open panels; until there is one, the screen size decides. */
  private compactChoice: boolean | null = null;
  private readonly scene: SceneRenderer;
  private readonly mapRenderer: MapRenderer;
  private warp: number = START_WARP;
  private frame = 0;
  private playTime = 0;
  private lastTick = 0;
  private flight: FlightSimulation | null = null;
  private handlers: FlightHandlers | null = null;
  private vessels: VesselImages = { byDropped: [], bareByDropped: [], droppedPieces: [], pictures: new VesselPictures(FLIGHT_CELL) };
  /** What the parts the rocket lost look like: torn off, or burst into bricks (and when the burst was first seen, wall clock). */
  private pieces = new WeakMap<Breakup, DroppedPiece>();
  private bursts = new WeakMap<Breakup, { readonly burst: BrickBurst; readonly seen: number }>();
  /** Wall clock when the flight ended, ms. */
  private endedAt: number | null = null;
  private peakThrust = 1;

  constructor(
    body: CelestialBody,
    stations: readonly SpaceStation[],
    private readonly sound: ThrustSound,
  ) {
    this.scene = new SceneRenderer(body);
    this.map.setAttribute('aria-label', fmt(tr.flight.mapLabel, { body: body.name }));
    this.mapRenderer = new MapRenderer(body, stations);
    this.program = new ProgramPanel({
      onStop: () => this.flight?.stopProgram(),
      onRun: () => this.flight?.runProgram(),
      onEdit: () => this.editProgram(),
    });
    const controls = el('div', { class: 'flight-controls' }, [this.slower]);
    this.slower.addEventListener('click', () => this.stepWarp(-1));
    this.faster.addEventListener('click', () => this.stepWarp(1));
    WARPS.forEach((w) => {
      const button = el('button', { class: 'btn btn-small', type: 'button', text: `${w.toLocaleString(locale())}×`, id: `speed-${w}` });
      if (w > MAX_ACTIVE_WARP) button.title = tr.flight.warpTitle;
      button.addEventListener('click', () => this.setWarp(w));
      this.warpButtons.push(button);
      controls.append(button);
    });
    const leave = el('button', { class: 'btn btn-small', type: 'button', id: 'abort', text: tr.flight.hangar });
    leave.addEventListener('click', () => this.handlers?.onLeave());
    this.mapButton.addEventListener('click', () => this.toggleMap());
    this.map.addEventListener('click', () => this.toggleMap());
    this.map.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' || event.key === ' ') this.toggleMap();
    });
    document.addEventListener('keydown', (event) => {
      if (this.element.hidden || !(event.key === 'm' || event.key === 'M')) return;
      const target = event.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'SELECT')) return;
      this.toggleMap();
    });
    this.panelsButton.addEventListener('click', () => {
      this.compactChoice = !this.element.classList.contains('is-compact');
      this.setCompact(this.compactChoice);
    });
    controls.append(this.faster, this.mapButton, this.panelsButton, leave);
    this.legend = mapLegend(body, { name: tr.flight.pathName, detail: tr.flight.pathDetail });
    this.legend.hidden = true;
    // The program (left) and the numbers (right): side by side on a wide screen, stacked on a narrow one.
    this.element.append(this.canvas, el('div', { class: 'flight-panels' }, [this.program.element, this.hud.element]), this.map, this.legend, controls);
    this.setWarp(this.warp);
  }

  play(flight: FlightSimulation, vessels: VesselImages, handlers: FlightHandlers): void {
    this.flight = flight;
    this.vessels = vessels;
    this.handlers = handlers;
    this.editing = false;
    this.program.setName(handlers.name);
    this.playTime = flight.time;
    this.setWarp(START_WARP);
    this.showBigMap(false);
    this.setCompact(this.compactChoice ?? (typeof window.matchMedia === 'function' && window.matchMedia(SMALL_SCREEN).matches));
    this.element.hidden = false;
    this.lastTick = performance.now();
    this.peakThrust = 1;
    this.pieces = new WeakMap();
    this.bursts = new WeakMap();
    this.endedAt = null;
    this.scene.resetEffects();
    this.mapRenderer.reset();
    this.sound.start();
    cancelAnimationFrame(this.frame);
    this.frame = requestAnimationFrame((t) => this.tick(flight, handlers, t));
  }

  stop(): void {
    cancelAnimationFrame(this.frame);
    this.sound.stop();
    this.element.hidden = true;
    this.flight = null;
  }

  /**
   * Opens the program editor; the flight waits until the player is done with
   * it. Edit only shows during a flight, and the editor covers it while open.
   */
  private editProgram(): void {
    const flight = this.flight!;
    this.editing = true;
    this.sound.setLevel(0);
    this.handlers!.onEditProgram(flight, () => {
      this.editing = false;
      this.lastTick = performance.now();
    });
  }

  private setWarp(warp: number): void {
    if (warp > MAX_ACTIVE_WARP && this.flight && !this.flight.coasting) return;
    this.warp = warp;
    this.warpButtons.forEach((b, i) => b.classList.toggle('is-on', WARPS[i] === warp));
    const at = WARPS.indexOf(warp as (typeof WARPS)[number]);
    this.slower.disabled = at === 0;
    this.faster.disabled = at === WARPS.length - 1;
  }

  /** One time warp slower (-1) or faster (+1); a faster one may be refused (`setWarp`) while not coasting. */
  private stepWarp(direction: -1 | 1): void {
    const at = WARPS.indexOf(this.warp as (typeof WARPS)[number]);
    this.setWarp(WARPS[Math.max(0, Math.min(WARPS.length - 1, at + direction))]);
  }

  /** Folded panels leave the sky to the rocket: a line of program, a few numbers and small controls. */
  private setCompact(compact: boolean): void {
    this.element.classList.toggle('is-compact', compact);
    this.panelsButton.textContent = compact ? tr.flight.panels : tr.flight.hide;
    this.panelsButton.setAttribute('aria-pressed', String(!compact));
    this.panelsButton.setAttribute('aria-label', compact ? tr.flight.showPanels : tr.flight.foldPanels);
  }

  private toggleMap(): void {
    this.showBigMap(!this.map.classList.contains('is-big'));
  }

  private showBigMap(big: boolean): void {
    this.map.classList.toggle('is-big', big);
    this.legend.hidden = !big;
    if (!big) {
      this.map.style.width = '';
      this.map.style.height = '';
    }
    this.mapButton.classList.toggle('is-on', big);
    this.mapButton.setAttribute('aria-pressed', String(big));
  }

  private tick(flight: FlightSimulation, handlers: FlightHandlers, now: number): void {
    const elapsed = this.editing ? 0 : Math.min(0.1, (now - this.lastTick) / 1000);
    this.lastTick = now;
    const target = this.playTime + elapsed * this.warp;
    const highWarp = this.warp > MAX_ACTIVE_WARP;
    if (!flight.advanceTo(target, highWarp)) {
      // An engine lit or the air is back: drop to the normal speed so the player sees it.
      this.setWarp(START_WARP);
      this.playTime = flight.time;
    } else {
      this.playTime = Math.min(target, flight.time);
    }
    this.warpButtons.forEach((b, i) => (b.disabled = WARPS[i] > MAX_ACTIVE_WARP && !flight.coasting));
    this.faster.disabled = this.warp === WARPS[WARPS.length - 1] || (this.warp >= MAX_ACTIVE_WARP && !flight.coasting);
    this.drawFrame(flight, handlers, now / 1000);
    if (flight.outcome) {
      this.sound.stop();
      // A rocket in pieces: let its bricks fly a moment before the result.
      this.endedAt ??= now;
      if (flight.outcome === 'landed' || now - this.endedAt >= END_PAUSE * 1000) {
        handlers.onLanded(flight);
        return;
      }
    }
    this.frame = requestAnimationFrame((t) => this.tick(flight, handlers, t));
  }

  private drawFrame(flight: FlightSimulation, handlers: FlightHandlers, wallTime: number): void {
    const sample = sampleAt([flight.previous, flight.current], this.playTime);
    this.peakThrust = Math.max(this.peakThrust, sample.thrust);
    const ctx = this.fit(this.canvas);
    if (ctx) {
      const { width: w, height: h } = this.canvas.getBoundingClientRect();
      const vessel = this.vessels.pictures.of(flight.flyingParts);
      const lost = flight.breakups.filter((b) => b.time <= this.playTime);
      const travelDirection = (Math.atan2(sample.verticalSpeed, sample.horizontalSpeed) * 180) / Math.PI;
      let stagesSeen = 0;
      const falling = flight.events
        .filter((e) => e.kind === 'separation' || e.kind === 'jettison')
        .map((e) => ({ image: e.kind === 'jettison' ? this.vessels.shieldPiece : this.vessels.droppedPieces[stagesSeen++], age: this.playTime - e.time }))
        .filter((f): f is { image: DroppedPiece; age: number } => f.image !== undefined && f.age >= 0 && f.age < 6);
      lost.filter((b) => b.kind === 'torn').forEach((b) => falling.push({ image: this.tornPiece(b), age: this.playTime - b.time }));
      const bursts = lost.filter((b) => b.kind !== 'torn').map((b) => this.burst(b, wallTime));
      const intact = !lost.some((b) => b.kind === 'destroyed' || b.kind === 'crashed');
      const opened = flight.events.filter((e) => e.kind === 'parachute' && e.time <= this.playTime).pop();
      const parachute = sample.parachuteOpen && opened ? this.playTime - opened.time : null;
      this.scene.draw(ctx, w, h, { sample, vessel, falling, bursts, intact, parachute, travelDirection, peakThrust: this.peakThrust, playTime: this.playTime, wallTime });
    }
    if (this.map.classList.contains('is-big')) {
      // As big as the flight view allows, leaving room for the controls below.
      const side = `${Math.max(220, Math.floor(Math.min(this.element.clientWidth - 120, this.element.clientHeight - 120)))}px`;
      if (this.map.style.width !== side) {
        this.map.style.width = side;
        this.map.style.height = side;
      }
    }
    const mapCtx = this.fit(this.map);
    if (mapCtx) {
      const size = this.map.getBoundingClientRect().width;
      this.mapRenderer.draw(mapCtx, size, sample);
    }
    this.sound.setLevel(sample.thrust / this.peakThrust);
    let latest: FlightEvent | undefined;
    for (const event of flight.events) {
      if (event.time > this.playTime) break;
      latest = event;
    }
    this.hud.render(sample, latest);
    this.program.render({ status: flight.program, playTime: this.playTime, editBlocked: handlers.editBlocked(flight), events: flight.events });
  }

  /** The parts torn off in a breakup, as a piece that falls away from where they were. */
  private tornPiece(breakup: Breakup): DroppedPiece {
    let piece = this.pieces.get(breakup);
    if (!piece) {
      piece = this.vessels.pictures.piece(breakup.parts, breakup.rocket.filter((p) => !breakup.parts.includes(p)));
      this.pieces.set(breakup, piece);
    }
    return piece;
  }

  /** The bricks of parts that burst, and how long ago (wall clock, so they fly at the same pace at any time warp). */
  private burst(breakup: Breakup, wallTime: number): { readonly burst: BrickBurst; readonly age: number } {
    let seen = this.bursts.get(breakup);
    if (!seen) {
      seen = { burst: new BrickBurst(breakup.parts, breakup.rocket, 24), seen: wallTime };
      this.bursts.set(breakup, seen);
    }
    return { burst: seen.burst, age: wallTime - seen.seen };
  }

  /** Sizes a canvas to its box on screen (sharp on high-density screens) and returns its context. */
  private fit(canvas: HTMLCanvasElement): CanvasRenderingContext2D | null {
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = Math.max(1, Math.round(rect.width));
    const h = Math.max(1, Math.round(rect.height));
    if (canvas.width !== w * dpr || canvas.height !== h * dpr) {
      canvas.width = w * dpr;
      canvas.height = h * dpr;
    }
    const ctx = canvas.getContext('2d');
    ctx?.setTransform(dpr, 0, 0, dpr, 0, 0);
    return ctx;
  }
}
