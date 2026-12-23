import {
    BELT_SPEED,
    CRUMBLE_SHAKE,
    HERO_H,
    HERO_W,
    JAM_TIME,
    PHYS,
    SCREEN_COLS,
    SCREEN_ROWS,
    SPIKE_RISE,
    STEP,
    THROW,
    TILE,
} from './consts';
import type { LevelDef, ObjectDef, Of, PathStep, Rect, Spot, Trigger } from './defs';
import { barSpan, chaserBall, DIRS, portalDoor, SAW_RADIUS, sawAt, windStrength, type Door } from './motion';

/** What a cell of the static map is. Group tiles are empty here: their objects own them. */
export enum Cell {
    Empty = 0,
    Rock = 1,
    Ice = 2,
    SpikeUp = 3,
    SpikeDown = 4,
    SpikeLeft = 5,
    SpikeRight = 6,
    Fake = 7,
    Hidden = 8,
    Crumble = 9,
    Ledge = 10,
    Spring = 11,
    BeltLeft = 12,
    BeltRight = 13,
    /** The switch blocks: solid while the switch is off, and while it is on. */
    SetA = 14,
    SetB = 15,
}

export type DeathCause = 'spike' | 'crush' | 'fall' | 'ball' | 'snow' | 'bite' | 'saw' | 'shot' | 'echo' | 'twin';

export type SimEvent =
    | { readonly type: 'jump' | 'land' | 'bump' | 'spring' | 'step'; readonly x: number; readonly y: number; readonly power?: number }
    | { readonly type: 'death'; readonly x: number; readonly y: number; readonly cause: DeathCause }
    | { readonly type: 'win' | 'flake' | 'reveal' | 'fake'; readonly x: number; readonly y: number }
    | { readonly type: 'crumble' | 'spikes' | 'mover' | 'flee' | 'chaser' | 'rise' | 'wall'; readonly x: number; readonly y: number }
    | { readonly type: 'throw' | 'splat' | 'bell' | 'lever' | 'cannon' | 'jam' | 'shatter' | 'stun' | 'bonk' | 'echo'; readonly x: number; readonly y: number }
    | { readonly type: 'portal'; readonly x: number; readonly y: number; readonly toX: number; readonly toY: number }
    | { readonly type: 'lantern'; readonly x: number; readonly y: number; readonly lantern: number }
    | { readonly type: 'flip' | 'invert' | 'mirror' | 'switch' | 'plate' | 'door'; readonly x: number; readonly y: number; readonly on: boolean }
    | { readonly type: 'fakeclear' | 'say'; readonly x: number; readonly y: number; readonly text?: string };

export interface StepInput {
    readonly h: -1 | 0 | 1;
    readonly jump: boolean;
    readonly jumpPressed: boolean;
    readonly throwPressed?: boolean;
}

export const NO_INPUT: StepInput = { h: 0, jump: false, jumpPressed: false };

export interface Player {
    x: number;
    y: number;
    rx: number;
    ry: number;
    vx: number;
    vy: number;
    /** 1: gravity pulls down, -1: up. */
    g: 1 | -1;
    grounded: boolean;
    coyote: number;
    buffer: number;
    jumping: boolean;
    facing: 1 | -1;
    onIce: boolean;
    /** What the belt under his feet adds, in pixels a second. */
    belt: number;
    /** The end of a portal he came out of and has not left yet, or -1. */
    door: number;
    /** Seconds in the air, for the drawing. */
    air: number;
}

/** Everything about an object that changes during an attempt. */
export interface ObjState {
    /** Part of this attempt at all: some only show up after so many deaths. */
    on: boolean;
    fired: boolean;
    firedAt: number;
    active: boolean;
    activeAt: number;
    inside: boolean;
    /** Mover: position of the group relative to where it was drawn, in pixels, and remainders. */
    x: number;
    y: number;
    rx: number;
    ry: number;
    seg: number;
    segT: number;
    segFromX: number;
    segFromY: number;
    wait: number;
    done: boolean;
    collidable: boolean;
    /** Spikes: 0 in the ground, 1 out. Doors: 0 shut, 1 open. */
    out: number;
}

export interface Goal {
    x: number;
    y: number;
    fromX: number;
    fromY: number;
    toX: number;
    toY: number;
    /** 0..1 while hopping somewhere else, 1 when settled. */
    hop: number;
}

/** The thrown snowball. */
export interface Ball {
    x: number;
    y: number;
    vx: number;
    vy: number;
    g: 1 | -1;
    age: number;
    door: number;
}

/** A shard out of a cannon. */
export interface Shot {
    x: number;
    y: number;
    vx: number;
    vy: number;
    age: number;
}

/** What a lantern remembers. A new attempt from it starts with a fresh level, but for these. */
export interface Checkpoint {
    readonly lantern: number;
    /** The level's clock when it was lit. */
    readonly clock: number;
    readonly lit: number;
    readonly toggled: boolean;
    readonly flakeGot: boolean;
    readonly inverted: boolean;
    readonly mirrored: boolean;
    readonly goal: Spot | null;
    readonly fired: readonly boolean[];
}

export interface WorldState {
    t: number;
    /** The level's clock when this attempt began: a lantern keeps the time it was lit at. */
    clock0: number;
    status: 'play' | 'dead' | 'won';
    cause: DeathCause | null;
    player: Player;
    twin: Player | null;
    /** The hero has done something: what waits for him may begin. */
    moved: boolean;
    objs: ObjState[];
    /** By slot: seconds since a crumbling tile was stood on, or 0 for a tile that was found out; -1 before. */
    marks: Float32Array;
    goal: Goal | null;
    flakeGot: boolean;
    inverted: boolean;
    mirrored: boolean;
    toggled: boolean;
    toggledAt: number;
    say: { text: string; until: number } | null;
    deathsHere: number;
    ball: Ball | null;
    /** Seconds until there is a snowball to throw again. */
    regrow: number;
    shots: Shot[];
    /** The groups that a snowball has hit. */
    hit: string;
    bellAt: number[];
    leverIn: boolean[];
    stunUntil: number[];
    /** The hero's last steps, for the echo: x, y and a few flags for each. */
    trail: Int16Array | null;
    trailN: number;
    echo: { x: number; y: number; flags: number } | null;
    lit: number;
    checkpoint: Checkpoint | null;
}

export interface Lantern {
    readonly c: number;
    readonly r: number;
    /** -1: it hangs from the ceiling, and whoever starts there does too. */
    readonly g: 1 | -1;
}

type Box = readonly [x0: number, y0: number, x1: number, y1: number];

/** A level turned into what the simulation reads; never changes. */
export interface Compiled {
    readonly index: number;
    readonly def: LevelDef;
    readonly objects: readonly ObjectDef[];
    readonly cols: number;
    readonly rows: number;
    /** The level's size in pixels. */
    readonly w: number;
    readonly h: number;
    readonly cells: Uint8Array;
    /** Per cell: where its mark is kept, or -1. The crumbling ones come first. */
    readonly slots: Int16Array;
    readonly slotCells: readonly number[];
    readonly crumbles: number;
    readonly groups: ReadonlyMap<string, readonly Spot[]>;
    /** Per object: its group's tiles, and the box round them in pixels. */
    readonly tiles: readonly (readonly Spot[])[];
    readonly boxes: readonly (Box | null)[];
    /** The objects one can stand on or run into, and the pairs of doors. */
    readonly solids: readonly number[];
    readonly doors: readonly (readonly [Door, Door] | null)[];
    readonly start: Spot;
    readonly goal: Spot | null;
    readonly biters: readonly Spot[];
    readonly bells: readonly Spot[];
    readonly levers: readonly Spot[];
    readonly lanterns: readonly Lantern[];
    readonly flake: Spot | null;
    readonly echoSteps: number;
}

const CELL_OF: Readonly<Record<string, Cell>> = {
    '#': Cell.Rock,
    '=': Cell.Ice,
    '^': Cell.SpikeUp,
    v: Cell.SpikeDown,
    '<': Cell.SpikeLeft,
    '>': Cell.SpikeRight,
    X: Cell.Fake,
    '?': Cell.Hidden,
    '%': Cell.Crumble,
    '-': Cell.Ledge,
    T: Cell.Spring,
    '(': Cell.BeltLeft,
    ')': Cell.BeltRight,
    '1': Cell.SetA,
    '2': Cell.SetB,
};

/** What has happened stays happened when an attempt starts from a lantern. */
const LASTING: ReadonlySet<ObjectDef['kind']> = new Set(['flee', 'say', 'text', 'fakeclear', 'block', 'wall', 'rise', 'chaser']);

export function compile(def: LevelDef, index: number): Compiled {
    const rows = def.map.length;
    const cols = def.map[0].length;

    if (rows < SCREEN_ROWS || cols < SCREEN_COLS) throw new Error(`${def.name}: ${cols} x ${rows} is less than a screen`);

    const cells = new Uint8Array(cols * rows);
    const groups = new Map<string, Spot[]>();
    const biters: Spot[] = [];
    const bells: Spot[] = [];
    const levers: Spot[] = [];
    const lamps: Spot[] = [];
    let start: Spot | null = null;
    let goal: Spot | null = null;
    let flake: Spot | null = null;

    def.map.forEach((row: string, r: number): void => {
        if (row.length !== cols) throw new Error(`${def.name}: row ${r} has ${row.length} columns, not ${cols}`);
        for (let c = 0; c < cols; c++) {
            const ch = row[c];

            if (ch === 'S') start = [c, r];
            else if (ch === 'G') goal = [c, r];
            else if (ch === 'F') biters.push([c, r]);
            else if (ch === '@') bells.push([c, r]);
            else if (ch === 'L') levers.push([c, r]);
            else if (ch === 'P') lamps.push([c, r]);
            else if (ch === '*') flake = [c, r];
            else if (ch >= 'a' && ch <= 'z' && ch !== 'v') {
                const list = groups.get(ch) ?? [];

                list.push([c, r]);
                groups.set(ch, list);
            } else if (ch !== '.') {
                const cell = CELL_OF[ch];

                if (cell === undefined) throw new Error(`${def.name}: what is "${ch}" at ${c}, ${r}?`);
                cells[r * cols + c] = cell;
            }
        }
    });
    if (!start) throw new Error(`${def.name}: no start`);

    const slots = new Int16Array(cols * rows).fill(-1);
    const slotCells: number[] = [];
    const keep = (want: (cell: Cell) => boolean): void => {
        cells.forEach((cell: number, i: number): void => {
            if (want(cell)) slots[i] = slotCells.push(i) - 1;
        });
    };

    keep((cell: Cell): boolean => cell === Cell.Crumble);

    const crumbles = slotCells.length;

    keep((cell: Cell): boolean => cell === Cell.Hidden || cell === Cell.Fake);

    const objects = def.objects ?? [];
    const tiles = objects.map((d: ObjectDef): readonly Spot[] => {
        if (!('group' in d)) return [];

        const list = groups.get(d.group);

        if (!list) throw new Error(`${def.name}: a ${d.kind} without tiles "${d.group}"`);

        return list;
    });
    const boxes = tiles.map((list: readonly Spot[]): Box | null => {
        if (!list.length) return null;

        const cs = list.map(([c]: Spot): number => c);
        const rs = list.map(([, r]: Spot): number => r);

        return [Math.min(...cs) * TILE, Math.min(...rs) * TILE, (Math.max(...cs) + 1) * TILE, (Math.max(...rs) + 1) * TILE];
    });
    const solids = objects.flatMap((d: ObjectDef, i: number): number[] =>
        d.kind === 'mover' || d.kind === 'block' || d.kind === 'door' || d.kind === 'bar' ? [i] : [],
    );
    const doors = objects.map((d: ObjectDef): readonly [Door, Door] | null =>
        d.kind === 'portal' ? [portalDoor(d.a, d.aDir), portalDoor(d.b, d.bDir)] : null,
    );
    const lanterns = lamps
        .map(([c, r]: Spot): Lantern => {
            const below = r + 1 < rows && cells[(r + 1) * cols + c] !== Cell.Empty;
            const above = r > 0 && cells[(r - 1) * cols + c] !== Cell.Empty;

            return { c, r, g: !below && above ? -1 : 1 };
        });

    return {
        index,
        def,
        objects,
        cols,
        rows,
        w: cols * TILE,
        h: rows * TILE,
        cells,
        slots,
        slotCells,
        crumbles,
        groups,
        tiles,
        boxes,
        solids,
        doors,
        start,
        goal,
        biters,
        bells,
        levers,
        lanterns,
        flake,
        echoSteps: def.echo ? Math.round(def.echo / STEP) : 0,
    };
}

function rectPx(r: Rect): Box {
    return [r[0] * TILE, r[1] * TILE, (r[2] + 1) * TILE, (r[3] + 1) * TILE];
}

function overlaps(ax: number, ay: number, aw: number, ah: number, bx: number, by: number, bw: number, bh: number): boolean {
    return ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;
}

function approach(value: number, target: number, step: number): number {
    return value < target ? Math.min(value + step, target) : Math.max(value - step, target);
}

/** The part of a spike tile that hurts: the teeth, not the empty air around them. */
export function spikeBox(cell: Cell, c: number, r: number): [number, number, number, number] {
    const x = c * TILE;
    const y = r * TILE;

    switch (cell) {
        case Cell.SpikeUp:
            return [x + 1, y + 3, 6, 5];
        case Cell.SpikeDown:
            return [x + 1, y, 6, 5];
        case Cell.SpikeLeft:
            return [x + 3, y + 1, 5, 6];
        default:
            return [x, y + 1, 5, 6];
    }
}

const SPIKE_CELL = { up: Cell.SpikeUp, down: Cell.SpikeDown, left: Cell.SpikeLeft, right: Cell.SpikeRight } as const;

/** The snowman's box from the tile his base stands in. */
export function snowmanBox(x: number, y: number): [number, number, number, number] {
    return [x - 6, y - 18, 12, 18];
}

/** How far behind an attempt that starts at a lantern its pursuer starts, in pixels. */
const HEAD_START = 96;
/** A biting snowman hit by a snowball keeps his mouth shut this long. */
export const STUN_TIME = 3;
/** The echo cannot hurt while it fades in. */
const ECHO_FADE = 30;

function hero(x: number, y: number, g: 1 | -1): Player {
    return {
        x,
        y,
        rx: 0,
        ry: 0,
        vx: 0,
        vy: 0,
        g,
        grounded: true,
        coyote: 0,
        buffer: 0,
        jumping: false,
        facing: 1,
        onIce: false,
        belt: 0,
        door: -1,
        air: 0,
    };
}

function cloneState(s: WorldState): WorldState {
    return {
        ...s,
        player: { ...s.player },
        twin: s.twin && { ...s.twin },
        objs: s.objs.map((o: ObjState): ObjState => ({ ...o })),
        marks: s.marks.slice(),
        goal: s.goal && { ...s.goal },
        ball: s.ball && { ...s.ball },
        shots: s.shots.map((q: Shot): Shot => ({ ...q })),
        bellAt: s.bellAt.slice(),
        leverIn: s.leverIn.slice(),
        stunUntil: s.stunUntil.slice(),
        trail: s.trail && s.trail.slice(),
        echo: s.echo && { ...s.echo },
    };
}

/**
 * One attempt at a level: the hero, the map and every trick, stepped 120 times a second.
 * Nothing here draws or plays a sound; it only reports what happened as events.
 */
export class World {
    public readonly events: SimEvent[] = [];

    constructor(
        public readonly level: Compiled,
        public readonly state: WorldState,
    ) {}

    public static create(level: Compiled, deathsHere: number, from: Checkpoint | null = null): World {
        const { def } = level;
        const lamp = from ? level.lanterns[from.lantern] : null;
        const g = lamp?.g ?? 1;
        const [sc, sr] = lamp ? [lamp.c, lamp.r] : level.start;
        const x = sc * TILE + (TILE - HERO_W) / 2;
        const y = g === 1 ? (sr + 1) * TILE - HERO_H : sr * TILE;
        const objs = level.objects.map(
            (d: ObjectDef): ObjState => ({
                on: (d.minDeaths === undefined || deathsHere >= d.minDeaths) && (d.maxDeaths === undefined || deathsHere < d.maxDeaths),
                fired: false,
                firedAt: 0,
                active: false,
                activeAt: 0,
                inside: false,
                x: 0,
                y: 0,
                rx: 0,
                ry: 0,
                seg: 0,
                segT: 0,
                segFromX: 0,
                segFromY: 0,
                wait: 0,
                done: false,
                collidable: true,
                out: 0,
            }),
        );
        const base = from?.goal ?? (level.goal ? ([level.goal[0] * TILE + TILE / 2, (level.goal[1] + 1) * TILE] as const) : null);
        const world = new World(level, {
            t: 0,
            clock0: from?.clock ?? 0,
            status: 'play',
            cause: null,
            player: hero(x, y, g),
            twin: def.twin === undefined ? null : hero(x, def.twin * TILE, -1),
            moved: false,
            objs,
            marks: new Float32Array(level.slotCells.length).fill(-1),
            goal: base ? { x: base[0], y: base[1], fromX: base[0], fromY: base[1], toX: base[0], toY: base[1], hop: 1 } : null,
            flakeGot: from?.flakeGot ?? false,
            inverted: from?.inverted ?? false,
            mirrored: from?.mirrored ?? false,
            // On a beat the blocks start from the same place every time, or it could not be learned.
            toggled: def.toggleBeat ? false : (from?.toggled ?? false),
            toggledAt: -9,
            say: null,
            deathsHere,
            ball: null,
            regrow: 0,
            shots: [],
            hit: '',
            bellAt: level.bells.map((): number => -9),
            leverIn: level.levers.map((): boolean => false),
            stunUntil: level.biters.map((): number => -9),
            trail: level.echoSteps ? new Int16Array(level.echoSteps * 3) : null,
            trailN: 0,
            echo: null,
            lit: from?.lit ?? 0,
            checkpoint: from,
        });

        if (from) {
            level.objects.forEach((d: ObjectDef, i: number): void => {
                if (!from.fired[i] || !LASTING.has(d.kind)) return;

                const o = objs[i];

                o.fired = true;
                o.active = true;
                if (d.kind === 'wall') o.x = Math.min(x - HEAD_START, (d.stop ?? level.cols) * TILE);
                if (d.kind === 'chaser') o.x = x - HEAD_START - d.radius;
                if (d.kind === 'rise') o.y = Math.min((d.startRow ?? level.rows) * TILE, y + 60);
            });
        }
        world._triggers();

        return world;
    }

    public clone(): World {
        return new World(this.level, cloneState(this.state));
    }

    public get defs(): readonly ObjectDef[] {
        return this.level.objects;
    }

    /** The level's clock: the time of this attempt, and of what led to the lantern it began at. */
    public get clock(): number {
        return this.state.clock0 + this.state.t;
    }

    /** Whether the object is part of this attempt at all (some only show up after deaths). */
    public exists(index: number): boolean {
        return this.state.objs[index].on;
    }

    /** Seconds since the crumbling tile was stood on, or -1. */
    public crumbleAt(cell: number): number {
        return this.state.marks[this.level.slots[cell]];
    }

    /** A hidden or a fake tile that has been found out. */
    public knownAt(cell: number): boolean {
        return this.state.marks[this.level.slots[cell]] >= 0;
    }

    /** Seconds until the switch blocks swap by themselves; infinity if they do not. */
    public get beatLeft(): number {
        const beat = this.level.def.toggleBeat;

        return beat ? beat - (this.state.t % beat) : Infinity;
    }

    /** How long a chaser, a saw or anything else on a clock has been going. */
    public since(index: number): number {
        return this.level.objects[index].when ? this.state.t - this.state.objs[index].activeAt : this.state.t;
    }

    public riseAt(index: number): number {
        const d = this.level.objects[index] as Of<'rise'>;
        const o = this.state.objs[index];

        return Math.max((d.stopRow ?? -99) * TILE, o.y - d.speed * (this.state.t - o.activeAt));
    }

    public step(input: StepInput): void {
        const s = this.state;

        s.t += STEP;
        if (s.status !== 'play') {
            this._crumbles();
            this._flying();

            return;
        }
        if (input.h !== 0 || input.jumpPressed) s.moved = true;
        this._beat();
        this._triggers();
        this._objects();
        this._crumbles();
        if (s.status !== 'play') return;
        this._player(s.player, input);
        if (s.twin) this._player(s.twin, input);
        if (s.status !== 'play') return;
        this._throw(input);
        this._flying();
        this._echo();
        this._hazards(s.player);
        if (s.twin) this._hazards(s.twin);
        if (s.status !== 'play') return;
        this._pickups();
        if (s.say && s.t > s.say.until) s.say = null;
    }

    // ----------------------------------------------------------------------------- collision

    /** Is anything solid under the box at (x, y)? `fromY` lets thin ledges hold a box falling onto them. */
    public solidAt(x: number, y: number, fromY: number | null = null, hits: number[] | null = null, g: 1 | -1 = 1): boolean {
        const { cells, cols, rows } = this.level;

        if (x < 0 || x + HERO_W > this.level.w) return true;

        const s = this.state;
        const c0 = Math.floor(x / TILE);
        const c1 = Math.floor((x + HERO_W - 1) / TILE);
        const r0 = Math.max(0, Math.floor(y / TILE));
        const r1 = Math.min(rows - 1, Math.floor((y + HERO_H - 1) / TILE));
        let solid = false;

        for (let r = r0; r <= r1; r++) {
            for (let c = c0; c <= c1; c++) {
                const i = r * cols + c;

                switch (cells[i] as Cell) {
                    case Cell.Rock:
                    case Cell.Ice:
                    case Cell.BeltLeft:
                    case Cell.BeltRight:
                        solid = true;
                        break;
                    case Cell.Hidden:
                        solid = true;
                        hits?.push(i);
                        break;
                    case Cell.SetA:
                        if (!s.toggled) solid = true;
                        break;
                    case Cell.SetB:
                        if (s.toggled) solid = true;
                        break;
                    case Cell.Crumble:
                        if (s.marks[this.level.slots[i]] < CRUMBLE_SHAKE) solid = true;
                        break;
                    case Cell.Ledge:
                        // A ledge only holds what comes down onto it from above.
                        if (fromY !== null && g === 1 && fromY + HERO_H <= r * TILE && y + HERO_H > r * TILE) solid = true;
                        break;
                    default:
                        break;
                }
            }
        }

        return solid || this._objectAt(x, y, fromY, g);
    }

    private _objectAt(x: number, y: number, fromY: number | null, g: 1 | -1): boolean {
        const s = this.state;

        for (const i of this.level.solids) {
            const d = this.level.objects[i];
            const o = s.objs[i];

            if (!o.on) continue;
            if (d.kind === 'mover') {
                if (o.collidable && this._groupHits(i, x, y, HERO_W, HERO_H)) return true;
            } else if (d.kind === 'block') {
                if (o.active && this._groupHits(i, x, y, HERO_W, HERO_H)) return true;
            } else if (d.kind === 'door') {
                if (o.out < 0.5 && this._groupHits(i, x, y, HERO_W, HERO_H)) return true;
            } else if (d.kind === 'bar' && o.active && fromY !== null && g === 1) {
                const top = d.row * TILE;

                if (fromY + HERO_H <= top && y + HERO_H > top) {
                    const [left, right] = barSpan(d, this.since(i));

                    if (x < right && x + HERO_W > left) return true;
                }
            }
        }

        return false;
    }

    /** Whether the box touches a tile of the object's group, where the group is now. */
    private _groupHits(i: number, x: number, y: number, w: number, h: number): boolean {
        const b = this.level.boxes[i];
        const o = this.state.objs[i];

        if (!b || x >= b[2] + o.x || x + w <= b[0] + o.x || y >= b[3] + o.y || y + h <= b[1] + o.y) return false;
        for (const [c, r] of this.level.tiles[i]) {
            if (overlaps(x, y, w, h, c * TILE + o.x, r * TILE + o.y, TILE, TILE)) return true;
        }

        return false;
    }

    private _ridingMover(p: Player, i: number): boolean {
        const o = this.state.objs[i];

        return o.on && o.collidable && this._groupHits(i, p.x, p.y + p.g, HERO_W, HERO_H);
    }

    /**
     * What a snowball or a shard runs into at a point: -1 nothing, -2 the map, otherwise the
     * object. A snowball finds out hidden and fake tiles on its way.
     */
    private _pointHit(x: number, y: number, finds: boolean): number {
        const { cells, cols, rows, slots } = this.level;
        const s = this.state;
        const c = Math.floor(x / TILE);
        const r = Math.floor(y / TILE);

        if (c >= 0 && c < cols && r >= 0 && r < rows) {
            const i = r * cols + c;
            const cell = cells[i] as Cell;

            if (cell === Cell.Rock || cell === Cell.Ice || cell === Cell.BeltLeft || cell === Cell.BeltRight) return -2;
            if (cell === Cell.Hidden) {
                if (finds) this._find(i, 'reveal');

                return -2;
            }
            if (cell === Cell.Fake && finds) this._find(i, 'fake');
            if (cell === Cell.SetA && !s.toggled) return -2;
            if (cell === Cell.SetB && s.toggled) return -2;
            if (cell === Cell.Crumble && s.marks[slots[i]] < CRUMBLE_SHAKE) return -2;
        }
        for (const i of this.level.solids) {
            const d = this.level.objects[i];
            const o = s.objs[i];

            if (!o.on || d.kind === 'bar' || (d.kind === 'block' && !o.active) || (d.kind === 'door' && o.out >= 0.5)) continue;
            if (this._groupHits(i, x, y, 1, 1)) return i;
        }

        return -1;
    }

    private _find(cell: number, type: 'reveal' | 'fake'): void {
        const slot = this.level.slots[cell];

        if (this.state.marks[slot] >= 0) return;
        this.state.marks[slot] = 0;
        this.events.push({ type, x: (cell % this.level.cols) * TILE + 4, y: Math.floor(cell / this.level.cols) * TILE + 4 });
    }

    // ----------------------------------------------------------------------------- triggers

    private _fired(id: string): ObjState | null {
        const defs = this.defs;

        for (let i = 0; i < defs.length; i++) {
            const o = this.state.objs[i];

            if (defs[i].id === id && o.fired && o.on) return o;
        }

        return null;
    }

    private _standingOn(group: string): boolean {
        const p = this.state.player;

        if (!p.grounded) return false;
        for (let i = 0; i < this.defs.length; i++) {
            const d = this.defs[i];

            if (d.kind === 'mover' && d.group === group && this._ridingMover(p, i)) return true;
        }

        const tiles = this.level.groups.get(group) ?? [];
        const y = p.g === 1 ? p.y + HERO_H : p.y - 1;

        return tiles.some(([c, r]: Spot): boolean => overlaps(p.x, y, HERO_W, 1, c * TILE, r * TILE, TILE, TILE));
    }

    private _met(when: Trigger | undefined, o: ObjState, repeat: boolean): boolean {
        if (!when || 'start' in when) return true;

        const s = this.state;
        const p = s.player;

        if ('enter' in when) {
            const [x0, y0, x1, y1] = rectPx(when.enter);
            const inside = s.status === 'play' && overlaps(p.x, p.y, HERO_W, HERO_H, x0, y0, x1 - x0, y1 - y0);
            const edge = inside && !o.inside;

            o.inside = inside;

            return repeat ? edge : inside;
        }
        if ('stand' in when) return this._standingOn(when.stand);
        if ('time' in when) return s.t >= when.time;
        if ('hit' in when) return s.hit.includes(when.hit);
        if ('toggled' in when) return s.toggled === when.toggled;

        const other = this._fired(when.after);

        return !!other && s.t >= other.firedAt + (when.wait ?? 0);
    }

    private _triggers(): void {
        const s = this.state;
        const defs = this.defs;

        for (let i = 0; i < defs.length; i++) {
            const d = defs[i];
            const o = s.objs[i];

            if (!o.on) continue;
            if (d.kind === 'gravity' || d.kind === 'invert' || d.kind === 'mirror') {
                // Beams act every time the hero walks into them.
                if (this._met(d.when ?? { enter: d.zone }, o, true)) this._fire(i, d, o);
                continue;
            }
            if (!o.fired && this._met(d.when, o, false)) {
                o.fired = true;
                o.firedAt = s.t;
            }
            if (o.fired && !o.active && s.t >= o.firedAt + (d.delay ?? 0)) {
                o.active = true;
                o.activeAt = s.t;
                this._fire(i, d, o);
            }
        }
    }

    /** The moment an object comes on. */
    private _fire(i: number, d: ObjectDef, o: ObjState): void {
        const s = this.state;
        const p = s.player;
        const at = this._objCentre(i);

        switch (d.kind) {
            case 'mover':
                o.seg = 0;
                o.segT = 0;
                o.segFromX = o.x;
                o.segFromY = o.y;
                o.wait = 0;
                o.done = false;
                if (s.t > 0.05 && !d.loop) this.events.push({ type: 'mover', x: at[0], y: at[1] });
                break;
            case 'spikes':
                if (!d.beat) this.events.push({ type: 'spikes', x: at[0], y: at[1] });
                break;
            case 'flee': {
                const g = s.goal;

                if (g) {
                    g.fromX = g.x;
                    g.fromY = g.y;
                    g.toX = d.to[0] * TILE + TILE / 2;
                    g.toY = (d.to[1] + 1) * TILE;
                    g.hop = 0;
                    this.events.push({ type: 'flee', x: g.x, y: g.y });
                }
                break;
            }
            case 'gravity':
                if (p.g !== d.dir) this._turn(p, d.dir);
                o.active = false;
                o.fired = false;
                break;
            case 'invert':
                if (s.inverted !== d.on) {
                    s.inverted = d.on;
                    this.events.push({ type: 'invert', x: p.x, y: p.y, on: d.on });
                }
                o.active = false;
                o.fired = false;
                break;
            case 'mirror':
                if (s.mirrored !== d.on) {
                    s.mirrored = d.on;
                    this.events.push({ type: 'mirror', x: p.x, y: p.y, on: d.on });
                }
                o.active = false;
                o.fired = false;
                break;
            case 'chaser':
                o.x = d.startX ?? -d.radius;
                this.events.push({ type: 'chaser', x: Math.max(0, o.x), y: d.row * TILE });
                break;
            case 'rise':
                o.y = (d.startRow ?? this.level.rows) * TILE;
                this.events.push({ type: 'rise', x: p.x, y: o.y });
                break;
            case 'wall':
                o.x = Math.min(p.x - (d.gap ?? 130), (d.stop ?? this.level.cols) * TILE);
                this.events.push({ type: 'wall', x: o.x, y: p.y });
                break;
            case 'block':
                if (s.t > 0.05) this.events.push({ type: 'reveal', x: at[0], y: at[1] });
                break;
            case 'say':
                s.say = { text: d.text, until: s.t + (d.duration ?? 1.6) };
                this.events.push({ type: 'say', x: s.goal?.x ?? 0, y: s.goal?.y ?? 0, text: d.text });
                break;
            case 'fakeclear':
                this.events.push({ type: 'fakeclear', x: p.x, y: p.y });
                break;
            default:
                break;
        }
    }

    private _turn(p: Player, g: 1 | -1): void {
        p.g = g;
        p.vy = g * 30;
        p.jumping = false;
        p.grounded = false;
        p.coyote = 0;
        this.events.push({ type: 'flip', x: p.x, y: p.y, on: g === -1 });
    }

    /** Roughly where an object is, for sounds and sparks. */
    private _objCentre(i: number): [number, number] {
        const b = this.level.boxes[i];
        const o = this.state.objs[i];

        if (b) return [(b[0] + b[2]) / 2 + o.x, (b[1] + b[3]) / 2 + o.y];

        return [this.state.player.x, this.state.player.y];
    }

    // ----------------------------------------------------------------------------- the switch

    private _beat(): void {
        const beat = this.level.def.toggleBeat;

        if (!beat) return;

        const t = this.state.t;

        if (Math.floor(t / beat) !== Math.floor((t - STEP) / beat)) this._toggle(this.state.player.x, this.state.player.y);
    }

    /** Swaps the two sets of blocks. Whoever is inside one that comes back is squeezed out, or crushed. */
    private _toggle(x: number, y: number): void {
        const s = this.state;

        s.toggled = !s.toggled;
        s.toggledAt = s.t;
        this.events.push({ type: 'switch', x, y, on: s.toggled });
        this._squeeze(s.player);
        if (s.twin) this._squeeze(s.twin);
    }

    private _squeeze(p: Player): void {
        if (!this.solidAt(p.x, p.y)) return;
        for (let n = 1; n <= 3; n++) {
            for (const [dx, dy] of [[0, -n * p.g], [-n, 0], [n, 0], [0, n * p.g]] as const) {
                if (!this.solidAt(p.x + dx, p.y + dy)) {
                    p.x += dx;
                    p.y += dy;

                    return;
                }
            }
        }
        this._die('crush', p);
    }

    // ----------------------------------------------------------------------------- objects

    private _objects(): void {
        const s = this.state;
        const defs = this.defs;

        for (let i = 0; i < defs.length; i++) {
            const d = defs[i];
            const o = s.objs[i];

            if (!o.on) continue;
            if (d.kind === 'spikes') this._spikes(i, d, o);
            else if (d.kind === 'plate') this._plate(i, o);
            else if (d.kind === 'door') this._door(i, d, o);
            else if (!o.active) continue;
            else if (d.kind === 'mover') this._mover(i, d, o);
            else if (d.kind === 'cannon') this._cannon(i, d, o);
            else if (d.kind === 'wall') {
                // It never falls far behind: out of sight it hurries, in sight it keeps its pace.
                o.x += (s.player.x - o.x > 170 ? d.speed * 2 : d.speed) * STEP;
                if (d.stop !== undefined) o.x = Math.min(o.x, d.stop * TILE);
            } else if (d.kind === 'chaser' && d.keen) {
                const ball = chaserBall(d, o.x, s.t - o.activeAt);

                if (s.player.x - ball.x - ball.r > 150) o.x += d.speed * STEP;
            }
        }
        this._snowman();
    }

    private _snowman(): void {
        const g = this.state.goal;

        if (!g) return;
        if (g.hop < 1) {
            const far = Math.abs(g.toX - g.fromX);

            g.hop = Math.min(1, g.hop + STEP / (0.42 + Math.max(0, far - 200) / 900));

            const e = g.hop;

            g.x = g.fromX + (g.toX - g.fromX) * e;
            g.y = g.fromY + (g.toY - g.fromY) * e - Math.sin(Math.PI * e) * (14 + Math.min(60, far * 0.12));
            if (g.hop >= 1) {
                g.x = g.toX;
                g.y = g.toY;
            }

            return;
        }

        const rides = this.level.def.goalRides;

        if (!rides) return;
        for (let i = 0; i < this.defs.length; i++) {
            const d = this.defs[i];

            if (d.kind !== 'mover' || d.group !== rides) continue;
            g.x = g.toX + this.state.objs[i].x;
            g.y = g.toY + this.state.objs[i].y;
        }
    }

    private _spikes(i: number, d: Of<'spikes'>, o: ObjState): void {
        const s = this.state;

        if (d.beat) {
            const [on, off, phase] = d.beat;
            const cycle = (s.t + phase) % (on + off);
            const want = o.active || !d.when ? (cycle < on ? 1 : 0) : 0;
            const before = o.out;

            o.out = approach(o.out, want, STEP / SPIKE_RISE);
            if (before === 0 && o.out > 0) {
                const [c, r] = this.level.tiles[i][0];

                this.events.push({ type: 'spikes', x: c * TILE + 4, y: r * TILE + 4 });
            }

            return;
        }

        let want = o.active ? 1 : 0;

        if (o.active && d.retract !== undefined && s.t > o.activeAt + d.retract) want = 0;
        o.out = approach(o.out, want, STEP / SPIKE_RISE);
    }

    private _plate(i: number, o: ObjState): void {
        const s = this.state;
        const p = s.player;
        const q = s.twin;
        const pressed = this.level.tiles[i].some(
            ([c, r]: Spot): boolean =>
                overlaps(p.x, p.y, HERO_W, HERO_H, c * TILE, r * TILE + 4, TILE, 4) ||
                (!!q && overlaps(q.x, q.y, HERO_W, HERO_H, c * TILE, r * TILE, TILE, 4)) ||
                (!!s.echo && overlaps(s.echo.x, s.echo.y, HERO_W, HERO_H, c * TILE, r * TILE + 4, TILE, 4)),
        );

        if (pressed === o.inside) return;
        o.inside = pressed;

        const [c, r] = this.level.tiles[i][0];

        this.events.push({ type: 'plate', x: c * TILE + 4, y: r * TILE + 6, on: pressed });
    }

    private _door(i: number, d: Of<'door'>, o: ObjState): void {
        const s = this.state;
        const pressed = this.defs.some((p: ObjectDef, k: number): boolean => p.kind === 'plate' && p.group === d.plate && s.objs[k].inside);

        o.wait = pressed ? (d.hold ?? 0) : Math.max(0, o.wait - STEP);

        // It will not shut on someone who stands in it.
        const open = pressed || o.wait > 0 || (o.out > 0 && this._groupHits(i, s.player.x, s.player.y, HERO_W, HERO_H));

        if (open !== o.inside) {
            const [x, y] = this._objCentre(i);

            o.inside = open;
            this.events.push({ type: 'door', x, y, on: open });
        }
        o.out = approach(o.out, open ? 1 : 0, STEP / 0.12);
    }

    private _cannon(i: number, d: Of<'cannon'>, o: ObjState): void {
        const s = this.state;
        const due = Math.floor((this.since(i) - (d.phase ?? 0)) / d.period + 1e-6) + 1;

        if (due <= o.seg) return;
        o.seg = due;
        // Snow in the barrel: this one stays in.
        if (s.t < o.wait) return;

        const [dx, dy] = DIRS[d.dir];
        const x = d.at[0] * TILE + TILE / 2 + dx * 6;
        const y = d.at[1] * TILE + TILE / 2 + dy * 6;

        s.shots.push({ x, y, vx: dx * d.speed * TILE, vy: dy * d.speed * TILE, age: 0 });
        this.events.push({ type: 'cannon', x, y });
    }

    private _mover(i: number, d: Of<'mover'>, o: ObjState): void {
        if (o.done) return;
        if (o.wait > 0) {
            o.wait -= STEP;
            if (o.wait > 0) return;
            this._nextSegment(d, o);
            if (o.done) return;
        }

        const step: PathStep | undefined = d.path[o.seg];

        if (!step) {
            o.done = true;

            return;
        }

        const [dx, dy, speed] = step;
        const tx = dx * TILE;
        const ty = dy * TILE;
        const length = Math.hypot(tx, ty);
        const duration = length > 0 && speed > 0 ? length / (speed * TILE) : 0;

        o.segT += STEP;

        const k = duration > 0 ? Math.min(1, o.segT / duration) : 1;
        const wantX = o.segFromX + tx * k;
        const wantY = o.segFromY + ty * k;

        this._moveSolid(i, o, wantX - (o.x + o.rx), wantY - (o.y + o.ry));
        if (k >= 1) {
            // Land exactly on the end of the leg, whatever the remainders did.
            this._moveSolid(i, o, o.segFromX + tx - (o.x + o.rx), o.segFromY + ty - (o.y + o.ry));
            o.rx = 0;
            o.ry = 0;
            o.wait = step[3] ?? 0;
            if (o.wait <= 0) this._nextSegment(d, o);
        }
    }

    private _nextSegment(d: Of<'mover'>, o: ObjState): void {
        o.seg++;
        o.segT = 0;
        o.segFromX = o.x;
        o.segFromY = o.y;
        o.wait = 0;
        if (o.seg < d.path.length) return;
        if (d.loop) {
            o.seg = 0;

            return;
        }
        o.done = true;
        if (d.rearm) {
            o.fired = false;
            o.active = false;
            o.inside = false;
            this.state.hit = this.state.hit.replaceAll(d.group, '');
        }
    }

    /**
     * Moves a mover by whole pixels, pushing the hero out of its way and carrying him when he
     * stands on it. Pushed into something else, he is crushed.
     */
    private _moveSolid(i: number, o: ObjState, dx: number, dy: number): void {
        const s = this.state;

        o.rx += dx;
        o.ry += dy;

        const mx = Math.round(o.rx);
        const my = Math.round(o.ry);

        if (!mx && !my) return;

        const alive = s.status === 'play';
        const rides = alive && this._ridingMover(s.player, i);
        const twinRides = alive && !!s.twin && this._ridingMover(s.twin, i);

        if (mx) {
            o.rx -= mx;
            o.x += mx;
            if (alive) {
                this._shove(i, o, s.player, mx, 0, rides);
                if (s.twin) this._shove(i, o, s.twin, mx, 0, twinRides);
            }
        }
        if (my) {
            o.ry -= my;
            o.y += my;
            if (s.status === 'play') {
                this._shove(i, o, s.player, 0, my, rides);
                if (s.twin) this._shove(i, o, s.twin, 0, my, twinRides);
            }
        }
    }

    /** The mover has just moved by (mx, my): takes one of the heroes along, or out of the way. */
    private _shove(i: number, o: ObjState, p: Player, mx: number, my: number, rides: boolean): void {
        const inside = this._groupHits(i, p.x, p.y, HERO_W, HERO_H);

        o.collidable = false;
        if (inside) {
            const sx = Math.sign(mx);
            const sy = Math.sign(my);

            for (let guard = 0; guard < 24 && this._groupHits(i, p.x, p.y, HERO_W, HERO_H); guard++) {
                if (!(sx ? this._heroMoveX(p, sx, null) : this._heroMoveY(p, sy, null))) {
                    this._die('crush', p);
                    break;
                }
            }
        } else if (rides) {
            if (mx) this._heroMoveX(p, mx, null);
            else this._heroMoveY(p, my, null);
        }
        o.collidable = true;
    }

    private _crumbles(): void {
        const marks = this.state.marks;

        for (let k = 0; k < this.level.crumbles; k++) {
            const before = marks[k];

            if (before < 0 || before >= 9) continue;
            marks[k] += STEP;
            if (before < CRUMBLE_SHAKE && marks[k] >= CRUMBLE_SHAKE) {
                const i = this.level.slotCells[k];

                this.events.push({ type: 'crumble', x: (i % this.level.cols) * TILE + 4, y: Math.floor(i / this.level.cols) * TILE + 4 });
            }
        }
    }

    // ----------------------------------------------------------------------------- the hero

    /** Moves the hero up to `amount` whole pixels sideways; false if something stopped him. */
    private _heroMoveX(p: Player, amount: number, onHit: (() => void) | null): boolean {
        const sign = Math.sign(amount);
        const hits: number[] = [];

        for (let n = Math.abs(amount); n > 0; n--) {
            if (this.solidAt(p.x + sign, p.y, null, hits, p.g)) {
                for (const i of hits) this._find(i, 'reveal');
                onHit?.();

                return false;
            }
            p.x += sign;
        }

        return true;
    }

    private _heroMoveY(p: Player, amount: number, onHit: (() => void) | null): boolean {
        const sign = Math.sign(amount);
        const hits: number[] = [];

        for (let n = Math.abs(amount); n > 0; n--) {
            if (this.solidAt(p.x, p.y + sign, sign === 1 ? p.y : null, hits, p.g)) {
                for (const i of hits) this._find(i, 'reveal');
                onHit?.();

                return false;
            }
            p.y += sign;
        }

        return true;
    }

    private _onGround(p: Player): boolean {
        return this.solidAt(p.x, p.y + p.g, p.g === 1 ? p.y : null, null, p.g);
    }

    private _feetCells(p: Player): number[] {
        const { cols, rows } = this.level;
        const y = p.g === 1 ? p.y + HERO_H : p.y - 1;
        const r = Math.floor(y / TILE);

        if (r < 0 || r >= rows) return [];

        const out: number[] = [];

        for (let c = Math.floor(p.x / TILE); c <= Math.floor((p.x + HERO_W - 1) / TILE); c++) out.push(r * cols + c);

        return out;
    }

    private _wind(p: Player): number {
        const s = this.state;
        let speed = 0;

        for (let i = 0; i < this.defs.length; i++) {
            const d = this.defs[i];

            if (d.kind !== 'wind' || !s.objs[i].on || (d.when && !s.objs[i].active)) continue;

            const [x0, y0, x1, y1] = rectPx(d.zone);

            if (!overlaps(p.x, p.y, HERO_W, HERO_H, x0, y0, x1 - x0, y1 - y0)) continue;
            speed += d.speed * windStrength(d.beat, s.t);
        }

        return speed;
    }

    /** What the belt under the feet does: the tile under his middle decides. */
    private _belt(p: Player, feet: readonly number[]): number {
        const { cells, cols, def } = this.level;
        const middle = Math.floor((p.x + HERO_W / 2) / TILE);
        const under = feet.find((i: number): boolean => i % cols === middle) ?? feet[0];
        const cell = cells[under];
        const way = cell === Cell.BeltRight ? 1 : cell === Cell.BeltLeft ? -1 : 0;

        return way * (def.beltsFlip && this.state.toggled ? -1 : 1) * BELT_SPEED;
    }

    private _player(p: Player, input: StepInput): void {
        const s = this.state;
        const { def, cells } = this.level;
        const g = p.g;
        const main = p === s.player;
        let h = input.h;

        if (s.inverted) h = -h as -1 | 0 | 1;
        // No brakes: once he has set off, he runs the way he faces.
        if (def.autoRun && h === 0 && s.moved) h = p.facing;
        if (input.jumpPressed) p.buffer = PHYS.jumpBuffer;
        else p.buffer = Math.max(0, p.buffer - STEP);

        const wasGrounded = p.grounded;

        p.grounded = this._onGround(p);
        if (p.grounded) {
            p.coyote = PHYS.coyote;
            p.air = 0;
            // Standing: nothing pulls him into the floor, so no speed builds up to fall off with.
            if (p.vy * g > 0) {
                p.vy = 0;
                p.ry = 0;
            }
        } else {
            p.coyote = Math.max(0, p.coyote - STEP);
            p.air += STEP;
        }

        const feet = p.grounded ? this._feetCells(p) : [];

        p.onIce = feet.some((i: number): boolean => cells[i] === Cell.Ice) || (p.grounded && this._onIceMover(p));
        p.belt = feet.length ? this._belt(p, feet) : 0;

        // Crumbling snow starts to go the moment it is stood on.
        for (const i of feet) {
            if (cells[i] === Cell.Crumble && s.marks[this.level.slots[i]] < 0) s.marks[this.level.slots[i]] = 0;
        }

        const accel = p.grounded ? (p.onIce ? PHYS.iceAccel : PHYS.runAccel) : PHYS.airAccel;
        const decel = p.grounded ? (p.onIce ? PHYS.iceDecel : PHYS.runDecel) : PHYS.airDecel;
        // Faster than he can run, off a belt or out of a portal: in the air that lasts a while.
        const flung = Math.abs(p.vx) > PHYS.runSpeed && !p.grounded;

        if (h !== 0) {
            const turning = p.vx !== 0 && Math.sign(p.vx) !== h;

            if (flung && !turning) p.vx = approach(p.vx, h * PHYS.runSpeed, 80 * STEP);
            else p.vx = approach(p.vx, h * PHYS.runSpeed, (turning && !p.onIce ? accel + decel * 0.6 : accel) * STEP);
            p.facing = h;
        } else p.vx = approach(p.vx, 0, (flung ? 140 : decel) * STEP);

        if (p.buffer > 0 && p.coyote > 0) {
            p.buffer = 0;
            p.coyote = 0;
            if (def.flipJump) this._turn(p, -g as 1 | -1);
            else {
                p.vy = -g * PHYS.jumpSpeed;
                p.vx += p.belt * 0.7;
                p.jumping = true;
                p.grounded = false;
                if (main) this.events.push({ type: 'jump', x: p.x + HERO_W / 2, y: g === 1 ? p.y + HERO_H : p.y });
            }
            p.belt = 0;
            if (def.jumpToggle && main) {
                this._toggle(p.x, p.y);
                if (s.status !== 'play') return;
            }
        }

        const down = p.g;
        const rising = p.vy * down < 0;
        let gravity: number = PHYS.gravityDown;

        if (rising && p.jumping) gravity = input.jump ? PHYS.gravityUp : PHYS.gravityCut;
        if (input.jump && p.jumping && Math.abs(p.vy) < PHYS.apexBand) gravity *= PHYS.apexScale;
        p.vy += down * gravity * STEP;
        if (p.vy * down > PHYS.maxFall) p.vy = down * PHYS.maxFall;

        p.rx += (p.vx + this._wind(p) + p.belt) * STEP;

        const mx = Math.round(p.rx);

        p.rx -= mx;
        if (mx) {
            this._heroMoveX(p, mx, (): void => {
                if (Math.sign(p.vx) === Math.sign(mx)) p.vx = 0;
                p.rx = 0;
            });
        }

        const fall = p.vy * down;

        p.ry += p.vy * STEP;

        const my = Math.round(p.ry);

        p.ry -= my;
        if (my) {
            this._heroMoveY(p, my, (): void => {
                const landed = Math.sign(my) === down;

                if (main && landed && fall > 70) {
                    this.events.push({ type: 'land', x: p.x + HERO_W / 2, y: down === 1 ? p.y + HERO_H : p.y, power: fall });
                } else if (main && !landed) this.events.push({ type: 'bump', x: p.x + HERO_W / 2, y: down === 1 ? p.y : p.y + HERO_H });
                p.jumping = false;
                p.vy = 0;
                p.ry = 0;
            });
        }
        p.grounded = p.vy * down >= 0 && this._onGround(p);
        if (!wasGrounded && p.grounded) p.air = 0;
        this._springs(p);
        if (main) this._portals(p);
    }

    private _onIceMover(p: Player): boolean {
        return this.level.solids.some((i: number): boolean => {
            const d = this.level.objects[i];

            return d.kind === 'mover' && d.look === 'ice' && this._ridingMover(p, i);
        });
    }

    private _springs(p: Player): void {
        if (p.vy * p.g < 0) return;

        const { cells, cols, rows } = this.level;
        const c0 = Math.floor(p.x / TILE);
        const c1 = Math.floor((p.x + HERO_W - 1) / TILE);
        const r0 = Math.max(0, Math.floor(p.y / TILE));
        const r1 = Math.min(rows - 1, Math.floor((p.y + HERO_H - 1) / TILE));

        for (let r = r0; r <= r1; r++) {
            for (let c = c0; c <= c1; c++) {
                if (cells[r * cols + c] !== Cell.Spring) continue;
                if (!overlaps(p.x, p.y, HERO_W, HERO_H, c * TILE + 1, r * TILE + 4, 6, 4)) continue;
                p.vy = -p.g * PHYS.springSpeed;
                p.jumping = false;
                p.grounded = false;
                p.coyote = 0;
                this.events.push({ type: 'spring', x: c * TILE + 4, y: r * TILE + 6 });

                return;
            }
        }
    }

    // ----------------------------------------------------------------------------- portals

    /** The end of a portal that the box touches, as object * 2 + end, or -1. */
    private _doorAt(x: number, y: number, w: number, h: number): number {
        const doors = this.level.doors;

        for (let i = 0; i < doors.length; i++) {
            const pair = doors[i];

            if (!pair || !this.state.objs[i].active || !this.state.objs[i].on) continue;
            for (let end = 0; end < 2; end++) {
                const d = pair[end];

                if (overlaps(x, y, w, h, d.x, d.y, d.w, d.h)) return i * 2 + end;
            }
        }

        return -1;
    }

    private _portals(p: Player): void {
        const at = this._doorAt(p.x, p.y, HERO_W, HERO_H);

        if (at < 0 || at === p.door) {
            p.door = at;

            return;
        }

        const pair = this.level.doors[at >> 1] as readonly [Door, Door];
        const from = pair[at & 1];
        const to = pair[1 - (at & 1)];
        const flatIn = from.dir === 'up' || from.dir === 'down';
        const above = flatIn ? 0 : Math.max(0, Math.min(TILE, from.base - (p.y + HERO_H)));
        const fromX = p.x + HERO_W / 2;
        const fromY = p.y + HERO_H / 2;

        p.x = Math.round(to.cx - HERO_W / 2);
        p.y = to.dir === 'down' ? to.base : to.base - HERO_H - (to.dir === 'up' ? 0 : above);
        p.rx = 0;
        p.ry = 0;
        p.door = at ^ 1;
        if (to.dir) {
            const speed = Math.max(130, Math.hypot(p.vx, p.vy));
            const [dx, dy] = DIRS[to.dir];

            p.vx = dx ? dx * speed : p.vx * 0.4;
            p.vy = dy ? dy * speed : 0;
            p.jumping = false;
            p.grounded = false;
            p.coyote = 0;
            if (dx) p.facing = dx as 1 | -1;
        }
        this.events.push({ type: 'portal', x: fromX, y: fromY, toX: p.x + HERO_W / 2, toY: p.y + HERO_H / 2 });
    }

    // ----------------------------------------------------------------------------- what flies

    private _throw(input: StepInput): void {
        const s = this.state;
        const p = s.player;

        s.regrow = Math.max(0, s.regrow - STEP);
        if (!this.level.def.throws || !input.throwPressed || s.regrow > 0) return;
        s.regrow = THROW.regrow;
        s.moved = true;
        s.ball = {
            x: p.x + HERO_W / 2 + p.facing * 2,
            y: p.g === 1 ? p.y + 1 : p.y + HERO_H - 1,
            vx: p.facing * THROW.vx + p.vx * 0.35,
            vy: -p.g * THROW.vy,
            g: p.g,
            age: 0,
            door: -1,
        };
        this.events.push({ type: 'throw', x: s.ball.x, y: s.ball.y });
    }

    private _flying(): void {
        const s = this.state;
        const b = s.ball;

        if (b) {
            b.age += STEP;
            b.vy += b.g * THROW.gravity * STEP;
            b.x += b.vx * STEP;
            b.y += b.vy * STEP;
            this._ballMeets(b);
        }
        for (let k = s.shots.length - 1; k >= 0; k--) {
            const q = s.shots[k];

            q.age += STEP;
            q.x += q.vx * STEP;
            q.y += q.vy * STEP;
            if (q.x < -16 || q.x > this.level.w + 16 || q.y < -60 || q.y > this.level.h + 16 || q.age > 8) s.shots.splice(k, 1);
            else if (q.age > 0.08 && this._pointHit(q.x + Math.sign(q.vx) * 3, q.y + Math.sign(q.vy) * 3, false) !== -1) {
                s.shots.splice(k, 1);
                this.events.push({ type: 'shatter', x: q.x, y: q.y });
            } else if (s.ball && Math.hypot(s.ball.x - q.x, s.ball.y - q.y) < 5) {
                s.shots.splice(k, 1);
                this.events.push({ type: 'shatter', x: q.x, y: q.y });
                this._splat(s.ball);
            }
        }
    }

    private _splat(b: Ball): void {
        this.state.ball = null;
        this.events.push({ type: 'splat', x: b.x, y: b.y });
    }

    private _ballMeets(b: Ball): void {
        const s = this.state;
        const { level } = this;

        if (b.x < -8 || b.x > level.w + 8 || b.y > level.h + 8 || b.y < -120) {
            s.ball = null;

            return;
        }

        const door = this._doorAt(b.x - 2, b.y - 2, 4, 4);

        if (door >= 0 && door !== b.door) {
            const pair = level.doors[door >> 1] as readonly [Door, Door];
            const from = pair[door & 1];
            const to = pair[1 - (door & 1)];
            const [dx, dy] = to.dir ? DIRS[to.dir] : [0, 0];
            const speed = Math.max(130, Math.hypot(b.vx, b.vy));
            const flat = from.dir === 'up' || from.dir === 'down' || to.dir === 'up' || to.dir === 'down';

            b.x = to.cx;
            b.y = flat ? to.base + (to.dir === 'down' ? 3 : -4) : to.base + (b.y - from.base);
            if (to.dir) {
                b.vx = dx * speed;
                b.vy = dy ? dy * speed : Math.min(b.vy, 0);
            }
            b.door = door ^ 1;
            this.events.push({ type: 'portal', x: from.cx, y: from.base - 6, toX: b.x, toY: b.y });
        } else b.door = door;

        for (let k = 0; k < level.bells.length; k++) {
            const [c, r] = level.bells[k];

            if (!overlaps(b.x - 2, b.y - 2, 4, 4, c * TILE, r * TILE, TILE, TILE)) continue;
            this._splat(b);
            if (s.t - s.bellAt[k] < 0.2) return;
            s.bellAt[k] = s.t;
            this.events.push({ type: 'bell', x: c * TILE + 4, y: r * TILE + 4 });
            if (s.status === 'play') this._toggle(c * TILE + 4, r * TILE + 4);

            return;
        }
        for (let i = 0; i < level.objects.length; i++) {
            const d = level.objects[i];

            if (d.kind !== 'cannon' || !s.objs[i].on) continue;
            if (!overlaps(b.x - 2, b.y - 2, 4, 4, d.at[0] * TILE - 1, d.at[1] * TILE - 1, TILE + 2, TILE + 2)) continue;
            s.objs[i].wait = s.t + JAM_TIME;
            this.events.push({ type: 'jam', x: d.at[0] * TILE + 4, y: d.at[1] * TILE + 4 });
            this._splat(b);

            return;
        }
        for (let k = 0; k < level.biters.length; k++) {
            const [c, r] = level.biters[k];
            const [bx, by, bw, bh] = snowmanBox(c * TILE + TILE / 2, (r + 1) * TILE);

            if (!overlaps(b.x - 2, b.y - 2, 4, 4, bx, by, bw, bh)) continue;
            s.stunUntil[k] = s.t + STUN_TIME;
            this.events.push({ type: 'stun', x: bx + bw / 2, y: by });
            this._splat(b);

            return;
        }
        if (s.goal && s.goal.hop >= 1) {
            const [bx, by, bw, bh] = snowmanBox(s.goal.x, s.goal.y);

            if (overlaps(b.x - 2, b.y - 2, 4, 4, bx + 1, by, bw - 2, bh)) {
                this.events.push({ type: 'bonk', x: s.goal.x, y: by });
                if (s.status === 'play') s.say = { text: 'HEY!', until: s.t + 1.2 };
                this._splat(b);

                return;
            }
        }

        const hit = this._pointHit(b.x, b.y, true);

        if (hit === -1) return;
        if (hit >= 0) {
            const d = level.objects[hit];

            if ('group' in d && !s.hit.includes(d.group)) s.hit += d.group;
        }
        this._splat(b);
    }

    // ----------------------------------------------------------------------------- the echo

    private _echo(): void {
        const s = this.state;
        const n = this.level.echoSteps;

        if (!n || !s.trail || !s.moved) return;

        const p = s.player;
        const k = (s.trailN % n) * 3;
        const flags = (p.facing === 1 ? 1 : 0) | (p.g === -1 ? 2 : 0) | (p.grounded ? 4 : 0);

        if (s.trailN >= n) {
            if (!s.echo) this.events.push({ type: 'echo', x: s.trail[k] + HERO_W / 2, y: s.trail[k + 1] + HERO_H / 2 });
            s.echo = { x: s.trail[k], y: s.trail[k + 1], flags: s.trail[k + 2] };
        }
        s.trail[k] = p.x;
        s.trail[k + 1] = p.y;
        s.trail[k + 2] = flags;
        s.trailN++;
    }

    // ----------------------------------------------------------------------------- dying, winning

    private _die(cause: DeathCause, p: Player): void {
        const s = this.state;

        if (s.status !== 'play') return;
        s.status = 'dead';
        s.cause = p === s.twin ? 'twin' : cause;
        this.events.push({ type: 'death', x: p.x + HERO_W / 2, y: p.y + HERO_H / 2, cause: s.cause });
    }

    private _circle(p: Player, x: number, y: number, r: number): boolean {
        const nx = Math.max(p.x, Math.min(x, p.x + HERO_W));
        const ny = Math.max(p.y, Math.min(y, p.y + HERO_H));

        return Math.hypot(x - nx, y - ny) < r;
    }

    private _hazards(p: Player): void {
        const s = this.state;
        const { cells, cols, rows } = this.level;

        if (s.status !== 'play') return;
        if ((p.g === 1 && p.y > this.level.h + 6) || (p.g === -1 && p.y + HERO_H < -6)) {
            this._die('fall', p);

            return;
        }

        // Spikes of the map, and fake rock that gives itself away when walked through.
        const c0 = Math.max(0, Math.floor(p.x / TILE));
        const c1 = Math.min(cols - 1, Math.floor((p.x + HERO_W - 1) / TILE));
        const r0 = Math.max(0, Math.floor(p.y / TILE));
        const r1 = Math.min(rows - 1, Math.floor((p.y + HERO_H - 1) / TILE));

        for (let r = r0; r <= r1; r++) {
            for (let c = c0; c <= c1; c++) {
                const i = r * cols + c;
                const cell = cells[i] as Cell;

                if (cell === Cell.Fake) this._find(i, 'fake');
                if (cell < Cell.SpikeUp || cell > Cell.SpikeRight) continue;

                const [bx, by, bw, bh] = spikeBox(cell, c, r);

                if (overlaps(p.x, p.y, HERO_W, HERO_H, bx, by, bw, bh)) {
                    this._die('spike', p);

                    return;
                }
            }
        }

        for (let i = 0; i < this.defs.length; i++) {
            const d = this.defs[i];
            const o = s.objs[i];

            if (!o.on) continue;
            if (d.kind === 'spikes') {
                if (o.out <= 0.6) continue;

                const cell = SPIKE_CELL[d.dir ?? 'up'];

                for (const [c, r] of this.level.tiles[i]) {
                    const [bx, by, bw, bh] = spikeBox(cell, c, r);

                    if (overlaps(p.x, p.y, HERO_W, HERO_H, bx, by, bw, bh)) {
                        this._die('spike', p);

                        return;
                    }
                }
            } else if (!o.active) continue;
            else if (d.kind === 'saw') {
                const [x, y] = sawAt(d, this.since(i));

                if (this._circle(p, x, y, (d.radius ?? SAW_RADIUS) - 1)) {
                    this._die('saw', p);

                    return;
                }
            } else if (d.kind === 'chaser') {
                const ball = chaserBall(d, o.x, s.t - o.activeAt);

                if (this._circle(p, ball.x, ball.y, ball.r - 2)) {
                    this._die('ball', p);

                    return;
                }
            } else if (d.kind === 'rise') {
                if (p.y + HERO_H > this.riseAt(i) + 3) {
                    this._die('snow', p);

                    return;
                }
            } else if (d.kind === 'wall') {
                if (p.x + 2 < o.x) {
                    this._die('snow', p);

                    return;
                }
            }
        }

        for (const q of s.shots) {
            if (overlaps(p.x, p.y, HERO_W, HERO_H, q.x - 2, q.y - 2, 4, 4)) {
                this._die('shot', p);

                return;
            }
        }
        for (let k = 0; k < this.level.biters.length; k++) {
            if (s.t < s.stunUntil[k]) continue;

            const [c, r] = this.level.biters[k];
            const [bx, by, bw, bh] = snowmanBox(c * TILE + TILE / 2, (r + 1) * TILE);

            if (overlaps(p.x, p.y, HERO_W, HERO_H, bx + 2, by + 6, bw - 4, bh - 6)) {
                this._die('bite', p);

                return;
            }
        }
        if (s.echo && s.trailN > this.level.echoSteps + ECHO_FADE && overlaps(p.x + 1, p.y + 1, 4, 6, s.echo.x + 1, s.echo.y + 1, 4, 6)) {
            this._die('echo', p);
        }
    }

    private _pickups(): void {
        const s = this.state;
        const p = s.player;
        const { flake, levers, lanterns } = this.level;

        if (flake && !s.flakeGot) {
            const takes = (q: Player | null): boolean =>
                !!q && overlaps(q.x, q.y, HERO_W, HERO_H, flake[0] * TILE + 1, flake[1] * TILE + 1, 6, 6);

            if (takes(p) || takes(s.twin)) {
                s.flakeGot = true;
                this.events.push({ type: 'flake', x: flake[0] * TILE + 4, y: flake[1] * TILE + 4 });
            }
        }
        for (let k = 0; k < levers.length; k++) {
            const [c, r] = levers[k];
            const inside = overlaps(p.x, p.y, HERO_W, HERO_H, c * TILE + 1, r * TILE + 1, TILE - 2, TILE - 1);

            if (inside && !s.leverIn[k]) {
                this.events.push({ type: 'lever', x: c * TILE + 4, y: r * TILE + 4 });
                this._toggle(c * TILE + 4, r * TILE + 4);
            }
            s.leverIn[k] = inside;
        }
        if (s.status !== 'play') return;
        for (let k = 0; k < lanterns.length; k++) {
            const { c, r, g } = lanterns[k];

            if (s.lit & (1 << k) || !overlaps(p.x, p.y, HERO_W, HERO_H, c * TILE, (g === 1 ? r - 1 : r) * TILE, TILE, TILE * 2)) continue;
            s.lit |= 1 << k;
            s.checkpoint = {
                lantern: k,
                clock: this.clock,
                lit: s.lit,
                toggled: s.toggled,
                flakeGot: s.flakeGot,
                inverted: s.inverted,
                mirrored: s.mirrored,
                goal: s.goal ? [s.goal.toX, s.goal.toY] : null,
                fired: s.objs.map((o: ObjState): boolean => o.active),
            };
            this.events.push({ type: 'lantern', x: c * TILE + 4, y: r * TILE + (g === 1 ? 0 : TILE), lantern: k });
        }

        const g = s.goal;

        if (!g || g.hop < 1) return;

        const [bx, by, bw, bh] = snowmanBox(g.x, g.y);

        if (overlaps(p.x, p.y, HERO_W, HERO_H, bx + 1, by + 4, bw - 2, bh - 4)) {
            s.status = 'won';
            this.events.push({ type: 'win', x: g.x, y: g.y });
        }
    }
}
