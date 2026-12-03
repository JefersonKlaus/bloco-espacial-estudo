import { fmt, tr } from '../../i18n';

/** How long the player waits before asking for another code. */
export const RESEND_COOLDOWN_SECONDS = 60;

/** The clock the countdown reads; tests swap it for a fake one. */
export interface CooldownClock {
  now(): number;
  every(ms: number, tick: () => void): () => void;
}

export const systemClock: CooldownClock = {
  now: () => Date.now(),
  every: (ms, tick) => {
    const id = setInterval(tick, ms);
    return () => clearInterval(id);
  },
};

/**
 * Keeps the "Send a new code" button locked while a code is on its way and
 * for a while after it. Every new code makes the one before it stop working,
 * so a quick second click would leave the player typing a dead code.
 */
export class ResendCooldown {
  private stopTicking: (() => void) | null = null;
  private until = 0;

  constructor(
    private readonly button: HTMLButtonElement,
    private readonly clock: CooldownClock = systemClock,
  ) {
    this.release();
  }

  /** True while the button can not be pressed. */
  get locked(): boolean {
    return this.button.disabled;
  }

  /** Locks the button while the request is in flight. */
  sending(): void {
    this.stop();
    this.button.disabled = true;
    this.button.textContent = tr.login.sendingCode;
  }

  /** Locks the button and counts down the seconds until it opens again. */
  start(seconds = RESEND_COOLDOWN_SECONDS): void {
    this.stop();
    this.until = this.clock.now() + seconds * 1000;
    this.button.disabled = true;
    this.stopTicking = this.clock.every(1000, () => this.tick());
    this.tick();
  }

  /** Opens the button again right away. */
  release(): void {
    this.stop();
    this.button.disabled = false;
    this.button.textContent = tr.login.sendNewCode;
  }

  private tick(): void {
    const left = Math.ceil((this.until - this.clock.now()) / 1000);
    if (left <= 0) return this.release();
    this.button.textContent = fmt(tr.login.sendNewCodeIn, { seconds: left });
  }

  private stop(): void {
    this.stopTicking?.();
    this.stopTicking = null;
  }
}
