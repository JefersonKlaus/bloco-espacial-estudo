import { DirectionalLight, HemisphereLight, Mesh, Scene } from 'three';
import type { SpriteKind } from '../../../domain/parts/PartDefinition';
import { topStuds } from './brickKit';
import { obliqueCamera } from './obliqueCamera';
import { narrowSockets, ownStuds, partModels, socketModel, studColors } from './partModels';
import type { RenderSurface } from './webglSurface';

/** What to draw: one part, sized in pixels like its flat drawing. */
export interface PartShot {
  readonly kind: SpriteKind;
  /** Pixels per grid cell. */
  readonly cell: number;
  /** Front face of the part, socket included, in pixels. */
  readonly w: number;
  readonly h: number;
  /** Height of the socket at the bottom of `h`, 0 for none. */
  readonly socket: number;
  readonly rows: number;
  readonly columns: number;
  /** Whether studs stand on the top for a part above. */
  readonly studs: boolean;
  /** How far the depth reaches right and up, in pixels, and the room above the part for its depth and studs. */
  readonly dx: number;
  readonly dy: number;
  readonly up: number;
}

/** Builds the scene of one part, in grid cells, the light coming from the upper left like on the flat drawings. */
export function partScene(shot: PartShot, surface: Pick<RenderSurface, 'environment'>): Scene {
  const c = shot.cell;
  const body = (shot.h - shot.socket) / c;
  const frame = { w: shot.w / c, h: body, rows: shot.rows };
  const scene = new Scene();
  scene.environment = surface.environment;
  scene.environmentIntensity = 0.55;
  scene.add(partModels[shot.kind](frame));
  if (shot.socket > 0) scene.add(socketModel(body, shot.h / c, shot.columns, narrowSockets.has(shot.kind)));
  if (shot.studs && !ownStuds.has(shot.kind)) scene.add(topStuds(shot.columns, studColors[shot.kind]));
  const key = new DirectionalLight(0xffffff, 2.2);
  key.position.set(frame.w / 2 - 4, 6, 7);
  key.target.position.set(frame.w / 2, -body / 2, -0.5);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.01;
  key.shadow.radius = 3;
  const reach = Math.max(frame.w, body) + 2;
  Object.assign(key.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, near: 0.1, far: 30 });
  key.shadow.camera.updateProjectionMatrix();
  scene.add(key, key.target, new HemisphereLight(0xffffff, 0x8a8f99, 0.9));
  return scene;
}

/**
 * Draws parts in true 3D on a surface and keeps every picture, so each part
 * at each size is drawn only once.
 */
export class PartRenderer3D {
  private readonly cache = new Map<string, string>();

  constructor(private readonly surface: RenderSurface) {}

  /** The part as a PNG data URL, `w + dx` × `h + up` pixels. */
  draw(shot: PartShot): string {
    const key = JSON.stringify(shot);
    const cached = this.cache.get(key);
    if (cached) return cached;
    const c = shot.cell;
    const camera = obliqueCamera({
      right: (shot.w + shot.dx) / c,
      top: shot.up / c,
      bottom: -shot.h / c,
      depthX: shot.dx / c,
      depthY: shot.dy / c,
    });
    const scene = partScene(shot, this.surface);
    const url = this.surface.render(scene, camera, shot.w + shot.dx, shot.h + shot.up);
    // The picture is kept; the shapes are not needed any more. Materials are shared and stay.
    scene.traverse((object) => {
      if (object instanceof Mesh) object.geometry.dispose();
    });
    this.cache.set(key, url);
    return url;
  }
}
