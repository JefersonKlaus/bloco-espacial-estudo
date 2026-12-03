import type { ResolvedPart } from '../../../domain/assembly/Footprint';
import type { SpriteKind } from '../../../domain/parts/PartDefinition';
import { shade } from '../../sprites/brickPalette';
import { partColors as P } from '../../sprites/partColors';
import { studColors } from '../../sprites/three/partModels';

/** How long the bricks fly before they are gone, seconds. */
export const BURST_TIME = 3;

/** Parts whose body is another color than their top: the bricks come in both. */
const bodyColors: Partial<Record<SpriteKind, string>> = {
  'fuel-tank': P.white,
  'core-tank': P.white,
  'rule-chip': P.white,
  'strap-on-tank': P.orange,
  'nose-cone': P.red,
  shield: P.red,
  engine: P.gold,
  'vacuum-engine': P.silver,
  'heat-shield': P.brown,
  capsule: P.darkGray,
  retro: P.yellow,
};

interface Brick {
  readonly x: number;
  readonly y: number;
  readonly vx: number;
  readonly vy: number;
  readonly spin: number;
  readonly color: string;
}

/** The same bricks every time for the same parts (a small seeded random generator). */
function random(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Parts bursting into the toy bricks they are made of: four bricks for every
 * grid cell, in the part's colors, flying apart from where the part was and
 * spinning, falling back behind the rocket and fading. Drawn in the rocket's
 * frame (its center at the origin, nose toward -y), in picture pixels.
 */
export class BrickBurst {
  private readonly bricks: Brick[] = [];
  /** Where the parts were, from the rocket's center. */
  private readonly x: number;
  private readonly y: number;

  /** `parts` burst out of `rocket` (every part that flew just before), `cell` picture pixels per grid cell. */
  constructor(
    parts: readonly ResolvedPart[],
    rocket: readonly ResolvedPart[],
    private readonly cell: number,
  ) {
    const cx = (Math.min(...rocket.map((p) => p.left)) + Math.max(...rocket.map((p) => p.right))) / 2;
    const cy = (Math.min(...rocket.map((p) => p.top)) + Math.max(...rocket.map((p) => p.bottom))) / 2;
    for (const part of parts) {
      const next = random(part.placed.uid * 7919 + 17);
      const colors = [studColors[part.definition.sprite], bodyColors[part.definition.sprite] ?? studColors[part.definition.sprite]];
      for (let x = part.left; x < part.right; x++) {
        for (let y = part.top; y < part.bottom; y++) {
          for (let k = 0; k < 4; k++) {
            const angle = next() * Math.PI * 2;
            const speed = cell * (1.5 + next() * 4);
            this.bricks.push({
              x: (x + 0.25 + (k % 2) * 0.5 - cx) * cell,
              y: (y + 0.25 + Math.floor(k / 2) * 0.5 - cy) * cell,
              vx: Math.cos(angle) * speed,
              vy: Math.sin(angle) * speed,
              spin: (next() - 0.5) * 12,
              color: colors[k % 2],
            });
          }
        }
      }
    }
    this.x = this.bricks.reduce((sum, b) => sum + b.x, 0) / this.bricks.length;
    this.y = this.bricks.reduce((sum, b) => sum + b.y, 0) / this.bricks.length;
  }

  /** `age` seconds after the burst, at `scale` screen pixels per picture pixel. */
  draw(ctx: CanvasRenderingContext2D, age: number, scale: number): void {
    const fade = 1 - age / BURST_TIME;
    if (fade <= 0) return;
    const w = this.cell * 0.46 * scale;
    const h = this.cell * 0.3 * scale;
    // A flash of fire where they burst, gone in half a second.
    if (age < 0.5) {
      const strength = ((0.5 - age) * 2).toFixed(3);
      const r = this.cell * scale * (1 + age * 4);
      const fire = ctx.createRadialGradient(this.x * scale, this.y * scale, 0, this.x * scale, this.y * scale, r);
      fire.addColorStop(0, `rgba(255,244,190,${strength})`);
      fire.addColorStop(0.45, `rgba(255,150,40,${strength})`);
      fire.addColorStop(1, 'rgba(230,60,20,0)');
      ctx.fillStyle = fire;
      ctx.beginPath();
      ctx.arc(this.x * scale, this.y * scale, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.save();
    ctx.globalAlpha = fade;
    ctx.lineWidth = 1;
    for (const brick of this.bricks) {
      ctx.save();
      // Out fast, then the air holds them back and they fall behind the rocket.
      ctx.translate((brick.x + brick.vx * age) * scale, (brick.y + brick.vy * age + this.cell * 2.5 * age * age) * scale);
      ctx.rotate(brick.spin * age);
      ctx.fillStyle = brick.color;
      ctx.strokeStyle = shade(brick.color, -0.5);
      ctx.fillRect(-w / 2, -h / 2, w, h);
      ctx.strokeRect(-w / 2, -h / 2, w, h);
      // Its two studs.
      ctx.fillRect(-w * 0.35, -h * 0.8, w * 0.25, h * 0.3);
      ctx.fillRect(w * 0.1, -h * 0.8, w * 0.25, h * 0.3);
      ctx.restore();
    }
    ctx.restore();
  }
}
