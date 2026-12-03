import type { CelestialBody } from '../../domain/world/CelestialBody';

/**
 * A continent seen from above the pole: where it sits (degrees clockwise from
 * the launch pad's meridian, distance from the pole as a share of the radius)
 * and how big it is. The outline wobbles so no two look alike.
 */
interface Landmass {
  readonly angle: number;
  readonly distance: number;
  readonly size: number;
  readonly seed: number;
}

/** The home continent reaches the rim at angle 0, where the launch pad is. */
const LANDMASSES: readonly Landmass[] = [
  { angle: 0, distance: 0.8, size: 0.32, seed: 1 },
  { angle: 105, distance: 0.62, size: 0.27, seed: 2 },
  { angle: 195, distance: 0.74, size: 0.24, seed: 3 },
  { angle: 275, distance: 0.55, size: 0.2, seed: 4 },
  { angle: 52, distance: 0.38, size: 0.1, seed: 5 },
];
const OUTLINE_POINTS = 24;
const ICE = '#eef6ff';

/**
 * Draws a planet as a disc seen from above its pole: oceans, continents and a
 * polar ice cap when the world has water, plain ground otherwise. `rotation`
 * (radians) turns the land with the planet, so the pad stays on its continent.
 */
export function drawPlanetDisc(
  ctx: CanvasRenderingContext2D,
  body: CelestialBody,
  cx: number,
  cy: number,
  radius: number,
  rotation: number,
): void {
  const ocean = body.palette.ocean;
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.fillStyle = ocean ?? body.palette.surface;
  ctx.fill();
  if (ocean) {
    ctx.clip();
    ctx.fillStyle = body.palette.surface;
    LANDMASSES.forEach((land) => drawLandmass(ctx, land, cx, cy, radius, rotation));
    ctx.fillStyle = ICE;
    drawLandmass(ctx, { angle: 0, distance: 0, size: 0.16, seed: 9 }, cx, cy, radius, rotation);
  }
  ctx.restore();
}

function drawLandmass(ctx: CanvasRenderingContext2D, land: Landmass, centerX: number, centerY: number, radius: number, rotation: number): void {
  const heading = (land.angle * Math.PI) / 180 + rotation;
  const cx = centerX + Math.sin(heading) * land.distance * radius;
  const cy = centerY - Math.cos(heading) * land.distance * radius;
  ctx.beginPath();
  for (let i = 0; i < OUTLINE_POINTS; i++) {
    const t = (i / OUTLINE_POINTS) * Math.PI * 2;
    const wobble = 1 + 0.22 * Math.sin(3 * t + land.seed) + 0.12 * Math.sin(5 * t + land.seed * 2.3);
    const r = land.size * radius * wobble;
    const x = cx + Math.sin(t + rotation) * r;
    const y = cy - Math.cos(t + rotation) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();
}
