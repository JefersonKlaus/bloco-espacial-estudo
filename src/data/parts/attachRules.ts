import type { AttachRules } from '../../domain/parts/PartDefinition';

/**
 * Ready-made coupler layouts that part files can share. A part joins
 * another only male into female: studs into a socket, a pin into a clip.
 */

/** Studs on top, socket below and a side pin on both sides, for fins to clip onto. */
export const stack: AttachRules = { top: true, bottom: true, left: 'pin', right: 'pin' };
/**
 * Engines take studs on top. The nozzle has no socket and no side clips:
 * only a stage separator can bolt on under it.
 */
export const engineMount: AttachRules = { top: true, bottom: 'separator', left: false, right: false };
/** Only a socket below: the part must sit on top of the stack. */
export const noseOnly: AttachRules = { top: false, bottom: true, left: false, right: false };
/** A left fin clips onto a side pin with its right edge. */
export const clipsRight: AttachRules = { top: false, bottom: false, left: false, right: 'clip' };
/** A right fin clips onto a side pin with its left edge. */
export const clipsLeft: AttachRules = { top: false, bottom: false, left: 'clip', right: false };
/**
 * A booster separator: studs on top, socket below and a strap clamp on both
 * sides, which holds a side booster stack on a body's side pin until the
 * autopilot separates the stage.
 */
export const boosterClamp: AttachRules = { top: true, bottom: true, left: 'strap', right: 'strap' };
/** A body with nothing on its sides: studs on top, socket below. */
export const inline: AttachRules = { top: true, bottom: true, left: false, right: false };
