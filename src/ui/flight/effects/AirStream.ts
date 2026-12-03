/** Screen pixels per second the specks move for a given speed, squeezed so 2 km/s still reads. */
export function streamPixelsPerSecond(speed: number): number {
  return 70 * Math.log2(1 + Math.max(0, speed) / 40);
}

/**
 * How far the air moves past the rocket on screen in `dt` seconds. The rocket
 * flies along `direction` (degrees from the eastern horizon), so the air goes
 * the other way. Screen y points down.
 */
export function streamStep(speed: number, direction: number, dt: number): { dx: number; dy: number } {
  const rad = (direction * Math.PI) / 180;
  const distance = streamPixelsPerSecond(speed) * Math.max(0, Math.min(dt, 0.25));
  return { dx: -Math.cos(rad) * distance, dy: Math.sin(rad) * distance };
}

interface Speck {
  readonly x: number;
  readonly y: number;
  /** 1 is close (fast, big), smaller is farther away. */
  readonly depth: number;
}

const wrap = (value: number, size: number) => ((value % size) + size) % size;

/**
 * Specks of moisture and dust streaming past the rocket in the air, and a slow
 * drift of the stars in space. It gives a feeling of speed without shaking
 * the view.
 */
export class AirStream {
  private readonly specks: Speck[];
  private offsetX = 0;
  private offsetY = 0;
  private stepX = 0;
  private stepY = 0;

  constructor(count = 46) {
    this.specks = Array.from({ length: count }, (_, i) => {
      const a = Math.sin((i + 1) * 91.17) * 43758.5453;
      const b = Math.sin((i + 1) * 17.31) * 24634.6345;
      return { x: a - Math.floor(a), y: b - Math.floor(b), depth: 0.35 + 0.65 * ((i * 7) % 10) / 9 };
    });
  }

  reset(): void {
    this.offsetX = 0;
    this.offsetY = 0;
    this.stepX = 0;
    this.stepY = 0;
  }

  /** Moves the stream on by one frame. */
  advance(speed: number, direction: number, dt: number): void {
    const { dx, dy } = streamStep(speed, direction, dt);
    this.offsetX += dx;
    this.offsetY += dy;
    this.stepX = dx;
    this.stepY = dy;
  }

  /** Total drift so far, for slow layers like the stars. */
  get offset(): { x: number; y: number } {
    return { x: this.offsetX, y: this.offsetY };
  }

  /** Draws the specks; `airDensity` in kg/m³ sets how many can be seen. */
  draw(ctx: CanvasRenderingContext2D, width: number, height: number, airDensity: number): void {
    const visibility = Math.sqrt(Math.min(1, airDensity / 1.225));
    if (visibility < 0.04) return;
    const span = Math.max(width, height) + 80;
    ctx.save();
    ctx.lineCap = 'round';
    this.specks.forEach((speck) => {
      const x = wrap(speck.x * span + this.offsetX * speck.depth, span) - 40;
      const y = wrap(speck.y * span + this.offsetY * speck.depth, span) - 40;
      if (x > width + 20 || y > height + 20) return;
      // A soft blur along the motion, never longer than a few pixels.
      const blur = Math.min(7, Math.hypot(this.stepX, this.stepY) * speck.depth);
      const ux = blur > 0 ? (this.stepX / Math.hypot(this.stepX, this.stepY)) * blur : 0;
      const uy = blur > 0 ? (this.stepY / Math.hypot(this.stepX, this.stepY)) * blur : 0;
      ctx.strokeStyle = `rgba(255,255,255,${(0.45 * visibility * speck.depth).toFixed(3)})`;
      ctx.lineWidth = 2 + 1.5 * speck.depth;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x - ux, y - uy);
      ctx.stroke();
    });
    ctx.restore();
  }
}
