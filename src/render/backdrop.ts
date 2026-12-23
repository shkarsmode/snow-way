import { VIEW_H, VIEW_W } from '../sim/consts';
import { drawBackground, rng } from './background';
import { PALETTES } from './palette';
import { dither, Surface } from './surface';
import { drawVista } from './vista';

const DISSOLVE = 0.45;

/** The view of one world with nobody in it. */
export function drawWorld(s: Surface, world: number, time: number, step = 2): void {
    if (world > 2) drawVista(s, world, PALETTES[world], time, 40 + time * 5, 0, step);
    else drawBackground(s, world, PALETTES[world], time, Math.sin(time * 0.11));
}

/** The view behind the menus. Going to another world dissolves one picture into the other. */
export class Backdrop {
    private _world = -1;
    private _from = -1;
    private _t = DISSOLVE;
    private readonly _before = new Surface(VIEW_W, VIEW_H);
    private readonly _snow: { x: number; y: number; speed: number; sway: number }[];

    constructor() {
        const rand = rng(77);

        this._snow = Array.from({ length: 46 }, () => ({ x: rand() * VIEW_W, y: rand() * VIEW_H, speed: 7 + rand() * 14, sway: rand() * 7 }));
    }

    public show(world: number, atOnce = false): void {
        if (world === this._world) return;
        this._from = atOnce ? -1 : this._world;
        this._world = world;
        this._t = this._from < 0 ? DISSOLVE : 0;
    }

    public update(dt: number): void {
        this._t = Math.min(DISSOLVE, this._t + dt);
    }

    public draw(s: Surface, time: number): void {
        const world = Math.max(0, this._world);

        drawWorld(s, world, time);
        if (this._t < DISSOLVE && this._from >= 0) {
            const k = this._t / DISSOLVE;

            drawWorld(this._before, this._from, time);
            for (let y = 0; y < VIEW_H; y++) {
                for (let x = 0; x < VIEW_W; x++) if (dither(x, y) > k) s.data[y * VIEW_W + x] = this._before.data[y * VIEW_W + x];
            }
        }

        const drift = world === 5 ? -70 : world === 2 || world === 6 ? -9 : 0;
        const slow = world === 1 || world === 4 ? 0.35 : 1;

        for (const f of this._snow) {
            const y = (f.y + time * f.speed * slow) % VIEW_H;
            const x = (((f.x + time * drift + Math.sin(time * 0.6 + f.sway) * 4) % VIEW_W) + VIEW_W) % VIEW_W;

            s.px(x, y, PALETTES[world].flakes, 0.7);
        }
    }
}
