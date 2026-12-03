import type { FlightSample } from '../../domain/flight/FlightResult';
import type { CelestialBody } from '../../domain/world/CelestialBody';
import type { BesideDrop, DroppedPiece, VesselImage } from '../sprites/vesselImages';
import { AeroEffects } from './effects/AeroEffects';
import type { BrickBurst } from './effects/BrickBurst';
import { drawCanopy } from './effects/Canopy';
import { AirStream } from './effects/AirStream';
import { ExhaustPlume } from './effects/ExhaustPlume';

const PIXELS_PER_METER = 3;
const CLOUD_PARALLAX = 0.06;
/** How much the stars drift compared with the air specks. */
const STAR_PARALLAX = 0.04;

/** A stage that fell away a moment ago, still visible near the rocket. */
export interface FallingStage {
  readonly image: DroppedPiece;
  /** Seconds since it separated. */
  readonly age: number;
}

/** Everything the scene needs for one frame. */
export interface SceneFrame {
  readonly sample: FlightSample;
  readonly vessel: VesselImage;
  readonly falling: readonly FallingStage[];
  /** Parts bursting into bricks, and seconds since each burst. */
  readonly bursts: readonly { readonly burst: BrickBurst; readonly age: number }[];
  /** False once the whole rocket broke up or hit the ground: only its bricks are left. */
  readonly intact: boolean;
  /** Seconds since its parachute opened, or null while none is open. */
  readonly parachute: number | null;
  /** Direction of travel over the ground, degrees from the eastern horizon. */
  readonly travelDirection: number;
  /** Peak thrust of the flight, to size the flame. */
  readonly peakThrust: number;
  readonly playTime: number;
  readonly wallTime: number;
}

const mixColor = (a: string, b: string, t: number) => {
  const pa = [1, 3, 5].map((i) => parseInt(a.slice(i, i + 2), 16));
  const pb = [1, 3, 5].map((i) => parseInt(b.slice(i, i + 2), 16));
  return `rgb(${pa.map((v, i) => Math.round(v + (pb[i] - v) * t)).join(',')})`;
};

/** Seeded positions so stars and clouds stay put between frames. */
const scatter = (count: number, seed: number) =>
  Array.from({ length: count }, (_, i) => {
    const r = Math.sin((i + 1) * 12.9898 * seed) * 43758.5453;
    const s = Math.sin((i + 1) * 78.233 * seed) * 12345.678;
    return { x: r - Math.floor(r), y: s - Math.floor(s) };
  });

const stars = scatter(120, 1.7);
const clouds = scatter(14, 3.1).map((p, i) => ({ x: p.x, altitude: 1200 + i * 450 }));
const wrapDeg = (a: number) => ((((a + 180) % 360) + 360) % 360) - 180;

const wrap = (value: number, size: number) => ((value % size) + size) % size;

/**
 * Draws the close-up view: sky, drifting stars, ground, clouds, air specks,
 * the rocket with its flame, vapor cone, reentry glow, and falling stages.
 * No smoke trail: nothing hangs behind the flame. The camera stays steady; motion comes from what streams past.
 */
export class SceneRenderer {
  private readonly aero = new AeroEffects();
  private readonly plume = new ExhaustPlume();
  private readonly air = new AirStream();
  private lastPlayTime = 0;

  constructor(private readonly body: CelestialBody) {}

  resetEffects(): void {
    this.air.reset();
    this.lastPlayTime = 0;
  }

  draw(ctx: CanvasRenderingContext2D, width: number, height: number, frame: SceneFrame): void {
    const { sample, vessel } = frame;
    const alt = sample.altitude;
    const air = this.body.atmosphere;
    const pressure = air ? air.pressureRatio(alt) : 0;
    const density = air ? air.density(alt) : 0;

    const dt = frame.playTime - this.lastPlayTime;
    this.lastPlayTime = frame.playTime;
    this.air.advance(sample.speed, frame.travelDirection, dt);

    this.drawSky(ctx, width, height, alt);

    const cx = width / 2;
    const cy = height * 0.5;
    const scale = Math.min(1.1, (height * 0.42) / vessel.height);

    this.drawClouds(ctx, width, height, cx, cy, sample);
    const groundY = cy + (vessel.height * scale) / 2 + alt * PIXELS_PER_METER;
    if (groundY < height) this.drawGround(ctx, width, height, groundY, cx - sample.downrange * PIXELS_PER_METER);

    const angle = ((90 - sample.pitch) * Math.PI) / 180;
    this.air.draw(ctx, width, height, density);

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);
    this.drawRocket(ctx, frame, scale, pressure);
    ctx.restore();
  }

  private drawSky(ctx: CanvasRenderingContext2D, width: number, height: number, alt: number): void {
    const skyT = Math.min(1, alt / 70_000);
    const sky = ctx.createLinearGradient(0, 0, 0, height);
    sky.addColorStop(0, mixColor(this.body.palette.skyLow, this.body.palette.skyHigh, Math.min(1, skyT * 1.3)));
    sky.addColorStop(1, mixColor(this.body.palette.skyLow, this.body.palette.skyHigh, skyT));
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, width, height);
    const starAlpha = Math.max(0, Math.min(1, (alt - 25_000) / 40_000));
    if (starAlpha > 0) {
      const { x: driftX, y: driftY } = this.air.offset;
      ctx.fillStyle = `rgba(255,255,255,${starAlpha})`;
      stars.forEach((s, i) => {
        const size = i % 7 === 0 ? 3 : 2;
        ctx.fillRect(wrap(s.x * width + driftX * STAR_PARALLAX, width), wrap(s.y * height + driftY * STAR_PARALLAX, height), size, size);
      });
    }
  }

  private drawClouds(ctx: CanvasRenderingContext2D, width: number, height: number, cx: number, cy: number, sample: FlightSample): void {
    const span = width * 1.6;
    clouds.forEach((cloud) => {
      const y = cy + (sample.altitude - cloud.altitude) * CLOUD_PARALLAX * PIXELS_PER_METER;
      if (y < -40 || y > height + 40) return;
      const drift = sample.time * 6;
      const x = ((((cloud.x * span - (sample.downrange - drift) * CLOUD_PARALLAX) % span) + span) % span) - width * 0.3 + (cx - width / 2);
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.beginPath();
      ctx.ellipse(x, y, 46, 14, 0, 0, Math.PI * 2);
      ctx.ellipse(x + 28, y - 8, 30, 14, 0, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  private drawGround(ctx: CanvasRenderingContext2D, width: number, height: number, groundY: number, padX: number): void {
    ctx.fillStyle = this.body.palette.surface;
    ctx.fillRect(0, groundY, width, height - groundY);
    ctx.fillStyle = 'rgba(0,0,0,0.15)';
    ctx.fillRect(0, groundY + 10, width, 6);
    ctx.fillStyle = '#7a8296';
    ctx.strokeStyle = '#1d2433';
    ctx.lineWidth = 2;
    ctx.fillRect(padX - 70, groundY - 8, 140, 10);
    ctx.strokeRect(padX - 70, groundY - 8, 140, 10);
    ctx.fillStyle = '#e0302a';
    ctx.fillRect(padX - 70, groundY - 10, 140, 3);
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(padX - 58, groundY - 8);
    ctx.lineTo(padX - 58, groundY - 160);
    ctx.lineTo(padX - 34, groundY - 160);
    ctx.stroke();
  }

  /**
   * Side boosters letting go: the halves on each side of the rocket's axis
   * swing their tops outward and drift away and back, the way the R-7
   * boosters fell away in a cross.
   */
  private drawBesideDrop(ctx: CanvasRenderingContext2D, piece: DroppedPiece, beside: BesideDrop, age: number, fade: number, scale: number): void {
    if (!piece.image.complete) return;
    // The picture may have been flattened to more pixels than its size.
    const k = piece.image.naturalWidth / piece.width || 1;
    const halves = [
      { from: 0, to: beside.splitX, dir: -1 },
      { from: beside.splitX, to: piece.width, dir: 1 },
    ].filter((half) => half.to > half.from);
    halves.forEach(({ from, to, dir }) => {
      const w = to - from;
      const cx = (beside.dx + (from + w / 2 - piece.width / 2)) * scale;
      ctx.save();
      ctx.globalAlpha = fade;
      ctx.translate(cx + dir * (8 * age + 10 * age * age), beside.dy * scale + 20 * age + 14 * age * age);
      ctx.rotate((dir * age * 22 * Math.PI) / 180);
      ctx.drawImage(piece.image, from * k, 0, w * k, piece.height * k, (-w * scale) / 2, (-piece.height * scale) / 2, w * scale, piece.height * scale);
      ctx.restore();
    });
  }

  /** Draws in the rocket's frame: nose toward -y. */
  private drawRocket(ctx: CanvasRenderingContext2D, frame: SceneFrame, scale: number, pressure: number): void {
    const { sample, vessel } = frame;
    const w = vessel.width * scale;
    const h = vessel.height * scale;

    frame.falling.forEach(({ image, age }) => {
      const fade = Math.max(0, 1 - age / 6);
      if (fade <= 0) return;
      if (image.beside) {
        this.drawBesideDrop(ctx, image, image.beside, age, fade, scale);
        return;
      }
      const offset = h / 2 + 30 * age + 28 * age * age;
      ctx.save();
      ctx.globalAlpha = fade;
      ctx.translate(age * 6, offset + (image.height * scale) / 2);
      ctx.rotate((age * 18 * Math.PI) / 180);
      if (image.image.complete) ctx.drawImage(image.image, (-image.width * scale) / 2, (-image.height * scale) / 2, image.width * scale, image.height * scale);
      ctx.restore();
    });

    frame.bursts.forEach(({ burst, age }) => burst.draw(ctx, age, scale));
    if (!frame.intact) return;
    const throttle = frame.peakThrust > 0 ? sample.thrust / frame.peakThrust : 0;
    const nozzles = vessel.nozzles;
    // One flame under every engine that fires, each a little out of step with the others.
    nozzles.forEach((n, i) => {
      ctx.save();
      ctx.translate(n.x * scale, 0);
      // Wider and shorter than a lone flame, so that the flames of side by side engines run together.
      this.plume.draw(ctx, n.y * scale, n.width * scale * 1.8, h * (nozzles.length > 1 ? 0.5 : 1), throttle, pressure, frame.wallTime + i * 0.37);
      ctx.restore();
    });
    if (frame.parachute !== null) drawCanopy(ctx, w, h, frame.parachute);
    const noseLeads = Math.abs(wrapDeg(sample.pitch - frame.travelDirection)) < 90;
    this.aero.drawHeating(ctx, sample.heating, h, Math.min(w, 24 * scale), noseLeads ? -1 : 1, frame.wallTime);
    if (vessel.image.complete) ctx.drawImage(vessel.image, -w / 2, -h / 2, w, h);
    this.aero.drawVaporCone(ctx, sample.mach, sample.dynamicPressure, h, Math.min(w, 24 * scale));
  }
}
