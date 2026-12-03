import { partColors as P } from '../../sprites/partColors';

/** Seconds the canopy takes to open all the way. */
export const OPENING_TIME = 1.5;
const GORES = 8;

/**
 * An open parachute above the rocket, in its frame (center at the origin,
 * nose toward -y): a dome of red and white gores on lines down to the top of
 * the rocket. `age` is seconds since it opened: it unfolds over the first
 * moment. `width` and `length` are the rocket's size on screen.
 */
export function drawCanopy(ctx: CanvasRenderingContext2D, width: number, length: number, age: number): void {
  const open = Math.min(1, Math.max(0, age) / OPENING_TIME);
  const span = Math.max(width * 5, length * 1.6) * (0.25 + 0.75 * Math.sqrt(open));
  const rim = -length / 2 - Math.max(length * 1.1, span * 0.7);
  const dome = span * (0.42 - 0.12 * open);
  const top = -length / 2;
  ctx.save();
  ctx.lineWidth = 1;
  ctx.strokeStyle = 'rgba(40,40,40,0.7)';
  ctx.beginPath();
  for (let i = 0; i <= GORES; i++) {
    ctx.moveTo(0, top);
    ctx.lineTo(-span / 2 + (span * i) / GORES, rim);
  }
  ctx.stroke();
  // The dome, its gores in turn red and white.
  ctx.beginPath();
  ctx.moveTo(-span / 2, rim);
  ctx.bezierCurveTo(-span / 2, rim - dome * 1.3, span / 2, rim - dome * 1.3, span / 2, rim);
  ctx.closePath();
  ctx.save();
  ctx.clip();
  for (let i = 0; i < GORES; i++) {
    ctx.fillStyle = i % 2 === 0 ? P.red : P.white;
    ctx.fillRect(-span / 2 + (span * i) / GORES, rim - dome * 1.3, span / GORES + 0.5, dome * 1.3);
  }
  ctx.restore();
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#7a0d07';
  ctx.stroke();
  ctx.restore();
}
