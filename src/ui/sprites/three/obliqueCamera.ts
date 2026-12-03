import { Matrix4, OrthographicCamera } from 'three';

/**
 * The picture area of a part, in grid cells: the front face of the part runs
 * from x 0 to `right` minus the depth, and from y `top` (above the part, where
 * its studs and its back edge reach) down to `bottom`.
 */
export interface ObliqueFrame {
  readonly right: number;
  readonly top: number;
  readonly bottom: number;
  /** How far one cell of depth reaches right and up, in cells. */
  readonly depthX: number;
  readonly depthY: number;
}

/**
 * A camera that looks straight at the front of the rocket but draws depth up
 * and to the right, the same three-quarter view as the flat drawings: a point
 * `d` cells deep (world z = −d) lands `d × depthX` right and `d × depthY` up.
 * The front faces keep their exact size, so a part still fills its grid cells.
 */
export function obliqueCamera(frame: ObliqueFrame): OrthographicCamera {
  const camera = new OrthographicCamera(0, frame.right, frame.top, frame.bottom, -20, 20);
  // x' = x − depthX·z and y' = y − depthY·z, before the usual orthographic projection.
  const shear = new Matrix4().set(1, 0, -frame.depthX, 0, 0, 1, -frame.depthY, 0, 0, 0, 1, 0, 0, 0, 0, 1);
  camera.projectionMatrix.multiply(shear);
  camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
  return camera;
}
