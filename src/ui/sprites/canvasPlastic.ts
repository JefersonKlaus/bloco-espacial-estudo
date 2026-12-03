/**
 * The plastic shading of the part sprites, for pictures drawn straight on a
 * canvas: a soft lamp up and to the left on matte plastic, like the pilot.
 */
export function plasticShine(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number): void {
  const across = ctx.createLinearGradient(x, 0, x + w, 0);
  across.addColorStop(0, 'rgba(0, 0, 0, 0.08)');
  across.addColorStop(0.3, 'rgba(255, 255, 255, 0.06)');
  across.addColorStop(0.6, 'rgba(255, 255, 255, 0)');
  across.addColorStop(1, 'rgba(0, 0, 0, 0.14)');
  ctx.fillStyle = across;
  ctx.fillRect(x, y, w, h);
  // Lit top edge and shadowed bottom lip.
  ctx.fillStyle = 'rgba(255, 255, 255, 0.1)';
  ctx.fillRect(x, y, w, h * 0.06);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.1)';
  ctx.fillRect(x, y + h * 0.9, w, h * 0.1);
}

/** A stud seen from the front: a short shaded cylinder under a slightly lighter oval top. */
export function plasticStud(ctx: CanvasRenderingContext2D, cx: number, baseY: number, w: number, h: number, color: string): void {
  ctx.fillStyle = color;
  ctx.fillRect(cx - w / 2, baseY - h, w, h);
  plasticShine(ctx, cx - w / 2, baseY - h, w, h);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(cx, baseY - h, w / 2, h * 0.35, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.1)';
  ctx.fill();
}
