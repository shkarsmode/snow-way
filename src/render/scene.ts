import { BELT_SPEED, CRUMBLE_SHAKE, EDGE_Y, HERO_H, HERO_W, TILE, VIEW_H, VIEW_W } from '../sim/consts';
import type { ObjectDef, Of, Spot } from '../sim/defs';
import { barSpan, chaserBall, SAW_RADIUS, sawAt, whiteness, windStrength, type Door } from '../sim/motion';
import { Cell, type Player, type SimEvent, type World } from '../sim/world';
import { drawFlake, drawHero, drawMark, drawSnowman, drawSpring, Sprite, stamp, type HeroPose } from './art';
import { drawBackground, rng } from './background';
import { Camera } from './camera';
import { drawCover, type Light } from './dark';
import { drawText, textWidth } from './font';
import { INK, PALETTES, PORTALS, type Palette } from './palette';
import { drawBar, drawBell, drawCannon, drawDoor, drawGlow, drawLantern, drawLever, drawPlate, drawPortal, drawRail, drawSaw, drawShot } from './props';
import { blend, type Surface } from './surface';
import { hash, ICICLE, isSolidLook, paintBelt, paintBlock, paintSpike, paintSteel, paintSwitch } from './tiles';
import { drawVista } from './vista';

/** How much further than the level its static picture goes, up and down. */
const EDGE = 4;
const NEAR = [
    [0, -1],
    [0, 1],
    [-1, 0],
    [1, 0],
] as const;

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
    public readonly camera = new Camera();
    /** Drawn just behind the hero: the ghosts of a replay. */
    public over: ((s: Surface) => void) | null = null;
    /** The hero wears the snowman's hat: he has earned it. */
    public hat = false;
    /** Played with fingers: the words on the way do not speak of keys. */
    public touch = false;
    /** Without weather and darkness: how maps of whole levels are drawn. */
    public plain = false;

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
    /** How brightly each lantern burns: it flares up when it is lit. */
    private _lamps: number[] = [];
    private _portalFlash = 0;
    private _echoX = 0;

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
        this._lamps = world.level.lanterns.map((_: unknown, k: number): number => (world.state.lit & (1 << k) ? 1 : 0));
        this.camera.snap(world.level, p);
    }

    /** The next stretch of a replay: another world, but the picture and the snow go on. */
    public goOn(world: World): void {
        this._hideBall = false;
        this._springs.clear();
        this._lamps = world.level.lanterns.map((_: unknown, k: number): number => (world.state.lit & (1 << k) ? 1 : 0));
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
                case 'throw':
                    this._look.stretch = 0.08;
                    this._spark(e.x, e.y, INK.ball, 3);
                    break;
                case 'splat':
                case 'bonk':
                case 'jam':
                    this.burst(e.x, e.y, 0.9);
                    break;
                case 'stun':
                    this.burst(e.x, e.y, 0.8);
                    this._spark(e.x, e.y - 3, INK.gold, 5);
                    break;
                case 'bell':
                    this._spark(e.x, e.y, INK.gold, 8);
                    break;
                case 'lever':
                    this._spark(e.x, e.y, world.state.toggled ? INK.setALight : INK.setBLight, 6);
                    break;
                case 'lantern':
                    this._lamps[e.lantern] = 1.8;
                    for (let k = 0; k < 14; k++) {
                        this._add({
                            x: e.x + (this._rand() - 0.5) * 6,
                            y: e.y,
                            vx: (this._rand() - 0.5) * 30,
                            vy: -20 - this._rand() * 40,
                            life: 0.5 + this._rand() * 0.6,
                            colour: k % 3 ? INK.setA : INK.goldLight,
                            size: 1,
                            grav: -30,
                            drag: 1.5,
                            front: true,
                        });
                    }
                    break;
                case 'cannon':
                    this._spark(e.x, e.y, INK.spikeLight, 4);
                    break;
                case 'shatter':
                    this._spark(e.x, e.y, INK.spikeLight, 5);
                    break;
                case 'echo':
                    this._spark(e.x, e.y, INK.setB, 14);
                    break;
                case 'portal': {
                    this._portalFlash = 1;
                    this._spark(e.x, e.y, PORTALS[0].core, 8);
                    this._spark(e.toX, e.toY, PORTALS[0].core, 10);
                    break;
                }
                case 'door':
                case 'plate':
                    this._dust(e.x, e.y, 3, 1);
                    break;
                case 'spring': {
                    const key = Math.floor(e.x / TILE) + Math.floor(e.y / TILE) * world.level.cols;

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

                        const ball = chaserBall(d, o.x, world.state.t - o.activeAt);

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
        if (this.particles.length > 600) return;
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
            f.y += f.speed * dt * (world0 === 1 || world0 === 4 ? 0.35 : world0 === 5 ? 2.4 : 1);
            f.x += (Math.sin(world.state.t * 0.6 + f.phase) * f.sway + this._wind * 0.6 + (world0 === 2 || world0 === 6 ? -10 : world0 === 5 ? -90 : 0)) * dt;
            if (f.y > VIEW_H + 2) {
                f.y = -2;
                f.x = this._rand() * VIEW_W;
            }
            if (f.x < -3) f.x += VIEW_W + 6;
            if (f.x > VIEW_W + 3) f.x -= VIEW_W + 6;
        }

        if (this.winT >= 0) this.winT += dt;
        if (this.deadT >= 0) this.deadT += dt;
        this._portalFlash = Math.max(0, this._portalFlash - dt * 3);
        for (let k = 0; k < this._lamps.length; k++) if (this._lamps[k] > 1) this._lamps[k] = Math.max(1, this._lamps[k] - dt * 1.6);
        if (world.state.status !== 'dead') this._follow(dt, world);

        const want = world.state.mirrored ? -1 : 1;

        this.mirror += (want - this.mirror) * Math.min(1, dt * 9);
        if (Math.abs(want - this.mirror) < 0.01) this.mirror = want;
    }

    /** Takes the camera along; the falling snow slides back past it. */
    private _follow(dt: number, world: World): void {
        const { x, y } = this.camera;

        this.camera.update(dt, world.level, world.state.player);
        for (const f of this._flakes) {
            const k = f.front ? 1.1 : 0.6;

            f.x -= (this.camera.x - x) * k;
            f.y -= (this.camera.y - y) * k;
            if (f.y < -4) f.y += VIEW_H + 4;
        }
    }

    // ----------------------------------------------------------------------------- drawing

    public draw(s: Surface, world: World, time: number): void {
        const level = world.level;
        const pal = PALETTES[level.def.world];
        const cam = this.camera;

        s.shift(0, 0);
        if (level.def.world > 2) drawVista(s, level.def.world, pal, time, cam.x, cam.y + EDGE_Y, level.index % 5);
        else {
            const middle = level.w / 2;

            drawBackground(s, level.def.world, pal, time, (world.state.player.x + HERO_W / 2 - middle) / middle);
        }
        if (!this.plain) this._drawFlakes(s, pal, false);

        s.shift(-cam.x, -cam.y);
        this._drawZones(s, world, time);
        this._drawFixtures(s, world, time);
        this._drawStatic(s, world, pal);
        this._drawDynamic(s, world, pal, time);
        if (!world.level.def.dark || this.plain) this._drawTexts(s, world, time, pal);
        this._drawGoal(s, world, time);
        for (const m of this.marks) drawMark(s, m.x, m.y, 0.45);
        this._drawFlake(s, world, time);
        this._drawEcho(s, world, time);
        this._drawTwin(s, world);
        this.over?.(s);
        this._drawHero(s, world, time);
        this._drawHazards(s, world, time, pal);
        this._drawParticles(s);
        if (!this.plain) this._drawCover(s, world, time);
        this._drawSay(s, world);

        s.shift(0, 0);
        if (!this.plain) this._drawFlakes(s, pal, true);
        if (this.mirror !== 1) s.squeezeX(0, VIEW_W, 0, VIEW_H, this.mirror, pal.sky[2]);
    }

    /** The dark of the depths and the white of the storm, with holes where there is light. */
    private _drawCover(s: Surface, world: World, time: number): void {
        const { def } = world.level;

        if (def.dark) {
            drawCover(s, this._lights(world, time, 48), 0x040209, 0.95);
            this._drawGlints(s, world, time);
            // Words glow by themselves, or nobody would ever read them.
            this._drawTexts(s, world, time, PALETTES[def.world]);
        } else if (def.whiteout) drawCover(s, this._lights(world, time, 27), 0xdce6f4, whiteness(def.whiteout, world.state.t) * 0.97);
    }

    private _lights(world: World, time: number, own: number): Light[] {
        const st = world.state;
        const { level } = world;
        const out: Light[] = [];
        const add = (x: number, y: number, r: number, k = 1): void => {
            if (x > this.camera.x - r && x < this.camera.x + VIEW_W + r && y > this.camera.y - r && y < this.camera.y + VIEW_H + r) out.push({ x, y, r, k });
        };

        if (st.status !== 'dead') add(st.player.x + 3, st.player.y + 3, own + Math.sin(time * 5) * 1.2);
        level.lanterns.forEach(({ c, r, g }, k: number): void => {
            const lit = this._lamps[k] ?? 0;

            add(c * TILE + 4, r * TILE + (g === 1 ? -4 : 12), lit > 0 ? 44 * lit + Math.sin(time * 6 + c) : 15, lit > 0 ? 1 : 0.6);
        });
        if (st.goal) add(st.goal.x, st.goal.y - 9, 26, 0.85);
        // They hold a light too, and that is the trouble with them.
        for (const [c, r] of level.biters) add(c * TILE + 4, r * TILE, 26, 0.85);
        for (const [c, r] of level.bells) add(c * TILE + 4, r * TILE + 4, 15, 0.7);
        for (const [c, r] of level.levers) add(c * TILE + 4, r * TILE + 4, 14, 0.7);
        if (level.flake && !st.flakeGot) add(level.flake[0] * TILE + 4, level.flake[1] * TILE + 4, 16, 0.8);
        if (st.ball) add(st.ball.x, st.ball.y, 24, 0.9);
        for (const q of st.shots) add(q.x, q.y, 11, 0.7);
        level.objects.forEach((d: ObjectDef, i: number): void => {
            if (!world.exists(i)) return;
            if (d.kind === 'glow') add(d.at[0] * TILE + 4, d.at[1] * TILE + 4, (d.radius ?? 30) * (1 + Math.sin(time * 1.4 + d.at[0]) * 0.05), 0.9);
            else if (d.kind === 'portal') for (const end of level.doors[i] ?? []) add(end.cx, end.base - 6, 22, 0.9);
            else if (d.kind === 'plate') for (const [c, r] of level.tiles[i]) add(c * TILE + 4, r * TILE + 6, 12, 0.6);
            else if (d.kind === 'saw') {
                const [x, y] = sawAt(d, world.since(i));

                add(x, y, 14, 0.55);
            }
        });

        return out;
    }

    /** In the dark the points of spikes still catch a little light: enough for whoever looks. */
    private _drawGlints(s: Surface, world: World, time: number): void {
        const { cells, cols } = world.level;
        const [c0, r0, c1, r1] = this._window(world);

        for (let r = r0; r <= r1; r++) {
            for (let c = c0; c <= c1; c++) {
                const cell = cells[r * cols + c] as Cell;

                if (cell < Cell.SpikeUp || cell > Cell.SpikeRight) continue;

                const a = 0.16 + 0.22 * Math.max(0, Math.sin(time * 1.7 + hash(c, r) * 6.3));
                const x = c * TILE;
                const y = r * TILE;

                if (cell === Cell.SpikeUp) for (const dx of [1, 5]) s.px(x + dx, y + 3, INK.spikeLight, a);
                else if (cell === Cell.SpikeDown) for (const dx of [2, 6]) s.px(x + dx, y + 4, INK.spikeLight, a);
                else for (const dy of [1, 5]) s.px(x + (cell === Cell.SpikeLeft ? 3 : 4), y + dy, INK.spikeLight, a);
            }
        }
    }

    /** The cells in the picture: [col0, row0, col1, row1]. */
    private _window(world: World): [number, number, number, number] {
        const { cols, rows } = world.level;

        return [
            Math.max(0, Math.floor(this.camera.x / TILE)),
            Math.max(0, Math.floor(this.camera.y / TILE)),
            Math.min(cols - 1, Math.floor((this.camera.x + VIEW_W) / TILE)),
            Math.min(rows - 1, Math.floor((this.camera.y + VIEW_H) / TILE)),
        ];
    }

    private _drawFlakes(s: Surface, pal: Palette, front: boolean): void {
        for (const f of this._flakes) {
            if (f.front !== front) continue;
            s.rect(Math.round(f.x), Math.round(f.y), f.size, f.size, pal.flakes, front ? 0.85 : 0.5);
        }
    }

    /** The tiles that never change, drawn once per level. A little more than the level is tall. */
    private _staticLayer(world: World, pal: Palette): Sprite {
        const { level } = world;
        const key = `${level.index}`;

        if (this._tiles && this._tilesFor === key) return this._tiles;

        const { cells, cols, rows } = level;
        const sp = new Sprite(level.w, level.h + EDGE * 2);
        // Past the top and the bottom rock goes on as it was at the edge.
        const at = (c: number, r: number): number => {
            if (c < 0 || c >= cols) return Cell.Empty;
            if (r < 0 || r >= rows) return isSolidLook(cells[(r < 0 ? 0 : rows - 1) * cols + c]) ? Cell.Rock : Cell.Empty;

            return cells[r * cols + c];
        };
        // How far each solid cell is from open air: rock darkens with depth, evenly from every side.
        const depth = new Int8Array(cols * rows).fill(9);
        const queue: number[] = [];

        for (let r = 0; r < rows; r++) {
            for (let c = 0; c < cols; c++) {
                if (!isSolidLook(cells[r * cols + c])) continue;

                const open = NEAR.some(([dc, dr]): boolean => c + dc >= 0 && c + dc < cols && !isSolidLook(at(c + dc, r + dr)));

                if (open) {
                    depth[r * cols + c] = 0;
                    queue.push(r * cols + c);
                }
            }
        }
        for (let q = 0; q < queue.length; q++) {
            const i = queue[q];
            const c = i % cols;
            const r = Math.floor(i / cols);

            for (const [dc, dr] of NEAR) {
                const cc = c + dc;
                const rr = r + dr;

                if (cc < 0 || cc >= cols || rr < 0 || rr >= rows) continue;

                const j = rr * cols + cc;

                if (isSolidLook(cells[j]) && depth[j] > depth[i] + 1) {
                    depth[j] = depth[i] + 1;
                    queue.push(j);
                }
            }
        }

        for (let r = -1; r <= rows; r++) {
            for (let c = 0; c < cols; c++) {
                const cell = at(c, r) as Cell;
                const x = c * TILE;
                const y = r * TILE + EDGE;

                if (cell === Cell.Rock || cell === Cell.Ice) {
                    paintBlock(sp, x, y, pal, cell === Cell.Ice ? 'ice' : 'rock', {
                        up: r < 0 || isSolidLook(at(c, r - 1)),
                        down: r >= rows || isSolidLook(at(c, r + 1)),
                        left: c === 0 || isSolidLook(at(c - 1, r)),
                        right: c === cols - 1 || isSolidLook(at(c + 1, r)),
                        depth: r < 0 || r >= rows ? 3 : Math.min(3, depth[r * cols + c]),
                        seed: hash(c, r, level.index),
                        world: level.def.world,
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
        this._staticLayer(world, pal).blit(s, 0, -EDGE);
    }

    /** What stands behind the ground: rails, portals, lamps, bells. */
    private _drawFixtures(s: Surface, world: World, time: number): void {
        const st = world.state;
        const { level } = world;
        const pal = PALETTES[level.def.world];

        level.objects.forEach((d: ObjectDef, i: number): void => {
            if (!world.exists(i)) return;
            if (d.kind === 'saw' && d.points.length > 1) drawRail(s, d.points, !!d.round, pal.rockLight);
            else if (d.kind === 'glow' && s.shows(d.at[0] * TILE - 8, d.at[1] * TILE - 8, 24, 24)) drawGlow(s, d.at[0] * TILE, d.at[1] * TILE, d.tone ?? 0, time);
            else if (d.kind === 'portal') {
                for (const end of level.doors[i] as readonly Door[]) {
                    if (s.shows(end.cx - 20, end.base - 24, 40, 40)) drawPortal(s, end, d.tone ?? 0, time, this._portalFlash);
                }
            } else if (d.kind === 'plate') {
                for (const [c, r] of level.tiles[i]) drawPlate(s, c * TILE, r * TILE, st.objs[i].inside);
            }
        });
        level.lanterns.forEach(({ c, r, g }, k: number): void => {
            if (s.shows(c * TILE - 20, r * TILE - 24, 48, 48)) drawLantern(s, c * TILE, r * TILE, g === -1, this._lamps[k] ?? 0, time);
        });
        level.bells.forEach(([c, r]: Spot, k: number): void => {
            const ago = st.t - st.bellAt[k];

            drawBell(s, c * TILE, r * TILE, ago < 1.4 ? Math.sin(ago * 24) * Math.exp(-ago * 2.6) : 0, time);
        });
        for (const [c, r] of level.levers) drawLever(s, c * TILE, r * TILE, st.toggled, st.t - st.toggledAt);
    }

    private _drawDynamic(s: Surface, world: World, pal: Palette, time: number): void {
        const st = world.state;
        const { cells, cols, rows, def } = world.level;
        const solidAt = (c: number, r: number): boolean => c >= 0 && c < cols && r >= 0 && r < rows && isSolidLook(cells[r * cols + c]);
        const [c0, r0, c1, r1] = this._window(world);
        const pop = Math.max(0, 1 - (st.t - st.toggledAt) / 0.14);
        const left = world.beatLeft;
        const blink = left < 0.4 && Math.floor(left * 20) % 2 === 0;
        const flip = def.beltsFlip && st.toggled ? -1 : 1;

        for (let r = r0; r <= r1; r++) {
            for (let c = c0; c <= c1; c++) {
                const i = r * cols + c;
                const cell = cells[i] as Cell;

                if (cell < Cell.Fake || cell === Cell.Ledge) continue;

                const x = c * TILE;
                const y = r * TILE;

                if (cell === Cell.BeltLeft || cell === Cell.BeltRight) {
                    const way = ((cell === Cell.BeltRight ? 1 : -1) * flip) as 1 | -1;

                    paintBelt(s, x, y, way, way * st.t * BELT_SPEED, { left: cells[i - 1] !== cell || c === 0, right: cells[i + 1] !== cell || c === cols - 1 });
                } else if (cell === Cell.SetA || cell === Cell.SetB) {
                    const solid = (cell === Cell.SetB) === st.toggled;

                    paintSwitch(s, x, y, cell === Cell.SetB, solid, solid ? pop : 0, blink);
                } else if (cell === Cell.Crumble) {
                    const t = world.crumbleAt(i);
                    const shape = { up: solidAt(c, r - 1), down: solidAt(c, r + 1), left: solidAt(c - 1, r), right: solidAt(c + 1, r), depth: 0, seed: hash(c, r, 7), world: def.world };

                    if (t < 0) paintBlock(s, x, y, pal, 'crumble', shape);
                    else if (t < CRUMBLE_SHAKE) paintBlock(s, x + (Math.floor(t * 60) % 2 ? 1 : -1), y, pal, 'crumble', shape);
                    else if (t < CRUMBLE_SHAKE + 0.7) {
                        const k = t - CRUMBLE_SHAKE;

                        paintBlock(s, x - Math.round(k * 6), y + Math.round(140 * k * k), pal, 'crumble', { ...shape, half: 'left' }, 1 - k / 0.7);
                        paintBlock(s, x + Math.round(k * 6), y + Math.round(170 * k * k), pal, 'crumble', { ...shape, half: 'right' }, 1 - k / 0.7);
                    }
                } else if (cell === Cell.Fake) {
                    const shape = { up: solidAt(c, r - 1), down: solidAt(c, r + 1), left: solidAt(c - 1, r), right: solidAt(c + 1, r), depth: 0, seed: hash(c, r, 3), world: def.world };

                    paintBlock(s, x, y, pal, 'fake', shape, world.knownAt(i) ? 0.28 : 1);
                } else if (cell === Cell.Hidden) {
                    if (world.knownAt(i)) {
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
            const box = world.level.boxes[index];

            if (box && !s.shows(box[0] + o.x - 8, box[1] + o.y - 12, box[2] - box[0] + 16, box[3] - box[1] + 24)) return;
            if (d.kind === 'mover') this._drawMover(s, world, d, o.x, o.y, pal);
            else if (d.kind === 'block' && o.active) this._drawGroup(s, world, d.group, 0, 0, pal, 'ice', d.label);
            else if (d.kind === 'spikes') this._drawSpikeGroup(s, world, d, o.out);
            else if (d.kind === 'door') {
                const tiles = world.level.tiles[index];

                for (const [c, r] of tiles) drawDoor(s, c * TILE, r * TILE, o.out, !tiles.some(([c2, r2]: Spot): boolean => c2 === c && r2 === r - 1));
            } else if (d.kind === 'bar' && o.active) {
                const [from, to] = barSpan(d, world.since(index));

                drawBar(s, d.from * TILE, (d.to + 1) * TILE, d.row * TILE, from, to, time);
            } else if (d.kind === 'cannon') {
                const next = d.period - ((((st.t - (d.when ? o.activeAt : 0) - (d.phase ?? 0)) % d.period) + d.period) % d.period);

                drawCannon(s, d.at[0] * TILE, d.at[1] * TILE, d.dir, o.active ? Math.max(0, 1 - next / 0.45) : 0, Math.max(0, o.wait - st.t));
            }
        });
    }

    private _drawMover(s: Surface, world: World, d: Of<'mover'>, ox: number, oy: number, pal: Palette): void {
        if (d.look === 'letters') {
            const tiles = world.level.groups.get(d.group) ?? [];
            const text = d.text ?? '';

            tiles.forEach(([c, r]: Spot, i: number): void => {
                const x = c * TILE + ox;
                const y = r * TILE + oy;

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
                const y = r * TILE + Math.round(oy);

                stamp(s, ICICLE, x, y, { a: pal.iceLight, b: pal.ice, c: blend(pal.ice, pal.rockDark, 0.4) });
            }

            return;
        }
        this._drawGroup(s, world, d.group, ox, oy, pal, d.look ?? 'rock');
    }

    private _drawGroup(s: Surface, world: World, group: string, ox: number, oy: number, pal: Palette, look: 'rock' | 'ice' | 'crate' | 'steel', label?: string): void {
        const tiles = world.level.groups.get(group) ?? [];
        const set = new Set(tiles.map(([c, r]: Spot): number => r * 4096 + c));
        const has = (c: number, r: number): boolean => set.has(r * 4096 + c);

        for (const [c, r] of tiles) {
            const x = c * TILE + Math.round(ox);
            const y = r * TILE + Math.round(oy);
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

            if (look === 'steel') paintSteel(s, x, y, shape);
            else paintBlock(s, x, y, pal, look, shape);
        }
        if (label && tiles.length) {
            const [c, r] = tiles[0];

            drawText(s, label, c * TILE + ox, r * TILE + oy - 7, INK.textDim);
        }
    }

    private _drawSpikeGroup(s: Surface, world: World, d: Of<'spikes'>, out: number): void {
        const cell = d.dir === 'down' ? Cell.SpikeDown : d.dir === 'left' ? Cell.SpikeLeft : d.dir === 'right' ? Cell.SpikeRight : Cell.SpikeUp;
        const pal = PALETTES[world.level.def.world];

        for (const [c, r] of world.level.groups.get(d.group) ?? []) {
            const x = c * TILE;
            const y = r * TILE;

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
            const y0 = r0 * TILE;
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

    private _drawTexts(s: Surface, world: World, time: number, pal: Palette): void {
        world.defs.forEach((d: ObjectDef, i: number): void => {
            if (d.kind !== 'text' || !world.exists(i)) return;
            if (d.when && !world.state.objs[i].active) return;

            // Against the sunrise of the last levels only dark ink can be read.
            const bright = pal === PALETTES[6] && world.level.index % 5 >= 3;
            const colour = d.tone === 'warn' ? (bright ? 0x9c1650 : INK.warn) : bright ? 0x24184a : d.tone === 'snow' ? INK.text : pal.sign;

            drawText(s, (this.touch && d.touch) || d.text, d.at[0] * TILE, d.at[1] * TILE + 1, colour, {
                outline: bright ? null : pal.rockDeep,
                wave: d.tone === 'warn' ? 0.6 : 0,
                time,
            });
        });
    }

    private _drawGoal(s: Surface, world: World, time: number): void {
        world.level.biters.forEach(([c, r]: Spot, k: number): void => {
            const x = c * TILE + TILE / 2;
            const y = (r + 1) * TILE;
            const dead = world.state.status === 'dead' && world.state.cause === 'bite';
            const twitch = Math.sin(time * 1.3 + c) > 0.97 ? 1 : 0;
            const stun = world.state.stunUntil[k] - world.state.t;

            if (!s.shows(x - 10, y - 24, 20, 28)) return;
            drawSnowman(s, x, y, { bite: dead ? Math.min(1, (this.deadT + 0.01) * 6) : 0, wobble: stun > 0 ? Math.sin(time * 18) : twitch });
            if (stun > 0) {
                for (let n = 0; n < 3; n++) {
                    const a = time * 5 + (n * Math.PI * 2) / 3;

                    s.px(x + Math.cos(a) * 7, y - 17 + Math.sin(a) * 2, INK.gold, Math.min(1, stun * 2));
                }
            }
        });

        const g = world.state.goal;

        if (!g) return;

        const won = world.state.status === 'won';
        const breathe = Math.sin(time * 2) > 0.92 ? 1 : 0;

        drawSnowman(s, g.x, g.y - (g.hop < 1 ? 0 : breathe * 0), { head: won && this.winT > 0.42 });

    }

    /** What the snowman has to say. */
    private _drawSay(s: Surface, world: World): void {
        const { say, goal: g } = world.state;

        if (!say || !g) return;

        const w = textWidth(say.text) + 6;
        const bx = Math.max(this.camera.x + 3, Math.min(this.camera.x + VIEW_W - w - 3, Math.round(g.x - w / 2)));
        const by = Math.max(this.camera.y + 3, Math.round(g.y - 30));

        s.rect(bx, by, w, 9, INK.text);
        s.rect(bx + 1, by + 9, w - 2, 1, INK.textDim);
        s.px(Math.round(g.x), by + 10, INK.text);
        drawText(s, say.text, bx + 3, by + 2, INK.panel);
    }

    private _drawFlake(s: Surface, world: World, time: number): void {
        const f = world.level.flake;

        if (!f) return;

        const p = world.state.player;

        if (world.state.flakeGot) {
            if (world.state.status === 'dead') return;

            const a = time * 3;

            drawFlake(s, p.x + 3 + Math.cos(a) * 9, p.y + Math.sin(a) * 4 - 4, time, 0.9);

            return;
        }
        drawFlake(s, f[0] * TILE + 4, f[1] * TILE + 4 + Math.round(Math.sin(time * 2.2)), time);
    }

    private _drawHazards(s: Surface, world: World, time: number, pal: Palette): void {
        const st = world.state;

        world.defs.forEach((d: ObjectDef, i: number): void => {
            const o = st.objs[i];

            if (!world.exists(i) || !o.active) return;
            if (d.kind === 'chaser') this._drawBall(s, d, o.x, st.t - o.activeAt, pal);
            else if (d.kind === 'saw') {
                const [x, y] = sawAt(d, world.since(i));
                const r = d.radius ?? SAW_RADIUS;

                if (s.shows(x - r - 2, y - r - 2, r * 2 + 4, r * 2 + 4)) drawSaw(s, x, y, r, time * (i % 2 ? -1 : 1));
            } else if (d.kind === 'rise') {
                const level = world.riseAt(i);
                const from = this.camera.x;
                const floor = this.camera.y + VIEW_H;

                for (let x = from; x < from + VIEW_W; x++) {
                    const top = Math.round(level + Math.sin(x * 0.19 + time * 3.1) * 1.6 + Math.sin(x * 0.07 - time * 1.7) * 1.2);

                    if (top > floor) continue;
                    s.vline(x, top, floor, pal.snowShade);
                    s.px(x, top, 0xffffff);
                    s.px(x, top + 1, pal.snow);
                }
            } else if (d.kind === 'wall') {
                if (d.look === 'plow') this._drawPlow(s, o.x, time);
                else this._drawWall(s, o.x, time, pal);
            }
        });
        for (const q of st.shots) if (s.shows(q.x - 8, q.y - 8, 16, 16)) drawShot(s, q.x, q.y, q.vx, q.vy);
        if (st.ball) {
            const { x, y, vx, vy } = st.ball;

            for (let k = 1; k <= 4; k++) s.px(x - vx * 0.012 * k, y - vy * 0.012 * k, INK.ball, 0.5 - k * 0.1);
            s.disc(x, y, 2.2, INK.ball);
            s.px(x + 1, y + 1, INK.ballShade);
        }
    }

    private _drawBall(s: Surface, d: Of<'chaser'>, startX: number, elapsed: number, pal: Palette): void {
        if (this._hideBall) return;

        const ball = chaserBall(d, startX, elapsed);

        s.disc(ball.x, ball.y, ball.r, pal.snowShade);
        s.disc(ball.x - ball.r * 0.12, ball.y - ball.r * 0.12, ball.r * 0.9, pal.snow);
        s.disc(ball.x - ball.r * 0.35, ball.y - ball.r * 0.4, ball.r * 0.35, 0xffffff, 0.6);
        // Clumps of snow going round, so it reads as rolling.
        for (let k = 0; k < 6; k++) {
            const a = ball.x / ball.r + (k * Math.PI) / 3;
            const rr = ball.r * 0.62;

            s.disc(ball.x + Math.cos(a) * rr, ball.y + Math.sin(a) * rr, 1.6, pal.snowShade, 0.8);
        }
        s.rect(ball.x - ball.r, ball.y + ball.r - 1, ball.r * 2, 1, INK.shadow, 0.35);
    }

    /** The front of an avalanche, as tall as the picture: snow boiling over itself. */
    private _drawWall(s: Surface, front: number, time: number, pal: Palette): void {
        const x0 = this.camera.x;
        const y0 = this.camera.y;

        if (front < x0 - 14) return;
        for (let k = 0; k < 13; k++) {
            // Billows roll down the front and swell as they go.
            const at = ((k * 29 + time * 46) % (VIEW_H + 44)) - 22;
            const r = 8 + 5 * hash(k, 3) + Math.sin(time * 5 + k) * 1.5;

            s.disc(front - r * 0.55 - 2, y0 + at, r, pal.snow);
            s.disc(front - r * 0.8 - 2, y0 + at + r * 0.25, r * 0.8, pal.snowShade);
        }
        for (let y = 0; y < VIEW_H; y++) {
            const edge = Math.round(front - 6 + Math.sin(y * 0.11 + time * 7) * 2.6 + Math.sin(y * 0.31 - time * 11) * 1.6);

            if (edge <= x0) continue;
            s.rect(x0, y0 + y, edge - x0, 1, pal.snowShade);
            s.rect(edge - 3, y0 + y, 3, 1, pal.snow);
            const deep = Math.max(0, edge - 22 - Math.round(Math.sin(y * 0.09 - time * 4) * 6) - x0);

            if (deep > 0) s.rect(x0, y0 + y, deep, 1, blend(pal.snowShade, pal.sky[3], 0.35));
        }
        for (let k = 0; k < 16; k++) {
            const a = hash(k, 9);
            const run = (time * (1.4 + a) + a * 5) % 1;

            s.px(front + run * 16, y0 + ((hash(k, 21) * VIEW_H + time * 30) % VIEW_H), 0xffffff, 0.9 - run * 0.9);
        }
    }

    /** The snow plough: a stack of turning drums with a cabin behind, as tall as the picture. */
    private _drawPlow(s: Surface, front: number, time: number): void {
        const x0 = this.camera.x;
        const y0 = this.camera.y;

        if (front < x0 - 6) return;

        const back = front - 20;

        if (back > x0) {
            s.rect(x0, y0, back - x0, VIEW_H, INK.steelDark);
            for (let y = 0; y < VIEW_H; y += 24) {
                s.rect(x0, y0 + y, back - x0, 1, 0x262a42);
                s.rect(x0, y0 + y + 1, back - x0, 1, INK.steel, 0.5);
                for (let x = Math.floor(x0 / 24) * 24; x < back; x += 24) s.rect(x + 11, y0 + y + 4, 2, 2, INK.steel);
            }
            s.rect(back - 3, y0, 3, VIEW_H, INK.steel);
            // Hazard lights, one after the other.
            for (let k = 0; k < 6; k++) {
                const on = Math.floor(time * 6 + k) % 3 === 0;

                s.rect(back - 9, y0 + 12 + k * 30, 4, 4, on ? INK.setALight : INK.setADark);
                if (on) s.disc(back - 7, y0 + 14 + k * 30, 9, INK.setA, 0.16);
            }
        }
        for (let k = 0; k < 9; k++) drawSaw(s, front - 11, y0 + 8 + k * 21, 11, time * (k % 2 ? -0.7 : 0.7) + k);
        for (let k = 0; k < 14; k++) {
            const a = hash(k, 5);
            const run = (time * (1.8 + a) + a * 7) % 1;

            s.px(front + run * 18, y0 + hash(k, 31) * VIEW_H - run * 8, 0xffffff, 0.9 - run * 0.9);
        }
    }

    private _pose(p: Player, carrying: boolean): HeroPose {
        const L = this._look;
        let legs = 4;
        let bob = 0;

        if (!p.grounded) legs = p.vy * p.g < 0 ? -1 : 5;
        else if (Math.abs(p.vx) > 12) {
            legs = Math.floor(L.run) % 4;
            bob = legs === 1 || legs === 3 ? 1 : 0;
        }

        const body = L.squash > 0 ? 'squash' : L.stretch > 0 ? 'stretch' : L.blink > 0 ? 'blink' : 'normal';

        return { body, legs, bob, ballX: L.ballX, ballY: Math.min(1, L.ballY), carrying, tail: L.tail, flutter: L.flutter, hat: this.hat };
    }

    private _drawHero(s: Surface, world: World, time: number): void {
        const st = world.state;
        const p = st.player;

        if (st.status === 'dead') return;

        const { x, y } = p;

        this._drawShadow(s, world, p);
        drawHero(s, x, y, this._pose(p, this.winT < 0 && st.regrow <= 0.12), p.facing, p.g < 0);
        // A new snowball gathers on his head after a throw.
        if (this.winT < 0 && st.regrow > 0.12 && st.regrow < 0.4) s.disc(x + 3, p.g > 0 ? y - 3 : y + 11, 1.2, INK.ball);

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
            const ty = st.goal.y - 17;
            const bx = sx + (tx - sx) * k;
            const by = sy + (ty - sy) * k - Math.sin(k * Math.PI) * 18;

            s.disc(bx, by, 2, INK.ball);
            s.px(Math.round(bx) + 1, Math.round(by) + 1, INK.ballShade);
        }
    }

    /** His reflection: the same hero upside down, seen through ice. */
    private _drawTwin(s: Surface, world: World): void {
        const p = world.state.twin;

        if (!p || world.state.status === 'dead') return;

        const pose = this._pose(p, this.winT < 0);

        this._drawShadow(s, world, p);
        drawHero(s, p.x, p.y, pose, p.facing, p.g < 0);
        drawHero(s, p.x, p.y, pose, p.facing, p.g < 0, { tint: 0x6fd0ff, alpha: 0.42 });
    }

    /** The echo: a dark shape in his own footsteps, and two eyes. */
    private _drawEcho(s: Surface, world: World, time: number): void {
        const e = world.state.echo;

        if (!e) return;

        const facing = e.flags & 1 ? 1 : -1;
        const upside = (e.flags & 2) !== 0;
        const moving = Math.abs(e.x - this._echoX) > 0;
        const fade = Math.min(1, (world.state.trailN - world.level.echoSteps) / 30);

        this._echoX = e.x;
        s.disc(e.x + 3, e.y + 3, 12 + Math.sin(time * 6), INK.setB, 0.1 * fade);
        s.disc(e.x + 3, e.y + 3, 8 + Math.sin(time * 6), INK.setB, 0.12 * fade);

        const pose: HeroPose = {
            body: 'normal',
            legs: e.flags & 4 ? (moving ? Math.floor(time * 11) % 4 : 4) : 5,
            bob: 0,
            ballX: 0,
            ballY: 0,
            carrying: true,
            tail: 2.4,
            flutter: time * 9,
        };

        // A lit rim round a dark body: whatever is behind it, it must be seen coming.
        for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) drawHero(s, e.x + dx, e.y + dy, pose, facing, upside, { tint: INK.setB, alpha: 0.75 * fade });
        drawHero(s, e.x, e.y, pose, facing, upside, { tint: INK.echo, alpha: 0.96 * fade });

        const ey = upside ? e.y + 6 : e.y + 1;
        const ex = facing > 0 ? [e.x + 3, e.x + 5] : [e.x, e.x + 2];

        for (const x of ex) {
            s.px(x, ey, INK.echoEye, fade);
            s.px(x, ey + 1, INK.echoEye, fade * 0.7);
        }
        for (let k = 0; k < 3; k++) {
            const run = (time * 1.3 + k / 3) % 1;

            s.px(e.x + 3 - facing * run * 9, e.y + 2 + ((k * 3) % 7) - run * 3, INK.setB, (1 - run) * 0.7 * fade);
        }
    }

    private _drawShadow(s: Surface, world: World, p: Player): void {
        // Find the floor under him (or the ceiling, upside down) and lay a soft shadow on it.
        for (let d = 0; d < 48; d++) {
            const yy = p.g > 0 ? p.y + HERO_H + d : p.y - 1 - d;

            if (world.solidAt(p.x, p.g > 0 ? yy - HERO_H + 1 : yy, null)) {
                const k = 1 - d / 48;
                const w = Math.max(2, Math.round(6 * k));

                s.rect(p.x + 3 - w / 2, (p.g > 0 ? yy : yy + 1) - (p.g > 0 ? 1 : 0), w, 1, INK.shadow, 0.32 * k);

                return;
            }
        }
    }

    private _drawParticles(s: Surface): void {
        for (const q of this.particles) {
            const a = Math.min(1, (q.life / q.max) * 1.6);

            s.rect(Math.round(q.x), Math.round(q.y), q.size, q.size, q.colour, a);
        }
    }
}
