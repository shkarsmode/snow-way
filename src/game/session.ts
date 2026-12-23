import type { Input } from '../core/input';
import { HERO_W, STEP } from '../sim/consts';
import { LEVELS } from '../sim/levels';
import { compile, World, type Compiled, type DeathCause, type SimEvent, type StepInput } from '../sim/world';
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
}

/** One recorded try: the hero's box and facing, 60 times a second, and how it ended. */
export interface Ghost {
    readonly frames: number[];
    died: boolean;
}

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

    private _acc = 0;
    private _latch = false;
    private _steps = 0;
    private _ghost: Ghost = { frames: [], died: false };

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

    public update(dt: number, input: Input): void {
        this.phaseT += dt;
        if (this.remark) this.remark.t += dt;

        if (this.phase === 'play') {
            if (input.take('restart')) {
                this._respawn();

                return;
            }
            if (input.take('jump')) this._latch = true;

            const h = ((input.held('right') ? 1 : 0) - (input.held('left') ? 1 : 0)) as -1 | 0 | 1;

            this._acc += Math.min(dt, 0.1);
            while (this._acc >= STEP && this.phase === 'play') {
                this._acc -= STEP;

                const step: StepInput = { h, jump: input.held('jump'), jumpPressed: this._latch };

                this._latch = false;
                this.world.step(step);
                this._record();
                this._events();
            }
            if (this.phase === 'play') this.levelTime += dt;
        } else if (this.phase === 'dead') {
            this.world.step({ h: 0, jump: false, jumpPressed: false });
            this._events();
            if (this.phaseT > 0.62 || (this.phaseT > 0.2 && (input.take('jump') || input.take('restart') || input.take('confirm')))) this._respawn();
        } else {
            this.world.step({ h: 0, jump: false, jumpPressed: false });
            this._events();
        }
        this.scene.update(dt, this.world);
    }

    private _record(): void {
        this._steps++;
        if (this._steps % 2) return;

        const p = this.world.state.player;

        this._ghost.frames.push(p.x, p.y, p.facing, p.g);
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

                    const t = w.state.t;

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
                    this._hooks.sound('flip', e.on ? 1 : -1);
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
                    this._hooks.sound(e.type);
                    break;
            }
        }
        events.length = 0;
    }

    private _respawn(): void {
        if (this.phase === 'play') {
            // A restart by hand: the try ends, but it is not a death.
            this._ghost.died = false;
        }
        this.world = World.create(this.level, this.deaths);
        this.scene.reset(this.world);
        this.phase = 'play';
        this.phaseT = 0;
        this.attempts++;
        this._acc = 0;
        this._latch = false;
        this._steps = 0;
        this._ghost = { frames: [], died: false };
        this.ghosts.push(this._ghost);
        if (this.ghosts.length > 40) this.ghosts.splice(0, this.ghosts.length - 40);
        this._hooks.sound('pop');
    }

    /** The hero's centre on the screen, for transitions that close in on him. */
    public heroCentre(): [number, number] {
        const p = this.world.state.player;

        return [p.x + HERO_W / 2, p.y + 4];
    }
}
