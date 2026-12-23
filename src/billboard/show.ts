import { HERO_W, STEP, TILE, VIEW_H, VIEW_W } from '../sim/consts';
import { compile, NO_INPUT, World, type Compiled, type StepInput } from '../sim/world';
import { drawText, textWidth } from '../render/font';
import { INK } from '../render/palette';
import { Scene } from '../render/scene';
import { dither, Surface } from '../render/surface';
import { ACTS } from './acts';

/** Seconds he stands and thinks before he runs, lies there, and is happy. */
const THINK = 0.42;
const DEAD = 0.72;
const HAPPY = 1.7;
/** One world melts into the next. */
const MELT = 0.5;
/** How long a remark stays, and how high it hangs: over the signs. */
const WORD = 1.5;
const WORD_Y = 47;
/** On a narrow view the page's own words fill the left side: a remark goes beside its button. */
const WORD_Y_NARROW = 84;
const WORD_LEFT_NARROW = 0.4;

/** The part of the picture that is on the page, in its own pixels. */
export interface View {
    readonly x: number;
    readonly y: number;
    readonly w: number;
    readonly h: number;
}

/** Below this width the stage does not fit, and the view goes along with him. */
export const NARROW = 240;

/**
 * The game playing itself: the same hero, the same rules and the same picture, only wider. He
 * tries, it goes wrong, he tries again; then the next act, in another world.
 */
export class Show {
    public readonly surface = new Surface(VIEW_W, VIEW_H);
    /** Where he is, for a window too narrow for the whole stage. */
    public focus = 0;

    private _act: number;
    private _go = 0;
    private _level!: Compiled;
    private _world!: World;
    private _scene = new Scene();
    private _phase: 'run' | 'dead' | 'won' = 'run';
    private _phaseT = 0;
    private _time = 0;
    private _acc = 0;
    private _held = 0;
    private _jumped = 0;
    private _word: { text: string; x: number; t: number } | null = null;
    private _deaths = 0;
    private readonly _before = new Surface(VIEW_W, VIEW_H);
    private _melt = MELT;

    constructor(first = 0) {
        this._act = first % ACTS.length;
        this._open();
    }

    public get act(): number {
        return this._act;
    }

    public get phase(): string {
        return `${this._act + 1}.${this._go + 1} ${this._phase}`;
    }

    public get world(): World {
        return this._world;
    }

    /** The next act, from its beginning. */
    public next(melt = true): void {
        this._before.data.set(this.surface.data);
        this._melt = melt ? 0 : MELT;
        this._act = (this._act + 1) % ACTS.length;
        this._open();
    }

    private _open(): void {
        const { level, view } = ACTS[this._act];

        this._level = compile(level, view);
        this._scene = new Scene();
        this._scene.newLevel();
        this._go = 0;
        this._word = null;
        this._begin();
        this.focus = this._world.state.player.x;
    }

    private _begin(): void {
        this._world = World.create(this._level, this._go);
        this._scene.reset(this._world);
        this._phase = 'run';
        this._phaseT = 0;
        this._held = 0;
        this._jumped = 0;
    }

    /** What he presses now: always to the right, and up where the act says so. */
    private _input(): StepInput {
        if (this._phaseT < THINK) return NO_INPUT;

        const jump = ACTS[this._act].tries[this._go].jumps?.[this._jumped];
        let pressed = false;

        if (jump && this._world.state.player.x >= jump[0] * TILE) {
            this._jumped++;
            this._held = jump[1];
            pressed = true;
        }
        this._held -= STEP;

        return { h: 1, jump: this._held > 0, jumpPressed: pressed };
    }

    public update(dt: number): void {
        this._time += dt;
        this._acc += dt;
        this._melt = Math.min(MELT, this._melt + dt);
        if (this._word) this._word.t += dt;
        while (this._acc >= STEP) {
            this._acc -= STEP;
            this._step();
        }
        this._scene.update(dt, this._world);
        this.focus += (this._world.state.player.x - this.focus) * (1 - Math.exp(-dt * 5));
    }

    private _step(): void {
        const { tries } = ACTS[this._act];
        const w = this._world;

        this._phaseT += STEP;
        w.step(this._phase === 'run' ? this._input() : NO_INPUT);
        this._scene.react(w.events, w);
        for (const e of w.events) {
            if (e.type !== 'death' && e.type !== 'win') continue;
            this._phase = e.type === 'win' ? 'won' : 'dead';
            this._phaseT = 0;
            this._word = { text: tries[this._go].word, x: w.state.player.x + HERO_W / 2, t: 0 };
            if (e.type === 'death') this._deaths++;
        }
        w.events.length = 0;
        if (this._phase === 'dead' && this._phaseT > DEAD) {
            this._go = Math.min(tries.length - 1, this._go + 1);
            this._begin();
        } else if (this._phase === 'won' && this._phaseT > HAPPY) this.next();
    }

    public draw(view: View): void {
        const s = this.surface;

        this._scene.draw(s, this._world, this._time);
        this._drawWord(s, view);
        this._drawDeaths(s, view);
        if (this._melt >= MELT) return;

        const k = this._melt / MELT;
        const { data } = this._before;

        for (let y = 0; y < VIEW_H; y++) for (let x = 0; x < VIEW_W; x++) if (dither(x, y) > k) s.data[y * VIEW_W + x] = data[y * VIEW_W + x];
    }

    private _drawWord(s: Surface, view: View): void {
        const w = this._word;

        if (!w || w.t > WORD) return;

        const narrow = view.w < NARROW;
        const edge = narrow ? 3 : 8;
        const left = view.x + (narrow ? Math.round(view.w * WORD_LEFT_NARROW) : 0);
        const right = view.x + view.w;
        const scale = narrow && textWidth(w.text, 2) > right - left - edge * 2 ? 1 : 2;
        const half = textWidth(w.text, scale) / 2 + edge;
        const x = Math.min(right - half, Math.max(left + half, w.x));
        const y = narrow ? WORD_Y_NARROW + (2 - scale) * 3 : Math.max(view.y + 12, WORD_Y);
        const rise = Math.min(1, w.t / 0.14) * 5;

        drawText(s, w.text, x, Math.round(y + 5 - rise), INK.text, {
            align: 'center',
            scale,
            shadow: INK.shadow,
            // Small letters may land on snow.
            outline: scale === 1 ? INK.shadow : null,
            alpha: Math.min(1, (WORD - w.t) / 0.3),
        });
    }

    /** What it has cost him so far, with the same mark as in the game: a snowball that has melted. */
    private _drawDeaths(s: Surface, view: View): void {
        if (!this._deaths || view.w < NARROW) return;

        const text = String(this._deaths);
        const right = view.x + view.w - 10;
        const y = view.y + 9;
        const x = right - textWidth(text, 2) - 15;

        drawText(s, text, right, y, INK.text, { align: 'right', scale: 2, shadow: INK.shadow });
        s.rect(x + 2, y + 2, 6, 4, INK.ball);
        s.rect(x + 4, y, 2, 2, INK.ball);
        s.rect(x, y + 6, 10, 2, INK.ballShade);
    }
}
