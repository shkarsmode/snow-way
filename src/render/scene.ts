import { COLS, CRUMBLE_SHAKE, HERO_H, HERO_W, MAP_W, MAP_Y, ROWS, TILE, VIEW_H, VIEW_W } from '../sim/consts';
import type { ObjectDef } from '../sim/defs';
import { Cell, chaserBall, riseLevel, windStrength, type SimEvent, type World } from '../sim/world';
import { drawFlake, drawHero, drawMark, drawSnowman, drawSpring, Sprite, stamp, type HeroPose } from './art';
import { drawBackground, rng } from './background';
import { drawText, textWidth } from './font';
import { INK, PALETTES, type Palette } from './palette';
import { blend, type Surface } from './surface';

interface Particle {
    x: number;
    y: number;
    vx: number;
    vy: number;
    life: number;
    max: number;
    colour: number;
    size: number;
    grav: number;
    drag: number;
    front: boolean;
}

interface Flake {
    x: number;
    y: number;
    speed: number;
    sway: number;
    phase: number;
    size: number;
    front: boolean;
}

/** How the hero is drawn: this follows the simulation and adds the life it does not need. */
interface HeroLook {
    run: number;
    squash: number;
    stretch: number;
    ballX: number;
    ballVX: number;
    ballY: number;
    ballVY: number;
    tail: number;
    flutter: number;
    blinkIn: number;
    blink: number;
    lastX: number;
    lastY: number;
}

function hash(a: number, b: number, c = 0): number {
    let h = (a * 374761393 + b * 668265263 + c * 2147483647) | 0;

    h = Math.imul(h ^ (h >>> 13), 1274126177);

    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function isSolidLook(cell: number): boolean {
    return cell === Cell.Rock || cell === Cell.Ice || cell === Cell.Crumble || cell === Cell.Fake;
}

/**
 * Draws one moment of a level: the world, the hero and every little thing that moves with him.
 * Holds only what the picture needs (particles, the snowball's wobble); the rules live in World.
 */
export class Scene {
    public particles: Particle[] = [];
    public marks: { x: number; y: number }[] = [];
    public winT = -1;
    public deadT = -1;
    public mirror = 1;

    private readonly _flakes: Flake[] = [];
    private readonly _look: HeroLook = {
        run: 0,
        squash: 0,
        stretch: 0,
        ballX: 0,
        ballVX: 0,
        ballY: 0,
        ballVY: 0,
        tail: 0,
        flutter: 0,
        blinkIn: 2,
        blink: 0,
        lastX: 0,
        lastY: 0,
    };
    private _springs = new Map<number, number>();
    private _tiles: Sprite | null = null;
    private _tilesFor = '';
    private readonly _rand = rng(9157);
    private _wind = 0;
    private _hideBall = false;

    constructor() {
        for (let i = 0; i < 90; i++) {
            this._flakes.push({
                x: this._rand() * VIEW_W,
                y: this._rand() * VIEW_H,
                speed: 6 + this._rand() * 14,
                sway: 2 + this._rand() * 5,
                phase: this._rand() * 7,
                size: this._rand() < 0.15 ? 2 : 1,
                front: this._rand() < 0.25,
            });
        }
    }

    /** A fresh attempt: the hero is back at the start, the marks of earlier deaths stay. */
    public reset(world: World): void {
        const p = world.state.player;

        this.particles = this.particles.filter((q: Particle): boolean => q.front && q.life > 0.2);
        this.winT = -1;
        this.deadT = -1;
        this._hideBall = false;
        this._look.lastX = p.x;
        this._look.lastY = p.y;
        this._look.ballX = 0;
        this._look.ballVX = 0;
        this._look.ballY = -3;
        this._look.ballVY = 0;
        this._springs.clear();
        this.mirror = world.state.mirrored ? -1 : 1;
    }

    public newLevel(): void {
        this.marks = [];
        this.particles = [];
        this._tiles = null;
    }

    // ----------------------------------------------------------------------------- events

    public react(events: readonly SimEvent[], world: World): void {
        const p = world.state.player;

        for (const e of events) {
            switch (e.type) {
                case 'jump':
                    this._look.stretch = 0.13;
                    this._look.ballVY += 26 * p.g;
                    this._dust(e.x, e.y, 4, p.g);
                    break;
                case 'land':
                    this._look.squash = Math.min(0.14, 0.05 + (e.power ?? 0) / 2400);
                    this._look.ballVY -= 40 * p.g;
                    this._dust(e.x, e.y, 3 + Math.round((e.power ?? 0) / 80), p.g);
                    break;
                case 'bump':
                    this._spark(e.x, e.y, 0xffffff, 4);
                    break;
                case 'spring': {
                    const key = Math.floor(e.x / TILE) + Math.floor(e.y / TILE) * COLS;

                    this._springs.set(key, 1);
                    this._look.stretch = 0.16;
                    break;
                }
                case 'death':
                    this._poof(e.x, e.y);
                    this.marks.push({ x: Math.round(e.x), y: Math.round(e.y + 2) });
                    if (this.marks.length > 60) this.marks.shift();
                    this.deadT = 0;
                    break;
                case 'crumble':
                    this._debris(e.x, e.y, world);
                    break;
                case 'spikes':
                    this._spark(e.x, e.y, INK.spikeLight, 3);
                    break;
                case 'reveal':
                    this._spark(e.x, e.y, 0xd8f5ff, 6);
                    break;
                case 'flake':
                    this._spark(e.x, e.y, INK.gold, 12);
                    break;
                case 'flip':
                case 'invert':
                case 'mirror':
                    this._spark(e.x + 3, e.y + 4, e.type === 'invert' ? INK.scarf : 0xffffff, 8);
                    break;
                case 'win':
                    this.winT = 0;
                    world.defs.forEach((d: ObjectDef, i: number): void => {
                        const o = world.state.objs[i];

                        if (d.kind !== 'chaser' || !o.active) return;

                        const ball = chaserBall(d, world.state.t - o.activeAt);

                        this._hideBall = true;
                        for (let k = 0; k < 60; k++) {
                            const a = this._rand() * Math.PI * 2;
                            const v = 30 + this._rand() * 120;

                            this._add({
                                x: ball.x + Math.cos(a) * ball.r * 0.6,
                                y: ball.y + Math.sin(a) * ball.r * 0.6,
                                vx: Math.cos(a) * v,
                                vy: Math.sin(a) * v - 60,
                                life: 0.6 + this._rand() * 0.6,
                                colour: k % 3 ? INK.ball : INK.ballShade,
                                size: this._rand() < 0.4 ? 2 : 1,
                                grav: 280,
                                drag: 1.2,
                                front: true,
                            });
                        }
                    });
                    break;
                default:
                    break;
            }
        }
    }

    private _add(q: Omit<Particle, 'max'>): void {
        if (this.particles.length > 500) return;
        this.particles.push({ ...q, max: q.life });
    }

    private _dust(x: number, y: number, n: number, g: number): void {
        for (let i = 0; i < n; i++) {
            this._add({
                x: x + (this._rand() - 0.5) * 6,
                y,
                vx: (this._rand() - 0.5) * 40,
                vy: -g * (8 + this._rand() * 18),
                life: 0.25 + this._rand() * 0.25,
                colour: INK.ball,
                size: 1,
                grav: g * 60,
                drag: 3,
                front: true,
            });
        }
    }

    private _spark(x: number, y: number, colour: number, n: number): void {
        for (let i = 0; i < n; i++) {
            const a = this._rand() * Math.PI * 2;
            const v = 20 + this._rand() * 40;

            this._add({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.3 + this._rand() * 0.3, colour, size: 1, grav: 0, drag: 4, front: true });
        }
    }

    /** A small puff of snow, for the ghosts of tries that ended badly. */
    public burst(x: number, y: number, scale = 1): void {
        for (let i = 0; i < Math.round(10 * scale); i++) {
            const a = this._rand() * Math.PI * 2;
            const v = 20 + this._rand() * 50;

            this._add({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 20, life: 0.4 + this._rand() * 0.3, colour: i % 2 ? INK.ball : 0xbfeee0, size: 1, grav: 200, drag: 2, front: true });
        }
    }

    private _poof(x: number, y: number): void {
        const colours = [INK.hero, INK.hero, INK.heroShade, INK.heroLight, INK.ball, INK.ball, INK.scarf];

        for (let i = 0; i < 26; i++) {
            const a = this._rand() * Math.PI * 2;
            const v = 30 + this._rand() * 90;

            this._add({
                x,
                y,
                vx: Math.cos(a) * v,
                vy: Math.sin(a) * v - 40,
                life: 0.45 + this._rand() * 0.5,
                colour: colours[i % colours.length],
                size: this._rand() < 0.3 ? 2 : 1,
                grav: 260,
                drag: 1.6,
                front: true,
            });
        }
    }

    private _debris(x: number, y: number, world: World): void {
        const pal = PALETTES[world.level.def.world];

        for (let i = 0; i < 7; i++) {
            this._add({
                x: x + (this._rand() - 0.5) * 7,
                y: y + (this._rand() - 0.5) * 4,
                vx: (this._rand() - 0.5) * 30,
                vy: 10 + this._rand() * 30,
                life: 0.6 + this._rand() * 0.4,
                colour: i % 3 ? pal.snow : pal.rockLight,
                size: 1,
                grav: 300,
                drag: 0.5,
                front: true,
            });
        }
    }

    // ----------------------------------------------------------------------------- per frame

    public update(dt: number, world: World): void {
        const L = this._look;
        const p = world.state.player;
        const vx = (p.x - L.lastX) / Math.max(dt, 1e-4);
        const moving = Math.abs(p.vx) > 12;

        L.lastX = p.x;
        L.lastY = p.y;
        if (p.grounded && moving) L.run += (Math.abs(p.vx) * dt) / 6.5;
        else if (p.grounded) L.run = 0;
        L.squash = Math.max(0, L.squash - dt);
        L.stretch = Math.max(0, L.stretch - dt);

        // The snowball rides on a spring: it lags behind a start and nods on a landing.
        const targetX = -Math.max(-1.6, Math.min(1.6, (Number.isFinite(vx) ? p.vx : 0) / 45)) * (p.facing as number) * 0;
        const lagX = -Math.max(-1.6, Math.min(1.6, p.vx / 50));

        L.ballVX += ((targetX + lagX * p.facing - L.ballX) * 140 - L.ballVX * 12) * dt;
        L.ballX += L.ballVX * dt;
        L.ballVY += ((0 - L.ballY) * 160 - L.ballVY * 11) * dt;
        L.ballY += L.ballVY * dt;
        L.ballY = Math.max(-3, Math.min(2, L.ballY));
        L.ballX = Math.max(-2, Math.min(2, L.ballX));

        const tailWant = p.grounded ? Math.min(3, Math.abs(p.vx) / 22) : 2.6;

        L.tail += (tailWant - L.tail) * Math.min(1, dt * 10);
        L.flutter += dt * (5 + Math.abs(p.vx) / 9);

        L.blinkIn -= dt;
        if (L.blinkIn <= 0) {
            L.blink = 0.12;
            L.blinkIn = 2.2 + this._rand() * 2.8;
        }
        L.blink = Math.max(0, L.blink - dt);

        for (const [k, v] of this._springs) {
            const nv = v - dt * 5;

            if (nv <= 0) this._springs.delete(k);
            else this._springs.set(k, nv);
        }

        for (const q of this.particles) {
            q.life -= dt;
            q.vy += q.grav * dt;
            q.vx *= Math.exp(-q.drag * dt);
            q.vy *= Math.exp(-q.drag * dt * 0.5);
            q.x += q.vx * dt;
            q.y += q.vy * dt;
        }
        this.particles = this.particles.filter((q: Particle): boolean => q.life > 0);

        // Snowfall, pushed about by whatever wind there is.
        let wind = 0;

        world.defs.forEach((d: ObjectDef, i: number): void => {
            if (d.kind !== 'wind' || !world.exists(i)) return;
            if (d.when && !world.state.objs[i].active) return;
            wind += d.speed * windStrength(d.beat, world.state.t);
        });
        this._wind += (wind - this._wind) * Math.min(1, dt * 4);

        const world0 = world.level.def.world;

        for (const f of this._flakes) {
            f.y += f.speed * dt * (world0 === 1 ? 0.35 : 1);
            f.x += (Math.sin(world.state.t * 0.6 + f.phase) * f.sway + this._wind * 0.6 + (world0 === 2 ? -10 : 0)) * dt;
            if (f.y > VIEW_H + 2) {
                f.y = -2;
                f.x = this._rand() * VIEW_W;
            }
            if (f.x < -3) f.x += VIEW_W + 6;
            if (f.x > VIEW_W + 3) f.x -= VIEW_W + 6;
        }

        if (this.winT >= 0) this.winT += dt;
        if (this.deadT >= 0) this.deadT += dt;

        const want = world.state.mirrored ? -1 : 1;

        this.mirror += (want - this.mirror) * Math.min(1, dt * 9);
        if (Math.abs(want - this.mirror) < 0.01) this.mirror = want;
    }

    // ----------------------------------------------------------------------------- drawing

    public draw(s: Surface, world: World, time: number): void {
        const level = world.level;
        const pal = PALETTES[level.def.world];
        const p = world.state.player;
        const lean = (p.x + HERO_W / 2 - MAP_W / 2) / (MAP_W / 2);

        drawBackground(s, level.def.world, pal, time, lean);
        this._drawFlakes(s, pal, false);
        this._drawZones(s, world, time);
        this._drawStatic(s, world, pal);
        this._drawDynamic(s, world, pal, time);
        this._drawTexts(s, world, time);
        this._drawGoal(s, world, time);
        for (const m of this.marks) drawMark(s, m.x, m.y + MAP_Y, 0.45);
        this._drawFlake(s, world, time);
        this._drawHazards(s, world, time, pal);
        this._drawHero(s, world, time);
        this._drawParticles(s);
        this._drawFlakes(s, pal, true);
        if (this.mirror !== 1) s.squeezeX(0, VIEW_W, 0, VIEW_H, this.mirror, pal.sky[2]);
    }

    private _drawFlakes(s: Surface, pal: Palette, front: boolean): void {
        for (const f of this._flakes) {
            if (f.front !== front) continue;
            s.rect(Math.round(f.x), Math.round(f.y), f.size, f.size, pal.flakes, front ? 0.85 : 0.5);
        }
    }

    /** The tiles that never change, drawn once per level. */
    private _staticLayer(world: World, pal: Palette): Sprite {
        const key = `${world.level.index}`;

        if (this._tiles && this._tilesFor === key) return this._tiles;

        const sp = new Sprite(VIEW_W, VIEW_H);
        const cells = world.level.cells;
        const at = (c: number, r: number): number => (c < 0 || c >= COLS || r < 0 || r >= ROWS ? (r >= ROWS ? Cell.Rock : Cell.Empty) : cells[r * COLS + c]);
        // How far each solid cell is from open air: rock darkens with depth, evenly from every side.
        const depth = new Int8Array(COLS * ROWS).fill(9);
        const queue: number[] = [];

        for (let r = 0; r < ROWS; r++) {
            for (let c = 0; c < COLS; c++) {
                if (!isSolidLook(cells[r * COLS + c])) continue;

                const open = [[0, -1], [0, 1], [-1, 0], [1, 0]].some(([dc, dr]) => {
                    const cc = c + dc;
                    const rr = r + dr;

                    if (cc < 0 || cc >= COLS || rr >= ROWS) return false;

                    return rr < 0 || !isSolidLook(cells[rr * COLS + cc]);
                });

                if (open) {
                    depth[r * COLS + c] = 0;
                    queue.push(r * COLS + c);
                }
            }
        }
        for (let q = 0; q < queue.length; q++) {
            const i = queue[q];
            const c = i % COLS;
            const r = Math.floor(i / COLS);

            for (const [dc, dr] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) {
                const cc = c + dc;
                const rr = r + dr;

                if (cc < 0 || cc >= COLS || rr < 0 || rr >= ROWS) continue;

                const j = rr * COLS + cc;

                if (isSolidLook(cells[j]) && depth[j] > depth[i] + 1) {
                    depth[j] = depth[i] + 1;
                    queue.push(j);
                }
            }
        }

        for (let r = 0; r < ROWS; r++) {
            for (let c = 0; c < COLS; c++) {
                const cell = cells[r * COLS + c] as Cell;
                const x = c * TILE;
                const y = r * TILE + MAP_Y;

                if (cell === Cell.Rock || cell === Cell.Ice) {
                    paintBlock(sp, x, y, pal, cell === Cell.Ice ? 'ice' : 'rock', {
                        up: isSolidLook(at(c, r - 1)),
                        down: isSolidLook(at(c, r + 1)),
                        left: isSolidLook(at(c - 1, r)),
                        right: isSolidLook(at(c + 1, r)),
                        depth: Math.min(3, depth[r * COLS + c]),
                        seed: hash(c, r, world.level.index),
                        world: world.level.def.world,
                    });
                } else if (cell >= Cell.SpikeUp && cell <= Cell.SpikeRight) {
                    paintSpike(sp, x, y, cell, 1);
                } else if (cell === Cell.Ledge) {
                    sp.rows(['########', 'ssssssss', 'r.r..r.r', '........'], x, y, { '#': pal.snow, s: pal.snowShade, r: pal.rockLight });
                }
            }
        }
        this._tiles = sp;
        this._tilesFor = key;

        return sp;
    }

    private _drawStatic(s: Surface, world: World, pal: Palette): void {
        this._staticLayer(world, pal).blit(s, 0, 0);
    }

    private _drawDynamic(s: Surface, world: World, pal: Palette, time: number): void {
        const st = world.state;
        const cells = world.level.cells;
        const solidAt = (c: number, r: number): boolean => c >= 0 && c < COLS && r >= 0 && r < ROWS && isSolidLook(cells[r * COLS + c]);

        for (let r = 0; r < ROWS; r++) {
            for (let c = 0; c < COLS; c++) {
                const i = r * COLS + c;
                const cell = cells[i] as Cell;
                const x = c * TILE;
                const y = r * TILE + MAP_Y;

                if (cell === Cell.Crumble) {
                    const t = st.crumble[i];
                    const shape = { up: solidAt(c, r - 1), down: solidAt(c, r + 1), left: solidAt(c - 1, r), right: solidAt(c + 1, r), depth: 0, seed: hash(c, r, 7), world: world.level.def.world };

                    if (t < 0) paintBlock(s, x, y, pal, 'crumble', shape);
                    else if (t < CRUMBLE_SHAKE) paintBlock(s, x + (Math.floor(t * 60) % 2 ? 1 : -1), y, pal, 'crumble', shape);
                    else if (t < CRUMBLE_SHAKE + 0.7) {
                        const k = t - CRUMBLE_SHAKE;

                        paintBlock(s, x - Math.round(k * 6), y + Math.round(140 * k * k), pal, 'crumble', { ...shape, half: 'left' }, 1 - k / 0.7);
                        paintBlock(s, x + Math.round(k * 6), y + Math.round(170 * k * k), pal, 'crumble', { ...shape, half: 'right' }, 1 - k / 0.7);
                    }
                } else if (cell === Cell.Fake) {
                    const shape = { up: solidAt(c, r - 1), down: solidAt(c, r + 1), left: solidAt(c - 1, r), right: solidAt(c + 1, r), depth: 0, seed: hash(c, r, 3), world: world.level.def.world };

                    paintBlock(s, x, y, pal, 'fake', shape, st.revealed[i] ? 0.28 : 1);
                } else if (cell === Cell.Hidden) {
                    if (st.revealed[i]) {
                        s.rect(x, y, TILE, TILE, pal.iceLight, 0.18);
                        s.rect(x, y, TILE, 1, pal.iceLight, 0.7);
                        s.rect(x, y + 7, TILE, 1, pal.ice, 0.5);
                        s.rect(x, y, 1, TILE, pal.iceLight, 0.5);
                        s.rect(x + 7, y, 1, TILE, pal.ice, 0.5);
                    } else {
                        // A glint now and then: the only sign something is there.
                        const k = (time * 0.55 + hash(c, r, 11) * 5) % 4.2;

                        if (k < 0.22) {
                            const a = 1 - Math.abs(k - 0.11) / 0.11;

                            s.px(x + 4, y + 4, 0xffffff, a);
                            s.px(x + 3, y + 4, 0xffffff, a * 0.5);
                            s.px(x + 5, y + 4, 0xffffff, a * 0.5);
                            s.px(x + 4, y + 3, 0xffffff, a * 0.5);
                            s.px(x + 4, y + 5, 0xffffff, a * 0.5);
                        }
                    }
                } else if (cell === Cell.Spring) {
                    drawSpring(s, x, y, this._springs.get(i) ?? 0, INK.scarf, pal.rockDark);
                }
            }
        }

        world.defs.forEach((d: ObjectDef, index: number): void => {
            if (!world.exists(index)) return;

            const o = st.objs[index];

            if (d.kind === 'mover') this._drawMover(s, world, d, o.x, o.y, pal);
            else if (d.kind === 'block' && o.active) this._drawGroup(s, world, d.group, 0, 0, pal, 'ice', d.label);
            else if (d.kind === 'spikes') this._drawSpikeGroup(s, world, d, o.out);
        });
    }

    private _drawMover(s: Surface, world: World, d: Extract<ObjectDef, { kind: 'mover' }>, ox: number, oy: number, pal: Palette): void {
        if (d.look === 'letters') {
            const tiles = world.level.groups.get(d.group) ?? [];
            const text = d.text ?? '';

            tiles.forEach(([c, r]: readonly [number, number], i: number): void => {
                const x = c * TILE + ox;
                const y = r * TILE + oy + MAP_Y;

                s.rect(x, y, TILE, TILE, INK.text);
                s.rect(x, y + 7, TILE, 1, INK.textDim);
                s.rect(x + 7, y, 1, TILE, INK.textDim);
                drawText(s, text[i] ?? '', x + 4, y + 1, INK.panel, { align: 'center' });
            });

            return;
        }
        if (d.look === 'icicle') {
            for (const [c, r] of world.level.groups.get(d.group) ?? []) {
                const x = c * TILE + Math.round(ox);
                const y = r * TILE + Math.round(oy) + MAP_Y;

                stamp(s, ICICLE, x, y, { a: pal.iceLight, b: pal.ice, c: blend(pal.ice, pal.rockDark, 0.4) });
            }

            return;
        }
        this._drawGroup(s, world, d.group, ox, oy, pal, d.look ?? 'rock');
    }

    private _drawGroup(s: Surface, world: World, group: string, ox: number, oy: number, pal: Palette, look: 'rock' | 'ice' | 'crate', label?: string): void {
        const tiles = world.level.groups.get(group) ?? [];
        const set = new Set(tiles.map(([c, r]: readonly [number, number]): number => r * COLS + c));
        const has = (c: number, r: number): boolean => set.has(r * COLS + c);

        for (const [c, r] of tiles) {
            const x = c * TILE + Math.round(ox);
            const y = r * TILE + Math.round(oy) + MAP_Y;
            const shape = {
                up: has(c, r - 1),
                down: has(c, r + 1),
                left: has(c - 1, r),
                right: has(c + 1, r),
                depth: has(c, r - 1) ? (has(c, r - 2) ? 2 : 1) : 0,
                seed: hash(c, r, 5),
                world: world.level.def.world,
                seam: true,
            };

            paintBlock(s, x, y, pal, look === 'crate' ? 'crate' : look, shape);
        }
        if (label && tiles.length) {
            const [c, r] = tiles[0];

            drawText(s, label, c * TILE + ox, r * TILE + oy + MAP_Y - 7, INK.textDim);
        }
    }

    private _drawSpikeGroup(s: Surface, world: World, d: Extract<ObjectDef, { kind: 'spikes' }>, out: number): void {
        const cell = d.dir === 'down' ? Cell.SpikeDown : d.dir === 'left' ? Cell.SpikeLeft : d.dir === 'right' ? Cell.SpikeRight : Cell.SpikeUp;
        const pal = PALETTES[world.level.def.world];

        for (const [c, r] of world.level.groups.get(d.group) ?? []) {
            const x = c * TILE;
            const y = r * TILE + MAP_Y;

            if (out <= 0) {
                // Two hairline cracks where they wait: there for whoever looks.
                const [tx, ty] = cell === Cell.SpikeUp ? [x + 2, y + 8] : cell === Cell.SpikeDown ? [x + 2, y - 1] : cell === Cell.SpikeLeft ? [x + 8, y + 2] : [x - 1, y + 2];
                const along = cell === Cell.SpikeUp || cell === Cell.SpikeDown;

                s.px(tx, ty, pal.snowShade);
                s.px(along ? tx + 4 : tx, along ? ty : ty + 4, pal.snowShade);
                continue;
            }
            paintSpike(s, x, y, cell, out);
        }
    }

    private _drawZones(s: Surface, world: World, time: number): void {
        world.defs.forEach((d: ObjectDef, i: number): void => {
            if (!world.exists(i)) return;
            if (d.kind !== 'gravity' && d.kind !== 'invert' && d.kind !== 'mirror' && d.kind !== 'wind') return;

            const [c0, r0, c1, r1] = d.zone;
            const x0 = c0 * TILE;
            const y0 = r0 * TILE + MAP_Y;
            const w = (c1 - c0 + 1) * TILE;
            const h = (r1 - r0 + 1) * TILE;

            if (d.kind === 'gravity') {
                const colour = d.dir < 0 ? 0x9fe8ff : 0xffe8a8;

                s.rect(x0, y0, w, h, colour, 0.07);
                for (let k = 0; k < 10; k++) {
                    const phase = (time * 0.9 + k / 10) % 1;
                    const py = d.dir < 0 ? y0 + h - phase * h : y0 + phase * h;
                    const px = x0 + 1 + ((k * 5) % Math.max(1, w - 2));

                    s.px(px, py, colour, 0.75 * Math.sin(phase * Math.PI));
                    s.px(px, py + (d.dir < 0 ? 1 : -1), colour, 0.35 * Math.sin(phase * Math.PI));
                }
                drawText(s, d.dir < 0 ? '^' : '|', x0 + w / 2, d.dir < 0 ? y0 + h - 7 : y0 + 2, colour, { align: 'center', alpha: 0.65 });
            } else if (d.kind === 'invert' || d.kind === 'mirror') {
                const colour = d.kind === 'invert' ? INK.scarf : 0xffffff;

                for (let y = y0; y < y0 + h; y += 2) {
                    const a = 0.12 + 0.12 * Math.sin(time * 4 + y * 0.3);

                    s.rect(x0 + w / 2 - 1, y, 2, 1, colour, a);
                }
                drawText(s, d.kind === 'invert' ? (d.on ? '{}' : '}') : d.on ? '|' : '|', x0 + w / 2, y0 + h - 7, colour, { align: 'center', alpha: 0.55 });
            } else {
                const k = windStrength(d.beat, world.state.t) * (d.when && !world.state.objs[i].active ? 0 : 1);

                if (k <= 0.05) return;
                for (let n = 0; n < 14; n++) {
                    const len = 3 + (n % 4);
                    const phase = (time * (Math.abs(d.speed) / 40) + hash(n, i) ) % 1;
                    const px = d.speed < 0 ? x0 + w - phase * (w + len) : x0 + phase * (w + len) - len;
                    const py = y0 + hash(n, i, 2) * h;

                    s.hline(px, px + len, Math.round(py), 0xffffff, 0.35 * k);
                }
            }
        });
    }

    private _drawTexts(s: Surface, world: World, time: number): void {
        world.defs.forEach((d: ObjectDef, i: number): void => {
            if (d.kind !== 'text' || !world.exists(i)) return;
            if (d.when && !world.state.objs[i].active) return;

            const colour = d.tone === 'warn' ? INK.warn : d.tone === 'snow' ? INK.text : INK.textDim;

            drawText(s, d.text, d.at[0] * TILE, d.at[1] * TILE + MAP_Y + 1, colour, { alpha: 0.85, wave: d.tone === 'warn' ? 0.6 : 0, time });
        });
    }

    private _drawGoal(s: Surface, world: World, time: number): void {
        for (const [c, r] of world.level.biters) {
            const x = c * TILE + TILE / 2;
            const y = (r + 1) * TILE + MAP_Y;
            const dead = world.state.status === 'dead' && world.state.cause === 'bite';
            const twitch = Math.sin(time * 1.3 + c) > 0.97 ? 1 : 0;

            drawSnowman(s, x, y, { bite: dead ? Math.min(1, (this.deadT + 0.01) * 6) : 0, wobble: twitch });
        }

        const g = world.state.goal;

        if (!g) return;

        const won = world.state.status === 'won';
        const breathe = Math.sin(time * 2) > 0.92 ? 1 : 0;

        drawSnowman(s, g.x, g.y + MAP_Y - (g.hop < 1 ? 0 : breathe * 0), { head: won && this.winT > 0.42 });

        const say = world.state.say;

        if (say) {
            const w = textWidth(say.text) + 6;
            const bx = Math.round(g.x - w / 2);
            const by = Math.round(g.y + MAP_Y - 30);

            s.rect(bx, by, w, 9, INK.text);
            s.rect(bx + 1, by + 9, w - 2, 1, INK.textDim);
            s.px(Math.round(g.x), by + 10, INK.text);
            drawText(s, say.text, bx + 3, by + 2, INK.panel);
        }
    }

    private _drawFlake(s: Surface, world: World, time: number): void {
        const f = world.level.flake;

        if (!f) return;

        const p = world.state.player;

        if (world.state.flakeGot) {
            if (world.state.status === 'dead') return;

            const a = time * 3;

            drawFlake(s, p.x + 3 + Math.cos(a) * 9, p.y + MAP_Y + Math.sin(a) * 4 - 4, time, 0.9);

            return;
        }
        drawFlake(s, f[0] * TILE + 4, f[1] * TILE + 4 + MAP_Y + Math.round(Math.sin(time * 2.2)), time);
    }

    private _drawHazards(s: Surface, world: World, time: number, pal: Palette): void {
        world.defs.forEach((d: ObjectDef, i: number): void => {
            const o = world.state.objs[i];

            if (!world.exists(i) || !o.active) return;
            if (d.kind === 'chaser') {
                if (this._hideBall) return;

                const ball = chaserBall(d, world.state.t - o.activeAt);
                const cy = ball.y + MAP_Y;

                s.disc(ball.x, cy, ball.r, pal.snowShade);
                s.disc(ball.x - ball.r * 0.12, cy - ball.r * 0.12, ball.r * 0.9, pal.snow);
                s.disc(ball.x - ball.r * 0.35, cy - ball.r * 0.4, ball.r * 0.35, 0xffffff, 0.6);
                // Clumps of snow going round, so it reads as rolling.
                for (let k = 0; k < 6; k++) {
                    const a = (ball.x / ball.r) + (k * Math.PI) / 3;
                    const rr = ball.r * 0.62;

                    s.disc(ball.x + Math.cos(a) * rr, cy + Math.sin(a) * rr, 1.6, pal.snowShade, 0.8);
                }
                s.rect(ball.x - ball.r, ball.y + MAP_Y + ball.r - 1, ball.r * 2, 1, INK.shadow, 0.35);
            } else if (d.kind === 'rise') {
                const level = riseLevel(d, world.state.t - o.activeAt) + MAP_Y;

                for (let x = 0; x < VIEW_W; x++) {
                    const top = Math.round(level + Math.sin(x * 0.19 + time * 3.1) * 1.6 + Math.sin(x * 0.07 - time * 1.7) * 1.2);

                    s.vline(x, top, VIEW_H, pal.snowShade);
                    s.px(x, top, 0xffffff);
                    s.px(x, top + 1, pal.snow);
                }
            }
        });
    }

    private _pose(world: World): HeroPose {
        const p = world.state.player;
        const L = this._look;
        let legs = 4;
        let bob = 0;

        if (!p.grounded) legs = p.vy * p.g < 0 ? -1 : 5;
        else if (Math.abs(p.vx) > 12) {
            legs = Math.floor(L.run) % 4;
            bob = legs === 1 || legs === 3 ? 1 : 0;
        }

        const body = L.squash > 0 ? 'squash' : L.stretch > 0 ? 'stretch' : L.blink > 0 ? 'blink' : 'normal';

        return {
            body,
            legs,
            bob,
            ballX: L.ballX,
            ballY: Math.min(1, L.ballY),
            carrying: this.winT < 0,
            tail: L.tail,
            flutter: L.flutter,
        };
    }

    private _drawHero(s: Surface, world: World, time: number): void {
        const st = world.state;
        const p = st.player;

        if (st.status === 'dead') return;

        const x = p.x;
        const y = p.y + MAP_Y;

        this._drawShadow(s, world, x, p.y);
        drawHero(s, x, y, this._pose(world), p.facing, p.g < 0);

        if (st.inverted) {
            // A small swirl over his head: his feet do not listen.
            const a = time * 6;

            s.px(x + 3 + Math.round(Math.cos(a) * 3), y - 7 + Math.round(Math.sin(a) * 1), INK.scarf);
            s.px(x + 3 + Math.round(Math.cos(a + Math.PI) * 3), y - 7 + Math.round(Math.sin(a + Math.PI) * 1), INK.scarf, 0.6);
        }

        // Thrown snowball on the way to the snowman's shoulders.
        if (this.winT >= 0 && this.winT < 0.42 && st.goal) {
            const k = this.winT / 0.42;
            const sx = x + 3;
            const sy = y - 4;
            const tx = st.goal.x;
            const ty = st.goal.y + MAP_Y - 17;
            const bx = sx + (tx - sx) * k;
            const by = sy + (ty - sy) * k - Math.sin(k * Math.PI) * 18;

            s.disc(bx, by, 2, INK.ball);
            s.px(Math.round(bx) + 1, Math.round(by) + 1, INK.ballShade);
        }
    }

    private _drawShadow(s: Surface, world: World, x: number, y: number): void {
        const p = world.state.player;

        // Find the floor under him (or the ceiling, upside down) and lay a soft shadow on it.
        for (let d = 0; d < 48; d++) {
            const yy = p.g > 0 ? y + HERO_H + d : y - 1 - d;

            if (world.solidAt(x, p.g > 0 ? yy - HERO_H + 1 : yy, null)) {
                const k = 1 - d / 48;
                const w = Math.max(2, Math.round(6 * k));
                const sy = (p.g > 0 ? yy : yy + 1) + MAP_Y - (p.g > 0 ? 1 : 0);

                s.rect(x + 3 - w / 2, sy + (p.g > 0 ? 1 : -1) * 0, w, 1, INK.shadow, 0.32 * k);

                return;
            }
        }
    }

    private _drawParticles(s: Surface): void {
        for (const q of this.particles) {
            const a = Math.min(1, (q.life / q.max) * 1.6);

            s.rect(Math.round(q.x), Math.round(q.y) + MAP_Y, q.size, q.size, q.colour, a);
        }
    }
}

// --------------------------------------------------------------------------------- tiles

const ICICLE = ['abbbbbbc', '.abbbbc.', '.abbbbc.', '..abbc..', '..abbc..', '...ac...', '...ac...', '...a....'];

interface Shape {
    up: boolean;
    down: boolean;
    left: boolean;
    right: boolean;
    depth: number;
    seed: number;
    world: number;
    seam?: boolean;
    half?: 'left' | 'right';
}

type Painter = Pick<Surface, 'px'> | Sprite;

function put(t: Painter, x: number, y: number, rgb: number, a: number): void {
    if (t instanceof Sprite) t.px(x, y, rgb);
    else t.px(x, y, rgb, a);
}

/**
 * One block of the world: rock with snow on top, ice, crumbling snow or a fake. Snow sits on
 * whatever is open to the sky, edges catch the light on the left and fall into shade on the right,
 * and rock gets darker the deeper it lies.
 */
export function paintBlock(t: Painter, x: number, y: number, pal: Palette, kind: 'rock' | 'ice' | 'crumble' | 'fake' | 'crate', sh: Shape, alpha = 1): void {
    const deep = [pal.rock, blend(pal.rock, pal.rockDeep, 0.3), blend(pal.rock, pal.rockDeep, 0.6), blend(pal.rock, pal.rockDeep, 0.85)][Math.min(3, sh.depth)];
    const base = kind === 'ice' ? pal.ice : kind === 'crumble' ? blend(pal.rock, pal.rockLight, 0.35) : kind === 'crate' ? 0x5a3f5e : deep;
    const light = kind === 'ice' ? pal.iceLight : kind === 'crate' ? 0x7a5a72 : pal.rockLight;
    const dark = kind === 'ice' ? blend(pal.ice, pal.rockDark, 0.45) : kind === 'crate' ? 0x3b2840 : pal.rockDark;

    for (let yy = 0; yy < 8; yy++) {
        for (let xx = 0; xx < 8; xx++) {
            if (sh.half === 'left' && xx > 3) continue;
            if (sh.half === 'right' && xx < 4) continue;

            let c = base;

            // Rounded outer corners.
            if (!sh.up && !sh.left && xx === 0 && yy === 0) continue;
            if (!sh.up && !sh.right && xx === 7 && yy === 0) continue;
            if (!sh.down && !sh.left && xx === 0 && yy === 7) continue;
            if (!sh.down && !sh.right && xx === 7 && yy === 7) continue;

            if (!sh.left && xx === 0) c = light;
            if (!sh.right && xx === 7) c = dark;
            if (!sh.down && yy === 7) c = dark;
            if (sh.seam && ((!sh.left && xx === 0) || (!sh.right && xx === 7))) c = blend(c, pal.rockDeep, 0.5);

            if (kind === 'ice') {
                if ((xx + yy * 2 + Math.floor(sh.seed * 8)) % 9 === 0) c = light;
            } else if (kind === 'crate') {
                if (yy === 3 || yy === 4) c = blend(base, dark, 0.4);
                if (xx === 1 || xx === 6) c = light;
            } else {
                // Strata: short darker seams at two heights, offset in every block, and grit.
                const n = hash(xx, yy, Math.floor(sh.seed * 1e6));
                const seamRow = yy === 4 || (sh.depth > 0 && yy === 1);
                const seamFrom = Math.floor(sh.seed * 5);

                if (seamRow && xx >= seamFrom && xx < seamFrom + 3 + (yy % 2)) c = blend(c, dark, 0.55);
                else if (n < 0.06 && xx > 0 && xx < 7) c = blend(c, light, 0.45);
                else if (n > 0.94 && yy > 2) c = blend(c, dark, 0.5);
            }
            if (kind === 'crumble' && ((xx === 5 && yy === 2) || (xx === 4 && yy === 3) || (xx === 4 && yy === 4) || (xx === 3 && yy === 5) || (xx === 3 && yy === 6) || (xx === 2 && yy === 6))) c = blend(dark, pal.rockDeep, 0.5);

            put(t, x + xx, y + yy, c, alpha);
        }
    }

    if (!sh.up) {
        // Snow: two pixels thick, a ragged shaded edge, now and then a drip.
        for (let xx = 0; xx < 8; xx++) {
            if (sh.half === 'left' && xx > 3) continue;
            if (sh.half === 'right' && xx < 4) continue;

            const n = hash(xx, Math.floor(sh.seed * 977), 3);
            const edgeL = !sh.left && xx === 0;
            const edgeR = !sh.right && xx === 7;
            const top = kind === 'ice' ? pal.iceLight : pal.snow;

            if (!(edgeL || edgeR)) put(t, x + xx, y, top, alpha);
            put(t, x + xx, y + 1, top, alpha);
            if (n > 0.35 || edgeL) put(t, x + xx, y + 2, kind === 'ice' ? pal.ice : pal.snowShade, alpha);
            if (n > 0.86 && !edgeR && kind !== 'ice') put(t, x + xx, y + 3, pal.snowShade, alpha);
        }
        if (kind === 'fake') put(t, x + 3, y + 1, pal.snowShade, alpha);
    }
    if (!sh.down && sh.world > 0 && kind === 'rock' && sh.seed > 0.55) {
        // Icicles under ledges in the cold worlds.
        const ix = 1 + Math.floor(sh.seed * 6);

        put(t, x + ix, y + 8, pal.iceLight, alpha);
        if (sh.seed > 0.75) put(t, x + ix, y + 9, pal.ice, alpha);
    }
}

/** Spikes: two teeth to a tile, lit on one side. `out` slides them in and out of their tile. */
export function paintSpike(t: Painter, x: number, y: number, cell: Cell, out: number): void {
    const teeth = ['.#...#..', '.#...#..', '###.###.', '###.###.', '########'];
    const shift = Math.round((1 - out) * 8);

    for (let r = 0; r < 5; r++) {
        for (let c = 0; c < 8; c++) {
            if (teeth[r][c] !== '#') continue;

            const colour = r === 4 ? INK.spikeDark : c === 0 || c === 4 || (r < 2 && (c === 1 || c === 5)) ? INK.spikeLight : INK.spike;
            let px: number;
            let py: number;

            switch (cell) {
                case Cell.SpikeUp:
                    px = c;
                    py = 3 + r + shift;
                    break;
                case Cell.SpikeDown:
                    px = 7 - c;
                    py = 4 - r - shift;
                    break;
                case Cell.SpikeLeft:
                    px = 3 + r + shift;
                    py = c;
                    break;
                default:
                    px = 4 - r - shift;
                    py = 7 - c;
                    break;
            }
            if (px < 0 || px > 7 || py < 0 || py > 7) continue;
            put(t, x + px, y + py, colour, 1);
        }
    }
}
