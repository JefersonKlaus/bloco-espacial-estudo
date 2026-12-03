/**
 * Effects of the air on a fast rocket, drawn in the rocket's own frame
 * (origin at its center, nose pointing to -y).
 */
export class AeroEffects {
  /** The white vapor cone that forms near the sound barrier. */
  drawVaporCone(ctx: CanvasRenderingContext2D, mach: number, dynamicPressure: number, length: number, width: number): void {
    if (mach < 0.9 || mach > 1.4 || dynamicPressure < 6_000) return;
    const strength = Math.min(1, (dynamicPressure - 6_000) / 20_000) * (1 - Math.abs(mach - 1.1) / 0.35);
    if (strength <= 0) return;
    ctx.fillStyle = `rgba(255,255,255,${(0.55 * strength).toFixed(3)})`;
    ctx.beginPath();
    ctx.moveTo(0, -length * 0.15);
    ctx.quadraticCurveTo(width * 3.2, length * 0.05, width * 2.6, length * 0.22);
    ctx.lineTo(-width * 2.6, length * 0.22);
    ctx.quadraticCurveTo(-width * 3.2, length * 0.05, 0, -length * 0.15);
    ctx.fill();
  }

  /**
   * Glow and streaks from heating. `leadingEdge` is -1 when the nose leads
   * and +1 when the tail leads.
   */
  drawHeating(ctx: CanvasRenderingContext2D, heating: number, length: number, width: number, leadingEdge: number, time: number): void {
    if (heating < 0.03) return;
    const y = (leadingEdge * length) / 2;
    const glow = ctx.createRadialGradient(0, y, 0, 0, y, width * 4);
    glow.addColorStop(0, `rgba(255,240,200,${(0.9 * heating).toFixed(3)})`);
    glow.addColorStop(0.4, `rgba(255,140,40,${(0.7 * heating).toFixed(3)})`);
    glow.addColorStop(1, 'rgba(255,60,20,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, y, width * 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = `rgba(255,170,80,${(0.6 * heating).toFixed(3)})`;
    ctx.lineWidth = 2;
    for (let i = -2; i <= 2; i++) {
      const wobble = Math.sin(time * 30 + i) * 3;
      ctx.beginPath();
      ctx.moveTo(i * width * 0.5, y);
      ctx.lineTo(i * width * 1.1 + wobble, y - leadingEdge * length * (0.9 + 0.2 * Math.abs(i)));
      ctx.stroke();
    }
  }
}
