import type { AuthService } from '../auth/AuthService';
import { readBackendConfig, type BuildEnv } from '../auth/backendConfig';
import { browserPage } from '../auth/browserPage';
import { CognitoAuth } from '../auth/CognitoAuth';
import { OfflineAuth } from '../auth/OfflineAuth';
import { SafeLocalStore } from '../app/KeyValueStore';
import { CloudProgress } from '../save/CloudProgress';
import { HttpGameApi } from '../save/GameApi';
import { LocalProgress } from '../save/LocalProgress';
import { presets, type ShipPreset } from '../data/presets';
import type { ShellDeps } from './GameShell';

/**
 * Picks accounts and saves for this build: the game server when the build
 * knows where it is, else offline accounts and saves in this browser.
 */
export function backendFor(env: BuildEnv): Pick<ShellDeps, 'auth' | 'openGame'> {
  const store = new SafeLocalStore();
  const config = readBackendConfig(env);
  if (!config) {
    return {
      auth: new OfflineAuth(store),
      openGame: async (session) => ({ pilotName: session.pilotName, progress: new LocalProgress(store, session.playerId) }),
    };
  }
  const hosted = config.authDomain ? { domain: config.authDomain, page: browserPage } : null;
  const auth: AuthService = new CognitoAuth(config.region, config.userPoolClientId, store, undefined, undefined, hosted);
  const api = new HttpGameApi(config.apiUrl, () => auth.token());
  return {
    auth,
    openGame: async () => {
      const snapshot = await api.loadGame();
      return { pilotName: snapshot.pilotName, progress: new CloudProgress(api, snapshot.progress) };
    },
  };
}

/**
 * Developer mode (`npm run dev`) offers the ready-made rockets the released game
 * keeps hidden (V2, Sputnik, Haven…), so they can be loaded and tested.
 */
export function modelsFor(env: { readonly DEV?: boolean }): readonly ShipPreset[] {
  return env.DEV ? presets : [];
}
