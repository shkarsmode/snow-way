import { loadSave } from '../game/save';
import { LEVEL_COUNT } from '../sim/levels/count';
import { VIEW_H, VIEW_W } from '../sim/consts';
import { NARROW, Show, type View } from './show';

/** The whole picture, and the line the ground is at. What happens in it happens at its right end. */
export const STAGE = { width: VIEW_W, height: VIEW_H, ground: 128 } as const;

export interface Billboard {
    /** The part of the picture that is on the page: the canvas takes its size. */
    look(view: View): void;
    play(): void;
    pause(): void;
    /** The next act from its beginning, for whoever comes back to it. */
    next(): void;
    dispose(): void;
}

export interface Progress {
    /** The level the game goes on with, from 1; null when all of them are cleared. */
    readonly level: number | null;
    readonly levels: number;
    readonly deaths: number;
}

/** How far the player of this browser has come, or null if the game has not been played yet. */
export function readProgress(): Progress | null {
    const save = loadSave(LEVEL_COUNT);
    const next = save.levels.findIndex((l): boolean => !l.done);

    return next || save.totalDeaths ? { level: next < 0 ? null : next + 1, levels: LEVEL_COUNT, deaths: save.totalDeaths } : null;
}

/**
 * The game playing itself on a wide canvas, for the page the game is opened from. Nothing runs
 * until `play`; a paused one keeps its last picture.
 */
export function createBillboard(canvas: HTMLCanvasElement): Billboard {
    const ctx = canvas.getContext('2d', { alpha: false }) as CanvasRenderingContext2D;
    const image = ctx.createImageData(VIEW_W, VIEW_H);
    const pixels = new Uint32Array(image.data.buffer);
    const show = new Show();
    let view: View = { x: 0, y: 0, w: VIEW_W, h: VIEW_H };
    let frame = 0;
    let last = 0;

    function paint(): void {
        const x = view.w < NARROW ? Math.max(0, Math.min(VIEW_W - view.w, Math.round(show.focus - view.w * 0.42))) : view.x;

        show.draw({ ...view, x });
        pixels.set(show.surface.data);
        ctx.putImageData(image, -x, -view.y, x, view.y, view.w, view.h);
    }

    function tick(now: number): void {
        frame = requestAnimationFrame(tick);
        // Sixty pictures a second are enough, whatever the screen can do.
        if (now - last < 12) return;
        show.update(Math.min(0.1, (now - last) / 1000));
        last = now;
        paint();
    }

    return {
        look: (to: View): void => {
            view = to;
            canvas.width = to.w;
            canvas.height = to.h;
            paint();
        },
        play: (): void => {
            if (frame) return;
            last = performance.now();
            frame = requestAnimationFrame(tick);
        },
        pause: (): void => {
            cancelAnimationFrame(frame);
            frame = 0;
        },
        next: (): void => {
            show.next(false);
            paint();
        },
        dispose: (): void => cancelAnimationFrame(frame),
    };
}
