/**
 * How a level is written. The map is rows of characters, at least 40 wide and 22 tall:
 *
 *   .  empty            #  rock              =  ice (slippery)
 *   ^ v < >  spikes pointing up, down, left, right
 *   X  fake rock (looks solid, is not)       ?  hidden block (solid, invisible until touched)
 *   %  crumbling snow   -  thin ledge (stand on it, jump up through it)
 *   ( )  conveyor belts carrying left, right T  spring
 *   1 2  switch blocks: one set is solid while the other is only an outline
 *   S  start            G  the snowman       F  a snowman that bites
 *   P  a lantern: a checkpoint               *  golden snowflake
 *   @  a bell, rung by a thrown snowball     L  a lever, pulled by walking into it
 *   a..z  tiles that belong to a group, which an object below brings to life
 *
 * Bells and levers swap the two sets of switch blocks. Objects are the level's tricks: they
 * wait for their trigger and then act.
 */

/** A rectangle of tiles, both corners included: [col0, row0, col1, row1]. */
export type Rect = readonly [number, number, number, number];

export type Spot = readonly [col: number, row: number];

export type Dir = 'up' | 'down' | 'left' | 'right';

export type Trigger =
    /** The hero's box overlaps the rectangle. */
    | { readonly enter: Rect }
    /** The hero stands on a tile of the group. */
    | { readonly stand: string }
    /** Seconds after the attempt began. */
    | { readonly time: number }
    /** Some time after another object went off. */
    | { readonly after: string; readonly wait?: number }
    /** A thrown snowball hit a tile of the group. */
    | { readonly hit: string }
    /** The switch blocks are in this state. */
    | { readonly toggled: boolean }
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
          readonly look?: 'rock' | 'ice' | 'crate' | 'steel' | 'letters' | 'icicle';
          /** For `letters`: one letter per tile, left to right, top to bottom. */
          readonly text?: string;
      })
    /** Spikes hidden in the group's tiles; they come out on the trigger, or on a beat. */
    | (ObjectBase & {
          readonly kind: 'spikes';
          readonly group: string;
          readonly dir?: Dir;
          /** Go back in after this many seconds. */
          readonly retract?: number;
          /** Out for `on` seconds, in for `off`, starting `phase` seconds into the cycle. */
          readonly beat?: readonly [on: number, off: number, phase: number];
      })
    /** Tiles of the group that are only solid while the object is on. */
    | (ObjectBase & { readonly kind: 'block'; readonly group: string; readonly label?: string })
    /** A plate in the ground: pressed while the hero, his echo or his reflection stands on it. */
    | (ObjectBase & { readonly kind: 'plate'; readonly group: string })
    /** A door of the group's tiles: open while the plate is pressed, and `hold` seconds longer. */
    | (ObjectBase & { readonly kind: 'door'; readonly group: string; readonly plate: string; readonly hold?: number })
    /** The snowman hops to another tile. */
    | (ObjectBase & { readonly kind: 'flee'; readonly to: Spot })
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
    /** A giant snowball rolling along `row` from the left. A keen one hurries when it is out of sight. */
    | (ObjectBase & {
          readonly kind: 'chaser';
          readonly row: number;
          readonly speed: number;
          readonly radius: number;
          readonly grow?: number;
          readonly maxRadius?: number;
          readonly startX?: number;
          readonly keen?: boolean;
          /** The column it comes to rest at. */
          readonly stop?: number;
      })
    /** Snow rising from below, in pixels a second. */
    | (ObjectBase & { readonly kind: 'rise'; readonly speed: number; readonly startRow?: number; readonly stopRow?: number })
    /** The avalanche's front, coming from the left, `gap` pixels behind the hero at first, up to a column. */
    | (ObjectBase & { readonly kind: 'wall'; readonly speed: number; readonly gap?: number; readonly stop?: number; readonly look?: 'snow' | 'plow' })
    /** A toothed disc of ice running along points, there and back or round and round. */
    | (ObjectBase & {
          readonly kind: 'saw';
          readonly points: readonly Spot[];
          /** Tiles a second. */
          readonly speed: number;
          readonly radius?: number;
          readonly round?: boolean;
          /** Seconds into its run at the start. */
          readonly phase?: number;
      })
    /** A cannon: a shard of ice every `period` seconds, the first one at `phase`. */
    | (ObjectBase & {
          readonly kind: 'cannon';
          readonly at: Spot;
          readonly dir: Dir;
          /** Tiles a second. */
          readonly speed: number;
          readonly period: number;
          readonly phase?: number;
      })
    /**
     * Two doors of light: in at one, out of the other. An end with a direction throws whoever
     * leaves it that way, as fast as he came in; `up` and `down` ends lie flat, two tiles wide.
     */
    | (ObjectBase & {
          readonly kind: 'portal';
          readonly a: Spot;
          readonly b: Spot;
          readonly aDir?: Dir;
          readonly bDir?: Dir;
          readonly tone?: 0 | 1 | 2 | 3 | 4;
      })
    /** A loading bar to walk on: it grows to the right, may hang, then empties from the left. */
    | (ObjectBase & {
          readonly kind: 'bar';
          readonly row: number;
          readonly from: number;
          readonly to: number;
          /** Tiles a second. */
          readonly grow: number;
          /** Hangs at this many tiles for this many seconds. */
          readonly stall?: readonly [at: number, seconds: number];
          /** Starts to empty this many seconds in, at this many tiles a second. */
          readonly drain?: readonly [at: number, speed: number];
          /** The whole show starts over every this many seconds. */
          readonly again?: number;
      })
    /** Words over the snowman's head. */
    | (ObjectBase & { readonly kind: 'say'; readonly text: string; readonly duration?: number })
    /** Writing in the scenery. */
    | (ObjectBase & {
          readonly kind: 'text';
          readonly at: Spot;
          readonly text: string;
          /** What it says where there are no keys. */
          readonly touch?: string;
          readonly tone?: 'dim' | 'warn' | 'snow';
      })
    /** A cluster of crystals that gives light in the dark. */
    | (ObjectBase & { readonly kind: 'glow'; readonly at: Spot; readonly radius?: number; readonly tone?: 0 | 1 | 2 | 3 })
    /** A level-clear banner that is lying. */
    | (ObjectBase & { readonly kind: 'fakeclear' });

export type Of<K extends ObjectDef['kind']> = Extract<ObjectDef, { kind: K }>;

/** 0 snowfield, 1 ice cave, 2 peak, 3 the lift, 4 crystal depths, 5 blizzard, 6 summit. */
export type WorldId = 0 | 1 | 2 | 3 | 4 | 5 | 6;

/**
 * A point the autopilot is steered through when it checks that a level can be beaten. A plain
 * point only has to be reached; the longer form also asks for a state of the switch blocks, or
 * to stay there for a while, to stand on something there, or for the reflection to be somewhere
 * at the same time.
 */
export type RoutePoint =
    | Spot
    | {
          readonly at: Spot;
          readonly toggled?: boolean;
          readonly hold?: number;
          readonly near?: number;
          readonly stand?: boolean;
          readonly twin?: Spot;
      };

export interface LevelDef {
    readonly name: string;
    readonly world: WorldId;
    readonly map: readonly string[];
    readonly objects?: readonly ObjectDef[];
    /** A fast clear, in seconds, for the star. */
    readonly par: number;
    readonly route?: readonly RoutePoint[];
    /** The hero can throw his snowball here. */
    readonly throws?: boolean;
    /** Only a circle of light round the hero, and round anything that glows. */
    readonly dark?: boolean;
    /** The snow closes in on a beat: clear for so long, white for so long. */
    readonly whiteout?: readonly [clear: number, white: number];
    /** A dark double walks in the hero's own steps this many seconds behind. */
    readonly echo?: number;
    /** Every jump swaps the switch blocks. */
    readonly jumpToggle?: boolean;
    /** The switch blocks swap by themselves every this many seconds. */
    readonly toggleBeat?: number;
    /** The switch turns the belts round as well. */
    readonly beltsFlip?: boolean;
    /** Jumping turns gravity over instead. */
    readonly flipJump?: boolean;
    /** The hero never stands still. */
    readonly autoRun?: boolean;
    /** A reflection that moves as the hero does, upside down, from this row. If it dies, so does he. */
    readonly twin?: number;
    /** The snowman stands on this mover and goes where it goes. */
    readonly goalRides?: string;
}
