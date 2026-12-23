import {
    COLS,
    CRUMBLE_SHAKE,
    HERO_H,
    HERO_W,
    MAP_H,
    MAP_W,
    PHYS,
    ROWS,
    SPIKE_RISE,
    STEP,
    TILE,
} from './consts';
import type { LevelDef, ObjectDef, PathStep, Rect, Trigger } from './defs';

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
}

export type DeathCause = 'spike' | 'crush' | 'fall' | 'ball' | 'snow' | 'bite';

export type SimEvent =
    | { readonly type: 'jump' | 'land' | 'bump' | 'spring' | 'step'; readonly x: number; readonly y: number; readonly power?: number }
    | { readonly type: 'death'; readonly x: number; readonly y: number; readonly cause: DeathCause }
    | { readonly type: 'win' | 'flake' | 'reveal' | 'fake'; readonly x: number; readonly y: number }
    | { readonly type: 'crumble' | 'spikes' | 'mover' | 'flee' | 'chaser' | 'rise'; readonly x: number; readonly y: number }
    | { readonly type: 'flip' | 'invert' | 'mirror'; readonly x: number; readonly y: number; readonly on: boolean }
    | { readonly type: 'fakeclear' | 'say'; readonly x: number; readonly y: number; readonly text?: string };

export interface StepInput {
    readonly h: -1 | 0 | 1;
    readonly jump: boolean;
    readonly jumpPressed: boolean;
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
    /** Seconds in the air, for the drawing. */
    air: number;
}

/** Everything about an object that changes during an attempt. */
export interface ObjState {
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
    /** Spikes: 0 in the ground, 1 out. */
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

export interface WorldState {
    t: number;
    status: 'play' | 'dead' | 'won';
    cause: DeathCause | null;
    player: Player;
    objs: ObjState[];
    /** Per cell: -1 untouched, else seconds since the hero first stood on it. */
    crumble: Float32Array;
    revealed: Uint8Array;
    goal: Goal | null;
    flakeGot: boolean;
    inverted: boolean;
    mirrored: boolean;
    say: { text: string; until: number } | null;
    deathsHere: number;
}

/** A level turned into what the simulation reads; never changes. */
export interface Compiled {
    readonly index: number;
    readonly def: LevelDef;
    readonly cells: Uint8Array;
    readonly groups: ReadonlyMap<string, readonly (readonly [number, number])[]>;
    readonly start: readonly [number, number];
    readonly goal: readonly [number, number] | null;
    readonly biters: readonly (readonly [number, number])[];
    readonly flake: readonly [number, number] | null;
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
};

export function compile(def: LevelDef, index: number): Compiled {
    if (def.map.length !== ROWS) throw new Error(`${def.name}: ${def.map.length} rows, not ${ROWS}`);

    const cells = new Uint8Array(COLS * ROWS);
    const groups = new Map<string, [number, number][]>();
    const biters: [number, number][] = [];
    let start: [number, number] | null = null;
    let goal: [number, number] | null = null;
    let flake: [number, number] | null = null;

    def.map.forEach((row: string, r: number): void => {
        if (row.length !== COLS) throw new Error(`${def.name}: row ${r} has ${row.length} columns`);
        for (let c = 0; c < COLS; c++) {
            const ch = row[c];

            if (ch === 'S') start = [c, r];
            else if (ch === 'G') goal = [c, r];
            else if (ch === 'F') biters.push([c, r]);
            else if (ch === '*') flake = [c, r];
            else if (ch >= 'a' && ch <= 'z' && ch !== 'v') {
                const list = groups.get(ch) ?? [];

                list.push([c, r]);
                groups.set(ch, list);
            } else cells[r * COLS + c] = CELL_OF[ch] ?? Cell.Empty;
        }
    });
    if (!start) throw new Error(`${def.name}: no start`);

    return { index, def, cells, groups, start, goal, biters, flake };
}

function rectPx(r: Rect): [number, number, number, number] {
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

    public static create(level: Compiled, deathsHere: number): World {
        const [sc, sr] = level.start;
        const objs: ObjState[] = (level.def.objects ?? []).map(
            (): ObjState => ({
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
        const goal: Goal | null = level.goal
            ? (() => {
                  const x = level.goal[0] * TILE + TILE / 2;
                  const y = (level.goal[1] + 1) * TILE;

                  return { x, y, fromX: x, fromY: y, toX: x, toY: y, hop: 1 };
              })()
            : null;
        const world = new World(level, {
            t: 0,
            status: 'play',
            cause: null,
            player: {
                x: sc * TILE + (TILE - HERO_W) / 2,
                y: (sr + 1) * TILE - HERO_H,
                rx: 0,
                ry: 0,
                vx: 0,
                vy: 0,
                g: 1,
                grounded: true,
                coyote: 0,
                buffer: 0,
                jumping: false,
                facing: 1,
                onIce: false,
                air: 0,
            },
            objs,
            crumble: new Float32Array(COLS * ROWS).fill(-1),
            revealed: new Uint8Array(COLS * ROWS),
            goal,
            flakeGot: false,
            inverted: false,
            mirrored: false,
            say: null,
            deathsHere,
        });

        world._triggers();

        return world;
    }

    public clone(): World {
        return new World(this.level, structuredClone(this.state));
    }

    public get defs(): readonly ObjectDef[] {
        return this.level.def.objects ?? [];
    }

    /** Whether the object is part of this attempt at all (some only show up after deaths). */
    public exists(index: number): boolean {
        const def = this.defs[index];
        const deaths = this.state.deathsHere;

        return (def.minDeaths === undefined || deaths >= def.minDeaths) && (def.maxDeaths === undefined || deaths < def.maxDeaths);
    }

    public step(input: StepInput): void {
        const s = this.state;

        s.t += STEP;
        if (s.status !== 'play') {
            this._crumbles();

            return;
        }
        this._triggers();
        this._objects();
        this._crumbles();
        this._player(input);
        if (s.status !== 'play') return;
        this._hazards();
        if (s.status !== 'play') return;
        this._pickups();
        if (s.say && s.t > s.say.until) s.say = null;
    }

    // ----------------------------------------------------------------------------- collision

    /** Is anything solid under the box at (x, y)? `fromY` lets thin ledges hold a box falling onto them. */
    public solidAt(x: number, y: number, fromY: number | null = null, hits: number[] | null = null): boolean {
        if (x < 0 || x + HERO_W > MAP_W) return true;

        const s = this.state;
        const c0 = Math.floor(x / TILE);
        const c1 = Math.floor((x + HERO_W - 1) / TILE);
        const r0 = Math.max(0, Math.floor(y / TILE));
        const r1 = Math.min(ROWS - 1, Math.floor((y + HERO_H - 1) / TILE));
        let solid = false;

        for (let r = r0; r <= r1; r++) {
            for (let c = c0; c <= c1; c++) {
                const i = r * COLS + c;
                const cell = this.level.cells[i] as Cell;

                if (cell === Cell.Rock || cell === Cell.Ice || cell === Cell.Hidden) {
                    solid = true;
                    if (cell === Cell.Hidden && hits) hits.push(i);
                } else if (cell === Cell.Crumble) {
                    if (s.crumble[i] < CRUMBLE_SHAKE) solid = true;
                } else if (cell === Cell.Ledge && fromY !== null && this.state.player.g === 1) {
                    // A ledge only holds what comes down onto it from above.
                    if (fromY + HERO_H <= r * TILE && y + HERO_H > r * TILE) solid = true;
                }
            }
        }
        if (solid) return true;

        return this._moverAt(x, y) >= 0 || this._blockAt(x, y);
    }

    /** Index of a solid mover under the box, or -1. */
    private _moverAt(x: number, y: number, only = -1): number {
        const defs = this.defs;

        for (let i = 0; i < defs.length; i++) {
            const d = defs[i];

            if (d.kind !== 'mover' || (only >= 0 && i !== only)) continue;

            const o = this.state.objs[i];

            if (!o.collidable || !this.exists(i)) continue;
            for (const [c, r] of this.level.groups.get(d.group) ?? []) {
                if (overlaps(x, y, HERO_W, HERO_H, c * TILE + o.x, r * TILE + o.y, TILE, TILE)) return i;
            }
        }

        return -1;
    }

    private _blockAt(x: number, y: number): boolean {
        const defs = this.defs;

        for (let i = 0; i < defs.length; i++) {
            const d = defs[i];

            if (d.kind !== 'block' || !this.state.objs[i].active || !this.exists(i)) continue;
            for (const [c, r] of this.level.groups.get(d.group) ?? []) {
                if (overlaps(x, y, HERO_W, HERO_H, c * TILE, r * TILE, TILE, TILE)) return true;
            }
        }

        return false;
    }

    private _ridingMover(index: number): boolean {
        const p = this.state.player;

        return this._moverAt(p.x, p.y + p.g, index) === index;
    }

    // ----------------------------------------------------------------------------- triggers

    private _fired(id: string): ObjState | null {
        const defs = this.defs;

        for (let i = 0; i < defs.length; i++) {
            if (defs[i].id === id && this.state.objs[i].fired && this.exists(i)) return this.state.objs[i];
        }

        return null;
    }

    private _standingOn(group: string): boolean {
        const p = this.state.player;

        if (!p.grounded) return false;
        for (let i = 0; i < this.defs.length; i++) {
            const d = this.defs[i];

            if (d.kind === 'mover' && d.group === group && this._ridingMover(i)) return true;
        }

        const tiles = this.level.groups.get(group) ?? [];
        const y = p.g === 1 ? p.y + HERO_H : p.y - 1;

        return tiles.some(([c, r]) => overlaps(p.x, y, HERO_W, 1, c * TILE, r * TILE, TILE, TILE));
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

        const other = this._fired(when.after);

        return !!other && s.t >= other.firedAt + (when.wait ?? 0);
    }

    private _triggers(): void {
        const s = this.state;
        const defs = this.defs;

        for (let i = 0; i < defs.length; i++) {
            if (!this.exists(i)) continue;

            const d = defs[i];
            const o = s.objs[i];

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
                if (s.t > 0.05) this.events.push({ type: 'mover', x: at[0], y: at[1] });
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
                if (p.g !== d.dir) {
                    p.g = d.dir;
                    p.vy = d.dir * 30;
                    p.jumping = false;
                    p.grounded = false;
                    this.events.push({ type: 'flip', x: p.x, y: p.y, on: d.dir === -1 });
                }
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
                this.events.push({ type: 'chaser', x: 0, y: d.row * TILE });
                break;
            case 'rise':
                this.events.push({ type: 'rise', x: MAP_W / 2, y: MAP_H });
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

    /** Roughly where an object is, for sounds and sparks. */
    private _objCentre(i: number): [number, number] {
        const d = this.defs[i];
        const o = this.state.objs[i];

        if ('group' in d) {
            const tiles = this.level.groups.get(d.group) ?? [];

            if (tiles.length) {
                let sx = 0;
                let sy = 0;

                for (const [c, r] of tiles) {
                    sx += c * TILE + TILE / 2;
                    sy += r * TILE + TILE / 2;
                }

                return [sx / tiles.length + o.x, sy / tiles.length + o.y];
            }
        }

        return [this.state.player.x, this.state.player.y];
    }

    // ----------------------------------------------------------------------------- objects

    private _objects(): void {
        const s = this.state;
        const defs = this.defs;

        for (let i = 0; i < defs.length; i++) {
            const d = defs[i];
            const o = s.objs[i];

            if (!this.exists(i)) continue;
            if (d.kind === 'spikes') this._spikes(d, o);
            if (!o.active) continue;
            if (d.kind === 'mover') this._mover(i, d, o);
        }

        const g = s.goal;

        if (g && g.hop < 1) {
            g.hop = Math.min(1, g.hop + STEP / 0.42);

            const e = g.hop;

            g.x = g.fromX + (g.toX - g.fromX) * e;
            g.y = g.fromY + (g.toY - g.fromY) * e - Math.sin(Math.PI * e) * (14 + Math.abs(g.toX - g.fromX) * 0.12);
            if (g.hop >= 1) {
                g.x = g.toX;
                g.y = g.toY;
            }
        }
    }

    private _spikes(d: Extract<ObjectDef, { kind: 'spikes' }>, o: ObjState): void {
        const s = this.state;

        if (d.beat) {
            const [on, off, phase] = d.beat;
            const cycle = (s.t + phase) % (on + off);
            const want = o.active || !d.when ? (cycle < on ? 1 : 0) : 0;
            const before = o.out;

            o.out = approach(o.out, want, STEP / SPIKE_RISE);
            if (before === 0 && o.out > 0) this.events.push({ type: 'spikes', ...this._spikeSpot(d) });

            return;
        }

        let want = o.active ? 1 : 0;

        if (o.active && d.retract !== undefined && s.t > o.activeAt + d.retract) want = 0;
        o.out = approach(o.out, want, STEP / SPIKE_RISE);
    }

    private _spikeSpot(d: { group: string }): { x: number; y: number } {
        const tiles = this.level.groups.get(d.group) ?? [];
        const [c, r] = tiles[0] ?? [0, 0];

        return { x: c * TILE + 4, y: r * TILE + 4 };
    }

    private _mover(i: number, d: Extract<ObjectDef, { kind: 'mover' }>, o: ObjState): void {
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

    private _nextSegment(d: Extract<ObjectDef, { kind: 'mover' }>, o: ObjState): void {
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
        }
    }

    /**
     * Moves a mover by whole pixels, pushing the hero out of its way and carrying him when he
     * stands on it. Pushed into something else, he is crushed.
     */
    private _moveSolid(i: number, o: ObjState, dx: number, dy: number): void {
        const s = this.state;
        const p = s.player;

        o.rx += dx;
        o.ry += dy;

        const mx = Math.round(o.rx);
        const my = Math.round(o.ry);

        if (!mx && !my) return;

        const alive = s.status === 'play';
        const riding = alive && this._ridingMover(i);

        o.collidable = false;
        if (mx) {
            o.rx -= mx;
            o.x += mx;
            if (alive) {
                o.collidable = true;

                const inside = this._moverAt(p.x, p.y, i) === i;

                o.collidable = false;
                if (inside) this._push(i, o, Math.sign(mx), 0);
                else if (riding) this._heroMoveX(mx, null);
            }
        }
        if (my && s.status === 'play') {
            o.ry -= my;
            o.y += my;
            o.collidable = true;

            const inside = this._moverAt(p.x, p.y, i) === i;

            o.collidable = false;
            if (inside) this._push(i, o, 0, Math.sign(my));
            else if (riding) this._heroMoveY(my, null);
        } else if (my) {
            o.ry -= my;
            o.y += my;
        }
        o.collidable = true;
    }

    private _push(i: number, o: ObjState, sx: number, sy: number): void {
        const p = this.state.player;

        for (let guard = 0; guard < 24; guard++) {
            o.collidable = true;

            const inside = this._moverAt(p.x, p.y, i) === i;

            o.collidable = false;
            if (!inside) return;

            const moved = sx ? this._heroMoveX(sx, () => {}) : this._heroMoveY(sy, () => {});

            if (!moved) {
                this._die('crush');

                return;
            }
        }
    }

    private _crumbles(): void {
        const c = this.state.crumble;

        for (let i = 0; i < c.length; i++) {
            if (c[i] >= 0 && c[i] < 9) {
                const before = c[i];

                c[i] += STEP;
                if (before < CRUMBLE_SHAKE && c[i] >= CRUMBLE_SHAKE) {
                    this.events.push({ type: 'crumble', x: (i % COLS) * TILE + 4, y: Math.floor(i / COLS) * TILE + 4 });
                }
            }
        }
    }

    // ----------------------------------------------------------------------------- the hero

    /** Moves the hero up to `amount` whole pixels sideways; false if something stopped him. */
    private _heroMoveX(amount: number, onHit: (() => void) | null): boolean {
        const p = this.state.player;
        const sign = Math.sign(amount);
        const hits: number[] = [];

        for (let n = Math.abs(amount); n > 0; n--) {
            if (this.solidAt(p.x + sign, p.y, null, hits)) {
                this._reveal(hits);
                onHit?.();

                return false;
            }
            p.x += sign;
        }

        return true;
    }

    private _heroMoveY(amount: number, onHit: (() => void) | null): boolean {
        const p = this.state.player;
        const sign = Math.sign(amount);
        const hits: number[] = [];

        for (let n = Math.abs(amount); n > 0; n--) {
            if (this.solidAt(p.x, p.y + sign, sign === 1 ? p.y : null, hits)) {
                this._reveal(hits);
                onHit?.();

                return false;
            }
            p.y += sign;
        }

        return true;
    }

    private _reveal(hits: number[]): void {
        for (const i of hits) {
            if (!this.state.revealed[i]) {
                this.state.revealed[i] = 1;
                this.events.push({ type: 'reveal', x: (i % COLS) * TILE + 4, y: Math.floor(i / COLS) * TILE + 4 });
            }
        }
        hits.length = 0;
    }

    private _onGround(): boolean {
        const p = this.state.player;

        return this.solidAt(p.x, p.y + p.g, p.g === 1 ? p.y : null);
    }

    private _feetCells(): number[] {
        const p = this.state.player;
        const y = p.g === 1 ? p.y + HERO_H : p.y - 1;
        const r = Math.floor(y / TILE);

        if (r < 0 || r >= ROWS) return [];

        const out: number[] = [];

        for (let c = Math.floor(p.x / TILE); c <= Math.floor((p.x + HERO_W - 1) / TILE); c++) out.push(r * COLS + c);

        return out;
    }

    private _wind(): number {
        const s = this.state;
        const p = s.player;
        let speed = 0;

        this.defs.forEach((d: ObjectDef, i: number): void => {
            if (d.kind !== 'wind' || !this.exists(i)) return;
            if (d.when && !s.objs[i].active) return;

            const [x0, y0, x1, y1] = rectPx(d.zone);

            if (!overlaps(p.x, p.y, HERO_W, HERO_H, x0, y0, x1 - x0, y1 - y0)) return;
            speed += d.speed * windStrength(d.beat, s.t);
        });

        return speed;
    }

    private _player(input: StepInput): void {
        const s = this.state;
        const p = s.player;
        const g = p.g;
        let h = input.h;

        if (s.inverted) h = -h as -1 | 0 | 1;
        if (input.jumpPressed) p.buffer = PHYS.jumpBuffer;
        else p.buffer = Math.max(0, p.buffer - STEP);

        const wasGrounded = p.grounded;

        p.grounded = this._onGround();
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

        const feet = p.grounded ? this._feetCells() : [];

        p.onIce = feet.some((i: number): boolean => this.level.cells[i] === Cell.Ice) || (p.grounded && this._onIceMover());

        // Crumbling snow starts to go the moment it is stood on.
        for (const i of feet) {
            if (this.level.cells[i] === Cell.Crumble && s.crumble[i] < 0) s.crumble[i] = 0;
        }

        const accel = p.grounded ? (p.onIce ? PHYS.iceAccel : PHYS.runAccel) : PHYS.airAccel;
        const decel = p.grounded ? (p.onIce ? PHYS.iceDecel : PHYS.runDecel) : PHYS.airDecel;

        if (h !== 0) {
            const turning = p.vx !== 0 && Math.sign(p.vx) !== h;

            p.vx = approach(p.vx, h * PHYS.runSpeed, (turning && !p.onIce ? accel + decel * 0.6 : accel) * STEP);
            p.facing = h;
        } else p.vx = approach(p.vx, 0, decel * STEP);

        if (p.buffer > 0 && p.coyote > 0) {
            p.vy = -g * PHYS.jumpSpeed;
            p.buffer = 0;
            p.coyote = 0;
            p.jumping = true;
            p.grounded = false;
            this.events.push({ type: 'jump', x: p.x + HERO_W / 2, y: g === 1 ? p.y + HERO_H : p.y });
        }

        const rising = p.vy * g < 0;
        let gravity: number = PHYS.gravityDown;

        if (rising && p.jumping) gravity = input.jump ? PHYS.gravityUp : PHYS.gravityCut;
        if (input.jump && p.jumping && Math.abs(p.vy) < PHYS.apexBand) gravity *= PHYS.apexScale;
        p.vy += g * gravity * STEP;
        if (p.vy * g > PHYS.maxFall) p.vy = g * PHYS.maxFall;

        const wind = this._wind();

        p.rx += p.vx * STEP + wind * STEP;

        const mx = Math.round(p.rx);

        p.rx -= mx;
        if (mx) {
            this._heroMoveX(mx, (): void => {
                if (Math.sign(p.vx) === Math.sign(mx)) p.vx = 0;
                p.rx = 0;
            });
        }

        const fall = p.vy * g;

        p.ry += p.vy * STEP;

        const my = Math.round(p.ry);

        p.ry -= my;
        if (my) {
            this._heroMoveY(my, (): void => {
                if (Math.sign(my) === g) {
                    if (fall > 70) this.events.push({ type: 'land', x: p.x + HERO_W / 2, y: g === 1 ? p.y + HERO_H : p.y, power: fall });
                    p.jumping = false;
                } else {
                    this.events.push({ type: 'bump', x: p.x + HERO_W / 2, y: g === 1 ? p.y : p.y + HERO_H });
                    p.jumping = false;
                }
                p.vy = 0;
                p.ry = 0;
            });
        }
        p.grounded = p.vy * g >= 0 && this._onGround();
        if (!wasGrounded && p.grounded) p.air = 0;
        this._springs();
    }

    private _onIceMover(): boolean {
        return this.defs.some((d: ObjectDef, i: number): boolean => d.kind === 'mover' && d.look === 'ice' && this._ridingMover(i));
    }

    private _springs(): void {
        const s = this.state;
        const p = s.player;

        if (p.vy * p.g < 0) return;

        const c0 = Math.floor(p.x / TILE);
        const c1 = Math.floor((p.x + HERO_W - 1) / TILE);
        const r0 = Math.max(0, Math.floor(p.y / TILE));
        const r1 = Math.min(ROWS - 1, Math.floor((p.y + HERO_H - 1) / TILE));

        for (let r = r0; r <= r1; r++) {
            for (let c = c0; c <= c1; c++) {
                if (this.level.cells[r * COLS + c] !== Cell.Spring) continue;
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

    // ----------------------------------------------------------------------------- dying, winning

    private _die(cause: DeathCause): void {
        const s = this.state;

        if (s.status !== 'play') return;
        s.status = 'dead';
        s.cause = cause;
        this.events.push({ type: 'death', x: s.player.x + HERO_W / 2, y: s.player.y + HERO_H / 2, cause });
    }

    private _hazards(): void {
        const s = this.state;
        const p = s.player;

        if ((p.g === 1 && p.y > MAP_H + 6) || (p.g === -1 && p.y + HERO_H < -6)) {
            this._die('fall');

            return;
        }

        // Spikes of the map.
        const c0 = Math.max(0, Math.floor(p.x / TILE));
        const c1 = Math.min(COLS - 1, Math.floor((p.x + HERO_W - 1) / TILE));
        const r0 = Math.max(0, Math.floor(p.y / TILE));
        const r1 = Math.min(ROWS - 1, Math.floor((p.y + HERO_H - 1) / TILE));

        for (let r = r0; r <= r1; r++) {
            for (let c = c0; c <= c1; c++) {
                const cell = this.level.cells[r * COLS + c] as Cell;

                if (cell < Cell.SpikeUp || cell > Cell.SpikeRight) continue;

                const [bx, by, bw, bh] = spikeBox(cell, c, r);

                if (overlaps(p.x, p.y, HERO_W, HERO_H, bx, by, bw, bh)) {
                    this._die('spike');

                    return;
                }
            }
        }

        // Fake rock gives itself away when walked through.
        for (let r = r0; r <= r1; r++) {
            for (let c = c0; c <= c1; c++) {
                const i = r * COLS + c;

                if (this.level.cells[i] === Cell.Fake && !s.revealed[i]) {
                    s.revealed[i] = 1;
                    this.events.push({ type: 'fake', x: c * TILE + 4, y: r * TILE + 4 });
                }
            }
        }

        const defs = this.defs;

        for (let i = 0; i < defs.length; i++) {
            const d = defs[i];
            const o = s.objs[i];

            if (!this.exists(i)) continue;
            if (d.kind === 'spikes' && o.out > 0.6) {
                const cell = SPIKE_CELL[d.dir ?? 'up'];

                for (const [c, r] of this.level.groups.get(d.group) ?? []) {
                    const [bx, by, bw, bh] = spikeBox(cell, c, r);

                    if (overlaps(p.x, p.y, HERO_W, HERO_H, bx, by, bw, bh)) {
                        this._die('spike');

                        return;
                    }
                }
            } else if (d.kind === 'chaser' && o.active) {
                const ball = chaserBall(d, s.t - o.activeAt);
                const nx = Math.max(p.x, Math.min(ball.x, p.x + HERO_W));
                const ny = Math.max(p.y, Math.min(ball.y, p.y + HERO_H));

                if (Math.hypot(ball.x - nx, ball.y - ny) < ball.r - 2) {
                    this._die('ball');

                    return;
                }
            } else if (d.kind === 'rise' && o.active) {
                if (p.y + HERO_H > riseLevel(d, s.t - o.activeAt) + 3) {
                    this._die('snow');

                    return;
                }
            }
        }

        for (const [c, r] of this.level.biters) {
            const [bx, by, bw, bh] = snowmanBox(c * TILE + TILE / 2, (r + 1) * TILE);

            if (overlaps(p.x, p.y, HERO_W, HERO_H, bx + 2, by + 6, bw - 4, bh - 6)) {
                this._die('bite');

                return;
            }
        }
    }

    private _pickups(): void {
        const s = this.state;
        const p = s.player;
        const flake = this.level.flake;

        if (flake && !s.flakeGot && overlaps(p.x, p.y, HERO_W, HERO_H, flake[0] * TILE + 1, flake[1] * TILE + 1, 6, 6)) {
            s.flakeGot = true;
            this.events.push({ type: 'flake', x: flake[0] * TILE + 4, y: flake[1] * TILE + 4 });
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

/** 0..1, how hard a gust blows at time t: it swells and dies down instead of switching. */
export function windStrength(beat: readonly [number, number, number] | undefined, t: number): number {
    if (!beat) return 1;

    const [calm, gust, phase] = beat;
    const cycle = (t + phase) % (calm + gust);

    if (cycle < calm) return 0;

    const k = (cycle - calm) / gust;

    return Math.min(1, k * 5, (1 - k) * 5);
}

export function chaserBall(d: Extract<ObjectDef, { kind: 'chaser' }>, elapsed: number): { x: number; y: number; r: number } {
    const r = Math.min(d.maxRadius ?? d.radius, d.radius + (d.grow ?? 0) * elapsed);

    return { x: (d.startX ?? -d.radius) + d.speed * elapsed, y: d.row * TILE - r, r };
}

export function riseLevel(d: Extract<ObjectDef, { kind: 'rise' }>, elapsed: number): number {
    return (d.startRow ?? ROWS) * TILE - d.speed * elapsed;
}
