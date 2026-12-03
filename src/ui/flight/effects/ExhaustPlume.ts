/**
 * The engine flame, drawn in the rocket's frame below the tail. In thick
 * air it is long and tight; in thin air it balloons out.
 */
export class ExhaustPlume {
  draw(ctx: CanvasRenderingContext2D, tailY: number, width: number, length: number, throttle: number, pressure: number, time: number): void {
    if (throttle <= 0) return;
    const flicker = 0.88 + 0.12 * Math.sin(time * 47) * Math.sin(time * 13);
    const reach = length * (0.35 + 0.35 * throttle) * flicker * (1 + (1 - pressure) * 0.8);
    const spread = width * (0.25 + (1 - pressure) * 1.6);
    const outer = ctx.createLinearGradient(0, tailY, 0, tailY + reach);
    outer.addColorStop(0, `rgba(255,190,70,${0.95})`);
    outer.addColorStop(0.5, `rgba(255,110,40,${0.55 + 0.3 * pressure})`);
    outer.addColorStop(1, 'rgba(224,48,42,0)');
    ctx.fillStyle = outer;
    ctx.beginPath();
    ctx.moveTo(-width * 0.2, tailY - 2);
    ctx.bezierCurveTo(-spread, tailY + reach * 0.35, -spread * 0.4, tailY + reach * 0.8, 0, tailY + reach);
    ctx.bezierCurveTo(spread * 0.4, tailY + reach * 0.8, spread, tailY + reach * 0.35, width * 0.2, tailY - 2);
    ctx.fill();
    const core = ctx.createLinearGradient(0, tailY, 0, tailY + reach * 0.5);
    core.addColorStop(0, 'rgba(255,255,230,1)');
    core.addColorStop(1, 'rgba(255,230,150,0)');
    ctx.fillStyle = core;
    ctx.beginPath();
    ctx.moveTo(-width * 0.12, tailY - 1);
    ctx.quadraticCurveTo(0, tailY + reach * 0.6, width * 0.12, tailY - 1);
    ctx.fill();
  }
}
