/**
 * The animated space scene behind the login screen: a starry sky, a big blue
 * and green home world with its glowing air, a cratered moon, a little station
 * circling above, and a rocket from the game that launches, turns over and
 * climbs to orbit, again and again, while the pilot drifts by. The rocket is
 * built from the game's own parts (loginRocket.ts) and the pilot is drawn like
 * them (pilotSprite.ts); everything else is drawn with shapes.
 */

export interface Star {
  readonly x: number;
  readonly y: number;
  readonly size: number;
  readonly phase: number;
}

/** One launch, from the pad to orbit, in seconds. */
export const LAUNCH_SECONDS = 14;

/** Same stars on every visit (a small seeded random generator). */
export function makeStars(count: number, seed = 7): Star[] {
  let s = seed;
  const random = () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
  return Array.from({ length: count }, () => ({ x: random(), y: random(), size: 0.4 + random() * 1.4, phase: random() * Math.PI * 2 }));
}

const smooth = (t: number) => t * t * (3 - 2 * t);

export interface Layout {
  readonly width: number;
  readonly height: number;
  /** The home world: a big circle mostly below the screen. */
  readonly planetX: number;
  readonly planetY: number;
  readonly planetR: number;
}

export function layoutFor(width: number, height: number): Layout {
  const planetR = Math.max(width, height) * 1.1;
  return { width, height, planetX: width * 0.5, planetY: height * 0.8 + planetR, planetR };
}

/** Where the launch pad stands on the world's rim (radians around its center). */
const PAD_ANGLE = -Math.PI / 2 - 0.2;

/** Where the rocket is after `t` (0…1) of its launch, and which way its nose points (radians, 0 = up). */
export function rocketPose(layout: Layout, t: number): { x: number; y: number; angle: number; scale: number; burning: boolean } {
  const { planetX, planetY, planetR } = layout;
  // Straight up first, then over to the east along a widening arc, like a gravity turn.
  const turn = smooth(Math.min(1, t * 1.1));
  const around = PAD_ANGLE + turn * 0.62;
  const climb = Math.sin(Math.min(1, t * 1.25) * (Math.PI / 2));
  const radius = planetR + 6 + layout.height * 0.78 * climb;
  return {
    x: planetX + Math.cos(around) * radius,
    y: planetY + Math.sin(around) * radius,
    angle: around + Math.PI / 2 + turn * 1.3,
    scale: 1 - t * 0.5,
    burning: t < 0.8,
  };
}

/** The picture of the pilot, once it has loaded. */
export interface PilotImage {
  readonly image: CanvasImageSource;
  readonly width: number;
  readonly height: number;
}

/** The picture of the launching rocket, once it has loaded, and where its engine sits on it. */
export interface RocketImage {
  readonly image: CanvasImageSource;
  readonly width: number;
  readonly height: number;
  readonly axisX: number;
  readonly baseY: number;
  readonly nozzle: number;
}

export function drawScene(
  ctx: CanvasRenderingContext2D,
  layout: Layout,
  seconds: number,
  stars: readonly Star[],
  pilot: PilotImage | null = null,
  rocket: RocketImage | null = null,
): void {
  const { width, height } = layout;
  const sky = ctx.createLinearGradient(0, 0, 0, height);
  sky.addColorStop(0, '#02030a');
  sky.addColorStop(0.65, '#0a1230');
  sky.addColorStop(1, '#14305a');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, height);

  stars.forEach((star) => {
    const twinkle = 0.55 + 0.45 * Math.sin(seconds * 1.7 + star.phase);
    ctx.globalAlpha = twinkle;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(star.x * width, star.y * height * 0.85, star.size, star.size);
  });
  ctx.globalAlpha = 1;

  drawMoon(ctx, width * 0.82, height * 0.2, Math.min(width, height) * 0.07, seconds);
  const launch = (seconds % LAUNCH_SECONDS) / LAUNCH_SECONDS;
  drawStation(ctx, layout, seconds);
  drawRocket(ctx, layout, launch, seconds, rocket);
  drawPlanet(ctx, layout, seconds);
  if (pilot) drawPilot(ctx, pilot, width * 0.84, height * 0.55, Math.min(width, height) * 0.22, seconds);
}

/** The pilot drifting by, slowly turning head over heels. `height` is how tall it is drawn. */
function drawPilot(ctx: CanvasRenderingContext2D, pilot: PilotImage, x: number, y: number, height: number, seconds: number): void {
  const width = (height * pilot.width) / pilot.height;
  ctx.save();
  ctx.translate(x + Math.sin(seconds * 0.15) * height * 0.08, y + Math.cos(seconds * 0.11) * height * 0.05);
  ctx.rotate(seconds * 0.25);
  ctx.drawImage(pilot.image, -width / 2, -height / 2, width, height);
  ctx.restore();
}

function drawMoon(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, seconds: number): void {
  const bob = Math.sin(seconds * 0.2) * r * 0.05;
  ctx.fillStyle = '#c9c2b4';
  ctx.beginPath();
  ctx.arc(x, y + bob, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#a69f91';
  [
    [-0.35, -0.2, 0.22],
    [0.3, 0.25, 0.16],
    [0.05, 0.5, 0.1],
    [0.45, -0.35, 0.09],
  ].forEach(([dx, dy, dr]) => {
    ctx.beginPath();
    ctx.arc(x + dx * r, y + bob + dy * r, dr * r, 0, Math.PI * 2);
    ctx.fill();
  });
  // Night side.
  ctx.fillStyle = 'rgba(2, 3, 10, 0.45)';
  ctx.beginPath();
  ctx.arc(x + r * 0.35, y + bob + r * 0.1, r, 0, Math.PI * 2);
  ctx.fill();
}

function drawPlanet(ctx: CanvasRenderingContext2D, layout: Layout, seconds: number): void {
  const { planetX: x, planetY: y, planetR: r } = layout;
  const glow = ctx.createRadialGradient(x, y, r * 0.98, x, y, r * 1.06);
  glow.addColorStop(0, 'rgba(110, 190, 255, 0.55)');
  glow.addColorStop(1, 'rgba(110, 190, 255, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(x, y, r * 1.06, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#1f5fa8';
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();

  // Land and clouds drift slowly with the world's turn.
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.clip();
  const spin = seconds * 0.004;
  // Continents: clusters of round hills, each a little different.
  ctx.fillStyle = '#3f9a4a';
  for (let i = 0; i < 6; i++) {
    const a = -Math.PI / 2 + ((i + 0.5) / 6 - 0.5) * 1.3 - spin;
    for (let j = 0; j < 5; j++) {
      const lobe = a + (j - 2) * 0.012 * (1 + (i % 3));
      const depth = r * (0.99 - ((i * 7 + j * 3) % 5) * 0.004);
      ctx.beginPath();
      ctx.arc(x + Math.cos(lobe) * depth, y + Math.sin(lobe) * depth, r * (0.012 + ((i + j) % 3) * 0.006), 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
  for (let i = 0; i < 9; i++) {
    const a = -Math.PI / 2 + ((i / 9) * 2 - 1) * 0.6 - spin * 1.8;
    ctx.beginPath();
    ctx.ellipse(x + Math.cos(a) * r * 0.995, y + Math.sin(a) * r * 0.995, r * 0.03, r * 0.006, a + Math.PI / 2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // The launch pad, a small grey block on the horizon.
  const pad = PAD_ANGLE;
  ctx.save();
  ctx.translate(x + Math.cos(pad) * r, y + Math.sin(pad) * r);
  ctx.rotate(pad + Math.PI / 2);
  ctx.fillStyle = '#8b93a3';
  ctx.fillRect(-14, -6, 28, 6);
  ctx.fillRect(10, -40, 4, 34);
  ctx.restore();
}

function drawStation(ctx: CanvasRenderingContext2D, layout: Layout, seconds: number): void {
  const { planetX, planetY, planetR, height } = layout;
  // A slow pass across the sky above the world.
  const a = -Math.PI / 2 - 0.75 + ((seconds * 0.02) % 1.5);
  const orbit = planetR + height * 0.5;
  const x = planetX + Math.cos(a) * orbit;
  const y = planetY + Math.sin(a) * orbit;
  ctx.strokeStyle = 'rgba(160, 200, 255, 0.12)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(planetX, planetY, orbit, -Math.PI / 2 - 0.8, -Math.PI / 2 + 0.8);
  ctx.stroke();
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(a + Math.PI / 2);
  ctx.fillStyle = '#e8ecf3';
  ctx.fillRect(-4, -6, 8, 12);
  ctx.fillStyle = '#2b5fbf';
  ctx.fillRect(-18, -2, 12, 4);
  ctx.fillRect(6, -2, 12, 4);
  ctx.restore();
}

/**
 * The game's own rocket (loginRocket.ts): the same 3D brick parts as in the
 * hangar, nose first along its path, with a flickering flame under the engine.
 * Nothing is drawn while its picture is still loading.
 */
function drawRocket(ctx: CanvasRenderingContext2D, layout: Layout, t: number, seconds: number, rocket: RocketImage | null): void {
  if (!rocket) return;
  const pose = rocketPose(layout, t);
  // As tall as about a quarter of the screen on the pad, smaller as it climbs away.
  const k = ((layout.height * 0.28) / rocket.height) * pose.scale;
  ctx.save();
  ctx.translate(pose.x, pose.y);
  ctx.rotate(pose.angle);
  ctx.scale(k, k);
  if (pose.burning) {
    const flicker = 0.8 + 0.2 * Math.sin(seconds * 40);
    const half = rocket.nozzle * 0.45;
    const length = rocket.nozzle * 3.2 * flicker;
    const flame = ctx.createLinearGradient(0, 0, 0, length);
    flame.addColorStop(0, '#fff6c2');
    flame.addColorStop(0.4, '#ffb52e');
    flame.addColorStop(1, 'rgba(255, 80, 20, 0)');
    ctx.fillStyle = flame;
    ctx.beginPath();
    ctx.moveTo(-half, 0);
    ctx.lineTo(half, 0);
    ctx.lineTo(0, length);
    ctx.closePath();
    ctx.fill();
  }
  ctx.drawImage(rocket.image, -rocket.axisX, -rocket.baseY, rocket.width, rocket.height);
  ctx.restore();
}
