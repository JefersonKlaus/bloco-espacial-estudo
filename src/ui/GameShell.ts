import type { KeyValueStore } from '../app/KeyValueStore';
import { AuthError, type AuthService, type PlayerSession } from '../auth/AuthService';
import type { Mission } from '../domain/mission/Mission';
import type { PartCatalog } from '../domain/parts/PartCatalog';
import type { BodyRegistry } from '../domain/world/BodyRegistry';
import type { ShipPreset } from '../data/presets';
import type { ProgressStore } from '../save/ProgressStore';
import { saveLanguage, setLanguage, tr, type Language } from '../i18n';
import { App } from './App';
import { el } from './dom';
import { LoginScreen } from './login/LoginScreen';

/** A signed-in player's saved game, ready to play. */
export interface OpenedGame {
  readonly pilotName: string;
  readonly progress: ProgressStore;
}

export interface ShellDeps {
  readonly catalog: PartCatalog;
  readonly worlds: BodyRegistry;
  /** The missions, in the order they are played. */
  readonly missions: readonly Mission[];
  /** Ready-made rockets offered in Load (developer mode only, for testing). */
  readonly models?: readonly ShipPreset[];
  readonly auth: AuthService;
  /** Loads the player's saved game (from the server, or this browser offline). */
  readonly openGame: (session: PlayerSession) => Promise<OpenedGame>;
  /** Where this browser keeps the chosen language. */
  readonly settingsStore: KeyValueStore;
}

/**
 * What the page shows: the login screen until a player is signed in, then
 * the game with their saved progress, and back to the login on sign out.
 */
export class GameShell {
  private app: App | null = null;

  constructor(
    private readonly root: HTMLElement,
    private readonly deps: ShellDeps,
  ) {}

  async start(): Promise<void> {
    this.loading(tr.shell.starting);
    let session: PlayerSession | null;
    try {
      session = await this.deps.auth.restore();
    } catch (error) {
      // Back from Google with a sign-in that did not go through: say so on the login screen.
      return this.showLogin(error instanceof AuthError ? error.message : tr.auth.unknown);
    }
    if (session) await this.enter(session);
    else this.showLogin();
  }

  private showLogin(note?: string): void {
    const login = new LoginScreen(
      this.deps.auth,
      (session) => {
        login.close();
        void this.enter(session);
      },
      (next) => {
        login.close();
        this.useLanguage(next);
        this.showLogin();
      },
    );
    this.root.replaceChildren(login.element);
    if (note) {
      const error = login.element.querySelector<HTMLElement>('.login-error')!;
      error.textContent = note;
      error.hidden = false;
    }
    login.open();
  }

  private async enter(session: PlayerSession): Promise<void> {
    this.loading(tr.shell.loadingSave);
    let game: OpenedGame;
    try {
      game = await this.deps.openGame(session);
    } catch {
      this.deps.auth.signOut();
      this.showLogin(tr.shell.loadFailed);
      return;
    }
    // Closing the tab sends what is still waiting (the requests outlive the page).
    const onHide = () => void game.progress.flush().catch(() => undefined);
    window.addEventListener('pagehide', onHide);
    this.openApp(session, game, onHide);
  }

  /** The game itself; built again, in the new language, when the player picks one. */
  private openApp(session: PlayerSession, game: OpenedGame, onHide: () => void): void {
    this.root.replaceChildren();
    const { catalog, worlds, missions, models } = this.deps;
    this.app = new App(this.root, catalog, worlds, missions, {
      pilotName: game.pilotName || session.pilotName,
      progress: game.progress,
      account: this.deps.auth,
      onLanguage: (next) => {
        this.app!.stop();
        this.useLanguage(next);
        this.openApp(session, game, onHide);
      },
      onSignOut: () => {
        window.removeEventListener('pagehide', onHide);
        void this.signOut(game.progress);
      },
    }, models);
    this.app.start();
  }

  /** Every text from now on in `next`, and this browser remembers it. */
  private useLanguage(next: Language): void {
    saveLanguage(this.deps.settingsStore, next);
    setLanguage(next);
  }

  private async signOut(progress: ProgressStore): Promise<void> {
    this.app?.stop();
    this.app = null;
    this.loading(tr.shell.saving);
    await progress.flush().catch(() => undefined);
    this.deps.auth.signOut();
    this.showLogin();
  }

  private loading(text: string): void {
    this.root.replaceChildren(el('div', { class: 'loading', role: 'status', text }));
  }
}
