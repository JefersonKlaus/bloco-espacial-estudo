/**
 * The slightly turned view every part is drawn in, flat or in 3D: the front
 * face fills the part's cells and one cell of depth reaches DEPTH_X cells to
 * the right and DEPTH_Y cells up.
 */
export const DEPTH_X = 0.42;
export const DEPTH_Y = 0.36;

/** The screen size of one cell of depth, in whole pixels. */
export function depthOf(cell: number): { dx: number; dy: number } {
  return { dx: Math.max(1, Math.round(cell * DEPTH_X)), dy: Math.max(1, Math.round(cell * DEPTH_Y)) };
}

/** Room above the top face for the studs standing on it, in pixels. */
export const studRoom = (cell: number) => Math.max(1, Math.round(cell * 0.2));
