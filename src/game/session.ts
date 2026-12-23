import type { Input } from '../core/input';
import { HERO_H, HERO_W, STEP, VIEW_H, VIEW_W } from '../sim/consts';
import { LEVELS } from '../sim/levels';
import { chaserBall } from '../sim/motion';
import { compile, NO_INPUT, World, type Checkpoint, type Compiled, type DeathCause, type SimEvent, type StepInput } from '../sim/world';
import { Scene } from '../render/scene';
import { taunt } from './taunts';

export interface ClearResult {
    readonly level: number;
    readonly deaths: number;
    readonly attempts: number;
    readonly attemptTime: number;
    readonly levelTime: number;
    readonly flake: boolean;
    readonly flawless: boolean;
    readonly fast: boolean;
}

export interface SessionHooks {
    readonly sound: (name: string, power?: number) => void;
    readonly died: (cause: DeathCause, upsideDown: boolean) => boolean;
    readonly cleared: (r: ClearResult) => void;
    readonly fake: () => void;
    readonly did: (what: 'bonk' | 'stun' | 'lantern' | 'portal') => void;
}

/** One recorded try: what was pressed at every step, where the hero was, and how it ended. */
export interface Ghost {
    /** The lantern it began at, as it remembered things, or null for the start of the level. */
    readonly start: Checkpoint | null;
    /** Deaths in the level before it: some things in a level depend on that. */
    readonly deaths: number;
    /** One number a step, see `encode`. Played again they give the very same try. */
    readonly inputs: number[];
    /** The hero's box and facing, every second step, for drawing him without playing the try. */
    readonly frames: number[];
    /** The lanterns it lit, and after which step. */
    readonly lit: { readonly lantern: number; readonly step: number }[];
    died: boolean;
}

/** One stretch of the replay: the try that got through it, up to the lantern it lit or the end. */
export interface Stretch {
    readonly ghost: Ghost;
    readonly steps: number;
}

const KEEP_GHOSTS = 40;

function encode(i: StepInput): number {
    return i.h + 1 + (i.jump ? 4 : 0) + (i.jumpPressed ? 8 : 0) + (i.throwPressed ? 16 : 0);
}

export function decode(n: number): StepInput {
    return { h: ((n & 3) - 1) as -1 | 0 | 1, jump: (n & 4) !== 0, jumpPressed: (n & 8) !== 0, throwPressed: (n & 16) !== 0 };
}

/** Sounds of things that go off by themselves are only heard when they are near the picture. */
const AMBIENT = new Set(['cannon', 'shatter', 'spikes', 'mover', 'door', 'crumble']);

/**
 * A visit to one level: try, die, try again. Keeps the clock, the tries and their ghosts, and
 * the rude remark of the moment; the world itself is rebuilt fresh for every try.
 */
export class Session {
    public readonly level: Compiled;
    public world: World;
    public readonly scene = new Scene();
    public phase: 'play' | 'dead' | 'won' = 'play';
    public phaseT = 0;
    public deaths = 0;
    public attempts = 1;
    public levelTime = 0;
    public remark: { text: string; t: number } | null = null;
    public readonly ghosts: Ghost[] = [];
    public result: ClearResult | null = null;
    /** Seconds since a lantern was lit, for the word that pops up. */
    public litT = 9;

    private _acc = 0;
    private _latch = false;
    private _throw = false;
    private _from: Checkpoint | null = null;
    private _ghost: Ghost = { start: null, deaths: 0, inputs: [], frames: [], lit: [], died: false };

    constructor(
        public readonly index: number,
        private readonly _hooks: SessionHooks,
    ) {
        this.level = compile(LEVELS[index], index);
        this.world = World.create(this.level, 0);
        this.scene.newLevel();
        this.scene.reset(this.world);
        this.ghosts.push(this._ghost);
    }

    /** There is a lantern to go back to. */
    public get hasCheckpoint(): boolean {
        return this.world.state.checkpoint !== null;
    }

    public update(dt: number, input: Input): void {
        this.phaseT += dt;
        this.litT += dt;
        if (this.remark) this.remark.t += dt;

        if (this.phase === 'play') {
            if (input.take('restart')) {
                this.respawn();

                return;
            }
            if (input.take('jump')) this._latch = true;
            if (input.take('throw')) this._throw = true;

            const h = ((input.held('right') ? 1 : 0) - (input.held('left') ? 1 : 0)) as -1 | 0 | 1;

            this._acc += Math.min(dt, 0.1);
            while (this._acc >= STEP && this.phase === 'play') {
                this._acc -= STEP;

                const step: StepInput = { h, jump: input.held('jump'), jumpPressed: this._latch, throwPressed: this._throw };

                this._latch = false;
                this._throw = false;
                this.world.step(step);
                this._record(step);
                this._beat();
                this._events();
            }
            if (this.phase === 'play') this.levelTime += dt;
        } else {
            this.world.step(NO_INPUT);
            this._events();
            if (this.phase === 'dead' && (this.phaseT > 0.62 || (this.phaseT > 0.2 && (input.take('jump') || input.take('restart') || input.take('confirm'))))) {
                this.respawn();
            }
        }
        this.scene.update(dt, this.world);
    }

    private _record(step: StepInput): void {
        const { inputs, frames } = this._ghost;

        inputs.push(encode(step));
        if (inputs.length % 2) return;

        const p = this.world.state.player;

        frames.push(p.x, p.y, p.facing, p.g);
    }

    /** Where blocks swap on a beat, two ticks count it in. */
    private _beat(): void {
        const left = this.world.beatLeft;

        if (!Number.isFinite(left)) return;
        for (const at of [0.7, 0.35]) if (left <= at && left + STEP > at) this._hooks.sound('tick');
    }

    private _events(): void {
        const w = this.world;
        const events: SimEvent[] = w.events;

        if (!events.length) return;
        this.scene.react(events, w);
        for (const e of events) {
            switch (e.type) {
                case 'death': {
                    this.deaths++;
                    this.phase = 'dead';
                    this.phaseT = 0;
                    this._ghost.died = true;

                    const first = this._hooks.died(e.cause, w.state.player.g < 0);

                    this.remark = { text: taunt(e.cause, this.deaths, first), t: 0 };
                    this._hooks.sound('death');
                    break;
                }
                case 'win': {
                    this.phase = 'won';
                    this.phaseT = 0;
                    this.remark = null;

                    const t = w.clock;

                    this.result = {
                        level: this.index,
                        deaths: this.deaths,
                        attempts: this.attempts,
                        attemptTime: t,
                        levelTime: this.levelTime,
                        flake: w.state.flakeGot,
                        flawless: this.deaths === 0,
                        fast: t <= this.level.def.par,
                    };
                    this._hooks.sound('toss');
                    this._hooks.cleared(this.result);
                    break;
                }
                case 'land':
                    this._hooks.sound('land', (e.power ?? 100) / 160);
                    break;
                case 'flip':
                case 'switch':
                    this._hooks.sound(e.type, e.on ? 1 : -1);
                    break;
                case 'plate':
                case 'door':
                    if (this._near(e.x, e.y)) this._hooks.sound(e.type, e.on ? 1 : -1);
                    break;
                case 'lantern':
                    this._ghost.lit.push({ lantern: e.lantern, step: this._ghost.inputs.length });
                    this.litT = 0;
                    this._hooks.sound('lantern');
                    this._hooks.did('lantern');
                    break;
                case 'bonk':
                case 'stun':
                case 'portal':
                    this._hooks.sound(e.type);
                    this._hooks.did(e.type);
                    break;
                case 'invert':
                case 'mirror':
                    this._hooks.sound(e.type);
                    break;
                case 'fakeclear':
                    this._hooks.sound('fakeclear');
                    this._hooks.fake();
                    break;
                default:
                    if (!AMBIENT.has(e.type) || this._near(e.x, e.y)) this._hooks.sound(e.type);
                    break;
            }
        }
        events.length = 0;
    }

    private _near(x: number, y: number): boolean {
        const { camera } = this.scene;

        return x > camera.x - 24 && x < camera.x + VIEW_W + 24 && y > camera.y - 24 && y < camera.y + VIEW_H + 24;
    }

    /** The next try, from the last lantern if one is lit. */
    public respawn(): void {
        // A restart by hand ends the try too, but it is not a death.
        if (this.phase === 'play') this._ghost.died = false;
        this._from = this.world.state.checkpoint;
        this.world = World.create(this.level, this.deaths, this._from);
        this.scene.reset(this.world);
        this.phase = 'play';
        this.phaseT = 0;
        this.attempts++;
        this._acc = 0;
        this._latch = false;
        this._throw = false;
        this._ghost = { start: this._from, deaths: this.deaths, inputs: [], frames: [], lit: [], died: false };
        this.ghosts.push(this._ghost);
        if (this.ghosts.length > KEEP_GHOSTS) {
            // The oldest goes, but never one that lit a lantern: the replay goes through it.
            const i = this.ghosts.findIndex((g: Ghost): boolean => g.lit.length === 0);

            if (i >= 0) this.ghosts.splice(i, 1);
        }
        this._hooks.sound('pop');
    }

    /** The tries that led to the snowman, each up to the lantern the next one began at. */
    public stretches(): readonly Stretch[] {
        const out: Stretch[] = [];
        let ghost: Ghost | undefined = this._ghost;
        let steps = ghost.inputs.length;

        for (let guard = 0; ghost && guard < 50; guard++) {
            const from: number = ghost.start?.lantern ?? -1;

            out.unshift({ ghost, steps });
            if (from < 0) break;
            // The try that lit the lantern this one began at.
            ghost = this.ghosts.find((g: Ghost): boolean => g.lit.some((l): boolean => l.lantern === from));
            steps = ghost?.lit.find((l): boolean => l.lantern === from)?.step ?? 0;
        }

        return out;
    }

    /** How close whatever is after him has come: 0 far or nothing, 1 at his heels. */
    public get pressure(): number {
        const { state, level } = this.world;
        const p = state.player;
        let near = Infinity;

        if (state.status !== 'play') return 0;
        level.objects.forEach((d, i: number): void => {
            const o = state.objs[i];

            if (!o.active) return;
            if (d.kind === 'wall') near = Math.min(near, p.x - o.x);
            else if (d.kind === 'rise') near = Math.min(near, this.world.riseAt(i) - p.y - HERO_H);
            else if (d.kind === 'chaser') {
                const ball = chaserBall(d, o.x, this.world.since(i));

                near = Math.min(near, Math.abs(p.x - ball.x) - ball.r);
            }
        });
        if (state.echo) near = Math.min(near, Math.hypot(state.echo.x - p.x, state.echo.y - p.y) + 30);

        return near === Infinity ? 0 : Math.max(0.12, Math.min(1, 1 - (near - 16) / 150));
    }

    /** The hero's centre on the screen, for transitions that close in on him. */
    public heroCentre(): [number, number] {
        const p = this.world.state.player;

        return [p.x + HERO_W / 2 - this.scene.camera.x, p.y + 4 - this.scene.camera.y];
    }
}
