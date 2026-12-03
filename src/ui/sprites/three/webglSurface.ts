import { NeutralToneMapping, PCFSoftShadowMap, PMREMGenerator, SRGBColorSpace, WebGLRenderer, type Camera, type Scene, type Texture } from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

/** Somewhere to draw a 3D scene and read it back as a picture. */
export interface RenderSurface {
  /** A soft studio room for the plastic to reflect, shared by every scene. */
  readonly environment: Texture;
  /** Draws `scene` `width` × `height` CSS pixels big and returns it as a PNG data URL. */
  render(scene: Scene, camera: Camera, width: number, height: number): string;
}

/** Picture pixels per CSS pixel, so the parts stay sharp when the view zooms in. */
export const PIXEL_RATIO = 3;

/** Builds the WebGL renderer; swapped out in tests, where there is no GPU. */
export type RendererFactory = (canvas: HTMLCanvasElement) => WebGLRenderer;

const defaultFactory: RendererFactory = (canvas) =>
  new WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true, powerPreference: 'low-power' });

/**
 * One hidden WebGL canvas that every part is drawn on in turn. Returns null
 * when the browser has no WebGL 2, so the parts fall back to flat drawings.
 */
export function createWebglSurface(factory: RendererFactory = defaultFactory): RenderSurface | null {
  if (typeof WebGL2RenderingContext === 'undefined') return null;
  try {
    const canvas = document.createElement('canvas');
    const renderer = factory(canvas);
    renderer.setPixelRatio(PIXEL_RATIO);
    renderer.setClearColor(0x000000, 0);
    renderer.outputColorSpace = SRGBColorSpace;
    renderer.toneMapping = NeutralToneMapping;
    renderer.toneMappingExposure = 1;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = PCFSoftShadowMap;
    const pmrem = new PMREMGenerator(renderer);
    const environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();
    return {
      environment,
      render(scene, camera, width, height) {
        renderer.setSize(width, height, false);
        renderer.render(scene, camera);
        return renderer.domElement.toDataURL('image/png');
      },
    };
  } catch {
    return null;
  }
}
