/**
 * How a level is written. The map is 22 rows of 40 characters:
 *
 *   .  empty            #  rock              =  ice (slippery)
 *   ^ v < >  spikes pointing up, down, left, right
 *   X  fake rock (looks solid, is not)       ?  hidden block (solid, invisible until touched)
 *   %  crumbling snow   -  thin ledge (stand on it, jump up through it)
 *   T  spring           S  start             G  the snowman      F  a snowman that bites
 *   *  golden snowflake
 *   a..z  tiles that belong to a group, which an object below brings to life
 *
 * Objects are the level's tricks: they wait for their trigger and then act.
 */

/** A rectangle of tiles, both corners included: [col0, row0, col1, row1]. */
export type Rect = readonly [number, number, number, number];

export type Trigger =
    /** The hero's box overlaps the rectangle. */
    | { readonly enter: Rect }
    /** The hero stands on a tile of the group. */
    | { readonly stand: string }
    /** Seconds after the attempt began. */
    | { readonly time: number }
    /** Some time after another object went off. */
    | { readonly after: string; readonly wait?: number }
    | { readonly start: true };

interface ObjectBase {
    /** For `after` triggers. */
    readonly id?: string;
    /** No trigger: the object starts at once. */
    readonly when?: Trigger;
    /** Seconds between the trigger and the act. */
    readonly delay?: number;
    /** The object exists only once the hero has died at least this many times in the level. */
    readonly minDeaths?: number;
    /** ...and only until this many. */
    readonly maxDeaths?: number;
}

/** One leg of a mover's path: move by (dx, dy) tiles at `speed` tiles a second, then wait. */
export type PathStep = readonly [dx: number, dy: number, speed: number, wait?: number];

export type ObjectDef =
    /** A rigid group of tiles that moves along a path; it carries the hero and can crush him. */
    | (ObjectBase & {
          readonly kind: 'mover';
          readonly group: string;
          readonly path: readonly PathStep[];
          /** Start the path again when it ends. */
          readonly loop?: boolean;
          /** Back at the start, wait for the trigger again. */
          readonly rearm?: boolean;
          readonly look?: 'rock' | 'ice' | 'crate' | 'letters' | 'icicle';
          /** For `letters`: one letter per tile, left to right, top to bottom. */
          readonly text?: string;
      })
    /** Spikes hidden in the group's tiles; they come out on the trigger, or on a beat. */
    | (ObjectBase & {
          readonly kind: 'spikes';
          readonly group: string;
          readonly dir?: 'up' | 'down' | 'left' | 'right';
          /** Go back in after this many seconds. */
          readonly retract?: number;
          /** Out for `on` seconds, in for `off`, starting `phase` seconds into the cycle. */
          readonly beat?: readonly [on: number, off: number, phase: number];
      })
    /** Tiles of the group that are only solid while the object is on. */
    | (ObjectBase & { readonly kind: 'block'; readonly group: string; readonly label?: string })
    /** The snowman hops to another tile. */
    | (ObjectBase & { readonly kind: 'flee'; readonly to: readonly [number, number] })
    /** A beam that turns gravity up (-1) or down (1). */
    | (ObjectBase & { readonly kind: 'gravity'; readonly zone: Rect; readonly dir: 1 | -1 })
    /** A zone that swaps left and right, or puts them back. */
    | (ObjectBase & { readonly kind: 'invert'; readonly zone: Rect; readonly on: boolean })
    /** A zone that turns the picture round, or back. The keys still mean the same direction. */
    | (ObjectBase & { readonly kind: 'mirror'; readonly zone: Rect; readonly on: boolean })
    /** A gust that pushes the hero sideways, in pixels a second, on and off. */
    | (ObjectBase & {
          readonly kind: 'wind';
          readonly zone: Rect;
          readonly speed: number;
          readonly beat?: readonly [calm: number, gust: number, phase: number];
      })
    /** A giant snowball rolling along `row` from the left. */
    | (ObjectBase & {
          readonly kind: 'chaser';
          readonly row: number;
          readonly speed: number;
          readonly radius: number;
          readonly grow?: number;
          readonly maxRadius?: number;
          readonly startX?: number;
      })
    /** Snow rising from below, in pixels a second. */
    | (ObjectBase & { readonly kind: 'rise'; readonly speed: number; readonly startRow?: number })
    /** Words over the snowman's head. */
    | (ObjectBase & { readonly kind: 'say'; readonly text: string; readonly duration?: number })
    /** Writing in the scenery. */
    | (ObjectBase & { readonly kind: 'text'; readonly at: readonly [number, number]; readonly text: string; readonly tone?: 'dim' | 'warn' | 'snow' })
    /** A level-clear banner that is lying. */
    | (ObjectBase & { readonly kind: 'fakeclear' });

export interface LevelDef {
    readonly name: string;
    /** 0: the snowfield at dusk, 1: the ice cave, 2: the peak under the aurora. */
    readonly world: 0 | 1 | 2;
    readonly map: readonly string[];
    readonly objects?: readonly ObjectDef[];
    /** A fast clear, in seconds, for the star. */
    readonly par: number;
    /** Points the autopilot is steered through when it checks the level can be beaten. */
    readonly route?: readonly (readonly [number, number])[];
}
