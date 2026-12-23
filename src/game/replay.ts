import { STEP } from '../sim/consts';
import { NO_INPUT, World } from '../sim/world';
import { drawHero } from '../render/art';
import { Scene } from '../render/scene';
import type { Surface } from '../render/surface';
import { decode, type Ghost, type Session, type Stretch } from './session';

/** Seconds a replay takes at most, however long the level was. */
const LONGEST = 7;
/** Seconds the picture stays when everyone has arrived. */
const REST = 0.5;

/**
 * The level once more, with every try at once: the run that got through is played again from what
 * was pressed, so everything in the level moves the way it did, and the tries that ended on the
 * way run along as ghosts until they do not.
 */
export class Replay {
    public readonly scene = new Scene();
    public readonly tries: number;
    public done = false;

    private readonly _stretches: readonly Stretch[];
    private readonly _speed: number;
    private _world: World;
    private _k = 0;
    /** Steps taken in this stretch, and what is left of a step. */
    private _n = 0;
    private _acc = 0;
    private _rest = 0;
    private _ghosts: Ghost[] = [];

    constructor(private readonly _session: Session) {
        this._stretches = _session.stretches();
        this.tries = _session.ghosts.length;

        const total = this._stretches.reduce((sum: number, q: Stretch): number => sum + q.steps, 0) * STEP;

        this._speed = Math.max(1, total / LONGEST);
        this.scene.hat = _session.scene.hat;
        this.scene.touch = _session.scene.touch;
        this.scene.newLevel();
        this.scene.over = (s: Surface): void => this._drawGhosts(s);
        this._world = this._begin();
    }

    private _begin(): World {
        const { ghost } = this._stretches[this._k];
        const world = World.create(this._session.level, ghost.deaths, ghost.start);

        this._n = 0;
        this._ghosts = this._session.ghosts.filter((g: Ghost): boolean => g !== ghost && (g.start?.lantern ?? -1) === (ghost.start?.lantern ?? -1));
        if (this._k === 0) this.scene.reset(world);
        else this.scene.goOn(world);

        return world;
    }

    public update(dt: number): void {
        if (this.done) return;

        this._acc += dt * this._speed;
        while (this._acc >= STEP) {
            const { ghost, steps } = this._stretches[this._k];

            this._acc -= STEP;
            if (this._n < steps) this._world.step(decode(ghost.inputs[this._n]));
            else if (this._k < this._stretches.length - 1) {
                this._k++;
                this._world = this._begin();
                continue;
            } else {
                // Everyone is there: the last throw is seen at its own pace.
                this._world.step(NO_INPUT);
                this._rest += STEP / this._speed;
            }
            this._n++;
            this._endings();
            this.scene.react(this._world.events, this._world);
            this._world.events.length = 0;
        }
        this.scene.update(dt, this._world);
        if (this._rest > REST) this.done = true;
    }

    /** A puff of snow where a ghost had to stop. */
    private _endings(): void {
        for (const g of this._ghosts) {
            const last = g.frames.length - 4;

            if (g.died && last >= 0 && this._n === g.inputs.length) this.scene.burst(g.frames[last] + 3, g.frames[last + 1] + 4, 0.5);
        }
    }

    private _drawGhosts(s: Surface): void {
        const at = this._n >> 1;

        for (const { frames } of this._ghosts) {
            if (at < 1 || at * 4 >= frames.length) continue;

            const i = at * 4;
            const [x, y, facing, g] = [frames[i], frames[i + 1], frames[i + 2] as 1 | -1, frames[i + 3]];

            if (!s.shows(x - 6, y - 12, 18, 26)) continue;

            const dx = Math.abs(x - frames[i - 4]);
            const dy = y - frames[i - 3];
            const air = Math.abs(dy) > 0.2;

            drawHero(
                s,
                x,
                y,
                {
                    body: 'normal',
                    legs: air ? (dy * g < 0 ? -1 : 5) : dx > 0.2 ? Math.floor(at / 4) % 4 : 4,
                    bob: 0,
                    ballX: 0,
                    ballY: 0,
                    carrying: true,
                    tail: dx > 0.2 ? 2 : 0,
                    flutter: at * 0.3,
                },
                facing,
                g < 0,
                { alpha: 0.4, tint: 0xbfeee0 },
            );
        }
    }

    public draw(s: Surface, time: number): void {
        this.scene.draw(s, this._world, time);
    }
}
