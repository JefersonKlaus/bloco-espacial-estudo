import type { PartCategory } from './PartCategory';

/**
 * What may join below a part: anything with studs on top (`true`, a socket
 * below), nothing (`false`), or only a stage separator (`'separator'`, like
 * an engine nozzle: it has no socket, but a separator can bolt on under it).
 */
export type BottomCoupler = boolean | 'separator';

/**
 * A coupler on a side edge: a male `'pin'` that sticks out, a female `'clip'`
 * it slides into, a female `'strap'` clamp, or none (`false`). Only a pin
 * joins, with a clip or a strap, so two rocket bodies (pin against pin) never
 * join side by side; a fin (clip) does. A strap clamp holds a side booster on
 * a body's pin and lets go when the autopilot separates a stage, so the
 * booster falls away while the body keeps flying.
 */
export type SideCoupler = false | 'pin' | 'clip' | 'strap';

/**
 * Which edges of a part carry a coupler. Like toy bricks, parts join only
 * male into female: studs on top go into the socket below the part above,
 * and a side pin goes into a side clip.
 */
export interface AttachRules {
  readonly top: boolean;
  readonly bottom: BottomCoupler;
  readonly left: SideCoupler;
  readonly right: SideCoupler;
}

/** A tank of ready-mixed propellant (fuel and oxidizer together), so any engine in its stage can burn it. */
export interface TankSpec {
  /** Propellant capacity in kg. */
  readonly propellant: number;
}

export interface EngineSpec {
  /** Thrust in newtons at sea level and in vacuum. */
  readonly thrustSeaLevel: number;
  readonly thrustVacuum: number;
  /** Specific impulse in seconds at sea level and in vacuum. */
  readonly ispSeaLevel: number;
  readonly ispVacuum: number;
  /** Lowest throttle the engine can hold, 0..1. */
  readonly minThrottle: number;
}

export interface AeroSpec {
  /** Drag coefficient times frontal area, in m². */
  readonly dragArea: number;
  /** Nose cones cut the drag of the whole stack. */
  readonly isNoseCone?: boolean;
  /** Fins keep the rocket pointing straight in thick air. */
  readonly isStabilizer?: boolean;
}

/** A packed parachute, let out by the autopilot's "Open parachute". */
export interface ParachuteSpec {
  /** Drag coefficient times area of the open canopy, m². */
  readonly dragArea: number;
  /** The most air pressure the open canopy takes, Pa: more and it is torn off. */
  readonly maxOpenPressure: number;
}

export interface ControlSpec {
  /** How many autopilot rules this part can hold. */
  readonly ruleSlots: number;
  /** Maximum turn rate in degrees per second. */
  readonly turnRate: number;
  /** True for the part that flies the rocket (exactly one is required). */
  readonly isGuidance: boolean;
  /** A crew rides in it: the flight is lost with them if it does not come back whole. */
  readonly crew?: boolean;
}

export type SpriteKind =
  | 'guidance'
  | 'rule-chip'
  | 'fuel-tank'
  | 'engine'
  | 'vacuum-engine'
  | 'fin-left'
  | 'fin-right'
  | 'nose-cone'
  | 'decoupler'
  | 'payload'
  | 'satellite'
  | 'shield'
  | 'booster-separator'
  | 'core-tank'
  | 'core-engine'
  | 'strap-on-cone-left'
  | 'strap-on-cone-right'
  | 'strap-on-tank'
  | 'strap-on-engine'
  | 'heat-shield'
  | 'parachute'
  | 'capsule'
  | 'retro';

/**
 * Static description of a part. Behaviour is added by optional
 * capability blocks (tank, engine, aero, control, decoupler), so a new
 * kind of part only needs new data, not new code paths.
 */
export interface PartDefinition {
  readonly id: string;
  readonly name: string;
  readonly description: string;
  readonly category: PartCategory;
  readonly cost: number;
  /** Mass without propellant, in kg. */
  readonly dryMass: number;
  /**
   * Footprint on the build grid, in cells. A cell is four bricks tall, so a
   * thin part, like a stage separator one brick tall, is a quarter of a cell
   * high: heights come in quarters (ROW_STEP).
   */
  readonly size: { readonly width: number; readonly height: number };
  readonly attach: AttachRules;
  readonly sprite: SpriteKind;
  /** Part to use when the Mirror tool copies this part to the other side. */
  readonly mirrorId?: string;
  readonly tank?: TankSpec;
  readonly engine?: EngineSpec;
  readonly aero?: AeroSpec;
  readonly control?: ControlSpec;
  readonly decoupler?: boolean;
  /**
   * A hollow shell: its bottom `rows` grid rows are an empty bay that a part
   * made to fit (`fitsInBay`) can sit inside, like a satellite under its shield.
   */
  readonly bay?: { readonly rows: number };
  /** Can be let go in flight by the autopilot's "Release shield" (a fairing), while the rest keeps flying. */
  readonly jettisonable?: boolean;
  /** Small enough to ride inside the bay of a hollow shell. */
  readonly fitsInBay?: boolean;
  /** The hottest it takes, °C (`DEFAULT_MAX_TEMPERATURE` when left out). */
  readonly maxTemperature?: number;
  /** The most air pressure it takes before it is torn off, Pa (`DEFAULT_MAX_DYNAMIC_PRESSURE` when left out). */
  readonly maxDynamicPressure?: number;
  /**
   * A heat shield: at the bottom of what flies, it turns that end into the
   * airflow (a blunt capsule falls shield first) and keeps the rocket from
   * tumbling, so it takes the heat for the parts above it.
   */
  readonly heatShield?: boolean;
  readonly parachute?: ParachuteSpec;
}
