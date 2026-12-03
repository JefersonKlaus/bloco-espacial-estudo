import { el } from '../dom';
import { drawScene, layoutFor, makeStars, type PilotImage, type RocketImage } from './backdropScene';
import { loginRocket, type LoginRocket } from './loginRocket';
import { PILOT_HEIGHT, PILOT_WIDTH, pilotUrl } from '../sprites/pilotSprite';
import { flattenOnLoad } from '../sprites/vesselImages';

/** The moving space scene behind the login screen. Still, if the player asks for less motion. */
export class SpaceBackdrop {
  readonly element = el('canvas', { class: 'login-backdrop', 'aria-hidden': 'true' });
  private readonly stars = makeStars(220);
  private readonly pilot = SpaceBackdrop.pilotPicture();
  private frame = 0;

  /** The rocket that launches in the scene: by default a ship from the game, built from its parts. */
  constructor(private readonly rocket: LoginRocket = loginRocket()) {}

  private started = 0;

  start(): void {
    this.started = performance.now();
    const still = typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (still) {
      this.draw(this.started + 5000);
      return;
    }
    const tick = (time: number) => {
      this.draw(time);
      this.frame = requestAnimationFrame(tick);
    };
    this.frame = requestAnimationFrame(tick);
  }

  /** The pilot, drawn like the parts and flattened to plain pixels so the plastic light costs nothing per frame. */
  private static pilotPicture(): HTMLImageElement {
    const image = new Image();
    flattenOnLoad(image, PILOT_WIDTH, PILOT_HEIGHT);
    image.src = pilotUrl();
    return image;
  }

  stop(): void {
    cancelAnimationFrame(this.frame);
  }

  private draw(time: number): void {
    const ctx = this.element.getContext('2d');
    if (!ctx) return;
    const width = this.element.clientWidth || 1;
    const height = this.element.clientHeight || 1;
    const ratio = window.devicePixelRatio || 1;
    if (this.element.width !== Math.round(width * ratio)) this.element.width = Math.round(width * ratio);
    if (this.element.height !== Math.round(height * ratio)) this.element.height = Math.round(height * ratio);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    drawScene(ctx, layoutFor(width, height), (time - this.started) / 1000, this.stars, this.pilotImage(), this.rocketImage());
  }

  /** The pilot picture, or null while it is still loading. */
  private pilotImage(): PilotImage | null {
    const { pilot } = this;
    return pilot.complete && pilot.naturalWidth > 0 ? { image: pilot, width: pilot.naturalWidth, height: pilot.naturalHeight } : null;
  }

  /** The rocket picture, or null while it is still loading. */
  private rocketImage(): RocketImage | null {
    const { image } = this.rocket;
    return image.complete && image.naturalWidth > 0 ? this.rocket : null;
  }
}
